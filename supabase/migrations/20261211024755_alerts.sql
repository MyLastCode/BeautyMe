-- Milestone 5: price alerts plumbing (spec §5.5).
--   * profiles.unsubscribe_token: one-click email unsubscribe without signing in
--   * alert_notifications.previous_price: the "was" price, for emails and the savings stat
--   * claim_due_alerts(): atomically marks due alerts as notified and returns what to send,
--     so two overlapping runs can never email the same drop twice
--   * release_alert(): undo a claim when every send failed (alert retries next run)
--   * unsubscribe_email(), weekly_savings(): small public RPCs
--   * users may no longer write last_notified_* on their own alerts

alter table public.profiles
  add column unsubscribe_token uuid not null default gen_random_uuid();
create unique index profiles_unsubscribe_token_key on public.profiles (unsubscribe_token);

alter table public.alert_notifications add column previous_price numeric(10,2);
create index alert_notifications_sent_at_idx on public.alert_notifications (sent_at) where status = 'sent';

-- Alert bookkeeping is server-side only: users edit their settings, not the send log.
revoke update on public.price_alerts from authenticated;
grant update (alert_type, target_price, min_drop_pct, notify_email, notify_sms, baseline_price, is_active)
  on public.price_alerts to authenticated;

-- ───────────── claim_due_alerts ─────────────
-- The candidate rules are the spec's §5.5 query. An alert is only claimed when at
-- least one of its channels can be delivered right now, so a missing email key
-- never silently "uses up" a price drop.
-- Concurrency: the UPDATE re-checks its WHERE on rows another run just updated
-- (READ COMMITTED re-evaluation), so the 24h / lower-price guards hold.
create or replace function public.claim_due_alerts(
  p_email_enabled boolean,
  p_sms_enabled   boolean,
  p_limit         int default 100
)
returns table (
  alert_id            uuid,
  user_id             uuid,
  alert_type          text,
  target_price        numeric,
  price               numeric,
  previous_price      numeric,
  listing_id          uuid,
  retailer_name       text,
  product_name        text,
  product_brand       text,
  product_slug        text,
  product_image       text,
  variant_label       text,
  send_email          boolean,
  send_sms            boolean,
  email               text,
  phone_e164          text,
  unsubscribe_token   uuid,
  old_notified_price  numeric,
  old_notified_at     timestamptz
)
language sql
security definer
set search_path = ''
as $$
  with due as (
    select a.id,
           b.best_price,
           b.listing_id,
           coalesce(a.last_notified_price, a.baseline_price) as prev_price,
           a.last_notified_price as old_lnp,
           a.last_notified_at    as old_lna,
           (p_email_enabled and a.notify_email and pr.email_opt_in) as can_email,
           (p_sms_enabled and a.notify_sms and pr.sms_opt_in and pr.phone_verified
              and pr.phone_e164 is not null) as can_sms
    from public.price_alerts a
    join public.v_variant_best_price b on b.variant_id = a.variant_id
    join public.profiles pr on pr.id = a.user_id
    where a.is_active
      and (
            (a.alert_type = 'target'   and b.best_price <= a.target_price)
         or (a.alert_type = 'any_drop' and b.best_price <= coalesce(a.last_notified_price, a.baseline_price)
                                                         * (1 - a.min_drop_pct / 100))
      )
      and (a.last_notified_price is null or b.best_price < a.last_notified_price)
      and (a.last_notified_at   is null or a.last_notified_at < now() - interval '24 hours')
    order by a.created_at
    limit greatest(p_limit, 0)
  ),
  claimed as (
    update public.price_alerts a
       set last_notified_price = d.best_price,
           last_notified_at    = now()
      from due d
     where a.id = d.id
       and (d.can_email or d.can_sms)
       and a.is_active
       and (a.last_notified_price is null or d.best_price < a.last_notified_price)
       and (a.last_notified_at   is null or a.last_notified_at < now() - interval '24 hours')
    returning a.id, a.user_id, a.variant_id, a.alert_type, a.target_price,
              d.best_price, d.prev_price, d.listing_id, d.can_email, d.can_sms, d.old_lnp, d.old_lna
  )
  select c.id, c.user_id, c.alert_type, c.target_price,
         c.best_price, c.prev_price, c.listing_id,
         r.name, p.name, p.brand, p.slug, p.image_url,
         nullif(concat_ws(' · ', v.shade, v.size_label), ''),
         c.can_email, c.can_sms,
         u.email::text, pr.phone_e164, pr.unsubscribe_token,
         c.old_lnp, c.old_lna
  from claimed c
  join public.product_variants v on v.id = c.variant_id
  join public.products p         on p.id = v.product_id
  join public.listings l         on l.id = c.listing_id
  join public.retailers r        on r.id = l.retailer_id
  join public.profiles pr        on pr.id = c.user_id
  join auth.users u              on u.id = c.user_id;
$$;

-- Undo a claim (every channel failed): the alert is retried on the next run.
create or replace function public.release_alert(p_alert_id uuid, p_price numeric, p_at timestamptz)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.price_alerts
     set last_notified_price = p_price,
         last_notified_at    = p_at
   where id = p_alert_id;
$$;

-- ───────────── public helpers ─────────────
-- Email footer link. The token is a random UUID known only to the recipient.
create or replace function public.unsubscribe_email(p_token uuid)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with u as (
    update public.profiles set email_opt_in = false
     where unsubscribe_token = p_token
    returning 1
  )
  select exists (select 1 from u);
$$;

-- Home page "Saved by shoppers this week": total of price drops we alerted on.
-- Returns one aggregate number, never rows.
create or replace function public.weekly_savings()
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(previous_price - price), 0)
  from public.alert_notifications
  where status = 'sent'
    and sent_at > now() - interval '7 days'
    and previous_price > price;
$$;

revoke execute on function public.claim_due_alerts(boolean, boolean, int)   from public, anon, authenticated;
revoke execute on function public.release_alert(uuid, numeric, timestamptz) from public, anon, authenticated;
revoke execute on function public.unsubscribe_email(uuid)                   from public;
revoke execute on function public.weekly_savings()                          from public;
grant  execute on function public.claim_due_alerts(boolean, boolean, int)   to service_role;
grant  execute on function public.release_alert(uuid, numeric, timestamptz) to service_role;
grant  execute on function public.unsubscribe_email(uuid)                   to anon, authenticated, service_role;
grant  execute on function public.weekly_savings()                          to anon, authenticated, service_role;
