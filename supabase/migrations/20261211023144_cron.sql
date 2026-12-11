-- Spec §6: refresh prices every 6 hours, plus housekeeping.
-- Needs Vault secrets 'project_url' and 'cron_secret' (created out of band,
-- never in a migration). fetch-prices checks x-cron-secret against Vault.
-- Spend is capped inside the function (FETCH_BATCH_SIZE, SERPAPI_MONTHLY_LIMIT).

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Re-runnable: drop old copies of these jobs first.
select cron.unschedule(jobname)
from cron.job
where jobname in ('fetch-prices-every-6h', 'prune-ingest-logs');

select cron.schedule(
  'fetch-prices-every-6h',
  '0 */6 * * *',
  $$
  select net.http_post(
    url     := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url')
               || '/functions/v1/fetch-prices',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
    ),
    body    := '{}'::jsonb,
    timeout_milliseconds := 150000
  );
  $$
);

-- Daily: drop rate-limit rows older than 2 days and cron/http logs older than 14 days.
select cron.schedule(
  'prune-ingest-logs',
  '17 3 * * *',
  $$
  delete from public.ingest_requests where created_at < now() - interval '2 days';
  delete from cron.job_run_details where end_time < now() - interval '14 days';
  $$
);
