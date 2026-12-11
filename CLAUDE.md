# CLAUDE.md — Glow & Save (beauty price comparison site)

> Put this file in the **root of the project folder**, next to `docs/build-spec.md` (a copy of `1-vscode-build-handover.md`). Claude Code reads `CLAUDE.md` automatically at the start of every session.
>
> **Kickoff prompt to paste into Claude Code in VS Code:**
> ```
> Read CLAUDE.md and docs/build-spec.md. Then start Milestone 1. Ask me before
> creating any cloud resources (Supabase project, Vercel, Twilio) or anything that costs money.
> Stop at the end of each milestone, summarize what you built and how to test it, and wait for me.
> ```

---

## 1. What we're building
A website where shoppers search for a beauty product or tool, see its price at every store side by side, view its price history, and sign up for **email or text alerts when the price drops**. The site is for the owner's girlfriend and will be public later. It earns money through affiliate links.

- **Full technical spec:** `docs/build-spec.md`. It has the schema SQL, Edge Function logic, cron setup, alert rules and guardrails. **It is the source of truth.** If this file and the spec disagree, follow the spec and tell the user.
- **Design:** Figma file "Glow & Save — Website UI", https://www.figma.com/design/uiVaUUrvb9d0NQ7LyioQa5. §5 below summarizes it, so you can build without opening Figma.

## 2. Stack
- **Next.js (latest, App Router) + TypeScript + Tailwind CSS v4**, using `src/` off and the `@/*` import alias
- **Supabase**: a **new, dedicated project**. The user has another Supabase project for a different app. **Never touch it.** Confirm the project ref with the user before running migrations.
- Supabase Edge Functions (Deno) + `pg_cron` + `pg_net` for scheduled price checks
- **SerpApi** (Google Shopping) for price data, **Resend** for email, **Twilio** for SMS (Milestone 6)
- Recharts for the price chart, `@supabase/ssr` for auth and data access, hosted on Vercel
- Package manager: **npm**

## 3. Rules
1. **Secrets:** never commit `.env*`. Never put `SERPAPI_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, Resend or Twilio keys in client code or in any variable prefixed `NEXT_PUBLIC_`. Edge Function secrets are set with `supabase secrets set`.
2. **The browser never calls SerpApi, Resend or Twilio.** Pages read only from Supabase. Live SerpApi calls happen only in Edge Functions.
3. **Database changes** go only in numbered migrations under `supabase/migrations/`. Never edit an applied migration; add a new one. Every table has RLS enabled.
4. Generate DB types after schema changes: `npx supabase gen types typescript --project-id <ref> > lib/database.types.ts`.
5. Use **server components** for catalog reads. Use client components only for interactive parts (variant picker, alert form, chart, filters).
6. Use **design tokens only** (§5.1). No raw hex values in components.
7. Accessibility: semantic HTML, labels on every input, visible focus ring (`cocoa-500`), and alt text on product images.
8. Keep commits small, one per task, with clear messages. Don't push or deploy unless asked.
9. Before saying a milestone is done, run `npm run lint`, `npm run build`, and the milestone's acceptance checks. Report any failures honestly.
10. **Ask first** before anything that creates cloud resources, costs money, or sends real emails or texts.
11. **Figma connector:** the user's Figma account is on a plan with a very small monthly limit of connector calls. **Don't call Figma tools** unless the user asks. Use §5 instead.

## 4. Milestones (stop after each one)

### Milestone 1 — Scaffold and design system (no backend yet)
- `npx create-next-app@latest glow-and-save --ts --tailwind --eslint --app --use-npm --import-alias "@/*"`
- Add fonts with `next/font/google`: **Fraunces** (600) for display text and **DM Sans** (400/500/600) for everything else.
- Put the tokens from §5.1 in `app/globals.css` with `@theme`.
- Build the shared components in `components/ui` and `components/bento` (§5.3).
- Build the **Home** page as a static mockup using mock data in `lib/mock-data.ts`. Match §5.4.
- ✅ Done when `npm run build` passes and Home matches the Figma layout at 1440px wide and stacks cleanly at 390px.

### Milestone 2 — Supabase and schema
- Ask the user to create the new Supabase project, or to approve you creating it, and to give you the project ref, URL and anon key.
- `npx supabase init`, then add `supabase/migrations/0001_init.sql` from the spec, then `npx supabase link` and `npx supabase db push`.
- Add `lib/supabase/server.ts` and `lib/supabase/client.ts` with `@supabase/ssr`. Generate types.
- Seed script `supabase/seed.sql`: 6 retailers and about 10 products with variants, listings and a few `price_history` rows, so pages work before the API is connected.
- ✅ Done when changing a listing's `current_price` in SQL adds exactly one `price_history` row, and an anonymous client can read products but not `price_alerts`.

### Milestone 3 — Real pages on real data
- Build **Search** (`/search?q=`, `/search?category=`) using the `search_products` RPC, **Product Detail** (`/product/[slug]`), and the `/go/[listingId]` affiliate redirect.
- Swap Home's mock data for queries against the views (`v_product_summary`, `v_variant_best_price`, `v_variant_90d_low`).
- ✅ Done when searching "lip mask" returns seeded products, the product page lists retailers cheapest first with the best one highlighted, the chart shows history, and changing the variant updates prices.

### Milestone 4 — Live price data
- Edge Functions `_shared/serpapi.ts`, `_shared/match.ts`, `search-and-ingest`, `fetch-prices` (spec §5). Ask the user for `SERPAPI_KEY`.
- Wire `/api/search` so it falls back to `search-and-ingest` when the DB returns fewer than 3 results. Add rate limiting.
- `0002_cron.sql`: scheduled run every 6 hours (spec §6).
- ✅ Done when searching a new product calls the API once and repeating the search hits only the DB, and `cron.job_run_details` shows a successful run.

### Milestone 5 — Accounts and email alerts
- Auth: magic link + Google, `/auth/callback`, profile auto-created on signup.
- **Set Alert** modal, **Watchlist** page, **Settings** page.
- `check-alerts` Edge Function + Resend email template (spec §5.5), with an unsubscribe link.
- ✅ Done when an alert with a target above the current price sends exactly one email, re-running sends no duplicate, and users can only see their own alerts.

### Milestone 6 — SMS, monetization, launch prep
- Twilio Verify for phone numbers, the SMS opt-in checkbox with consent wording (§5.4 modal), `twilio-inbound` for STOP/START, and an A2P 10DLC registration reminder for the user.
- Affiliate URLs, `/disclosure` page, privacy policy page, footer disclosure.
- Vercel deploy (only when the user asks).

## 5. Design summary (from the Figma file)

### 5.1 Tokens — `app/globals.css`
```css
@import "tailwindcss";

@theme {
  --color-butter-50:  #FFFDF5;  /* page background */
  --color-butter-100: #FFF8E1;  /* yellow tiles */
  --color-butter-200: #FDEFC3;
  --color-butter-300: #F8E3A1;  /* "Lowest price" badge */
  --color-blush-50:   #FFF5F7;
  --color-blush-100:  #FCE4EA;  /* pink tiles */
  --color-blush-200:  #F8CBD6;  /* alert tile */
  --color-blush-300:  #F2AFC0;  /* "% off" badge, chart fill */
  --color-cocoa-400:  #A47864;  /* muted text, placeholders */
  --color-cocoa-500:  #8B5E4A;  /* primary buttons, links */
  --color-cocoa-600:  #6B4434;  /* secondary text, hover */
  --color-cocoa-800:  #3E2A22;  /* body text, footer background */

  --font-display: var(--font-fraunces);
  --font-sans:    var(--font-dm-sans);

  --radius-tile: 24px;
  --radius-control: 14px;
  --shadow-tile: 0 4px 20px rgb(62 42 34 / 0.06);
}
```
- Text is always `cocoa-800`, or white on `cocoa-500` and darker. Muted text is `cocoa-600`, placeholders `cocoa-400`.
- Tile border: `1px` `cocoa-800` at 10% opacity (`border-cocoa-800/10`).
- **Type scale:** H1 56/64, H2 36/44, H3 24/32 (all Fraunces 600). Body L 18/28, Body 16/24, Body semibold 16/24 (600), Small 14/20, Caption 12/16 (500). Price L 32/40 (600, `tabular-nums`), Price M 20/28 (600).

### 5.2 Bento grid
- Content width **1200px**, centered, page padding 120px on desktop. **12 columns, 20px gap, row unit 180px** (`grid-auto-rows: 180px`).
- `<BentoTile cols={n} rows={n} tone="white|butter|blush|...">` maps to `col-span-n row-span-n`.
- Tiles: `rounded-tile`, padding 24 (hero 40, promo 28–32), `shadow-tile`, border as above, `overflow-hidden`.
- Neighboring tiles never share a color. Mix white, `butter-100` and `blush-100`/`blush-200`.
- **Below 768px:** single column, tiles at auto height, in the reading order listed for each page. 768–1279px: 6 columns, with spans scaled down (12→6, 9/8→6, 6→6, 4/3→3).

### 5.3 Components to build
| Component | Spec |
|---|---|
| `Header` | Logo (pink 4-point sparkle + "Glow & Save" in Fraunces 24), compact search (340px, h-44), nav links Deals / Categories / My Watchlist (`cocoa-600`), "Sign in" small secondary button or avatar |
| `SearchBar` | `size="lg"` (h-64, rounded-18, Body L placeholder, button "Search" with icon) and `size="sm"` (h-44, icon-only button). White background with a border. Placeholder: "Search a product, brand or tool…" |
| `Button` | primary (`cocoa-500` bg, white text), secondary (white, 1.5px `cocoa-500` border and text), soft (`blush-100` bg), ghost; sizes md (12/22 padding) and sm (6/16); rounded-14 |
| `Chip` | Pill, 6/14 padding, Small text, white with a faint border. `selected` = `cocoa-500` bg with white text |
| `Badge` | Caption-size pill: `lowest` (`butter-300`), `discount` (`blush-300`, "25% off"), `low90` (white), `hit` (white, "Price hit!") |
| `ProductCard` | White, rounded-20, padding 12; image area (rounded-16, `butter-100` or `blush-100`) with a discount badge at the top left; uppercase brand caption (`cocoa-400`), name (Body semibold, 2 lines max), price (Price M), "Lowest of N stores" (Small) |
| `RetailerRow` | Row with 10/14 padding, rounded-14: logo circle 36, name (+ "Lowest price" badge on the best row, which gets a `butter-100` background), shipping note, stock status, price (Price M), Buy button (primary on the best row, secondary elsewhere). Out-of-stock rows at 50% opacity and listed last |
| `PriceChart` | Recharts area chart: `cocoa-500` line 2.5px, `blush-300` fill at 45%, 30d/90d/180d toggle chips, "90-day low: $X" badge |
| `AlertForm` | Segmented control "Any drop / Below a price", $ price input, Email me / Text me checkboxes, "Notify me" button |
| `AlertCard` | 56px thumbnail, brand caption, name, "Target $X · Now $Y", status badge (Watching / Price hit! / Paused), Edit link |
| `Toggle`, `Checkbox`, `Radio` | Fill `cocoa-500` when on; toggle off state `butter-200`; 18px checkbox with radius 5 |
| `Footer` | `cocoa-800` background, rounded-24; "Glow & Save" in `butter-100`; the line "We may earn a commission when you buy through our links." in `blush-100`; links About / Disclosure / Privacy / Contact |

### 5.4 Pages (tile positions as column, row, column span × row span)
**Home** (6 rows)
| Tile | Position | Tone | Content → data |
|---|---|---|---|
| Hero search | c0 r0, 8×2 | butter-100 | H1 "Find your favorites for less", subline "We compare beauty prices across top stores, so you never overpay.", large SearchBar, "Popular:" chips → `/search?q=` |
| Price alert promo | c8 r0, 4×2 | blush-100 | Bell icon, H3 "Never miss a price drop", text, "Start a watchlist" → sign in, then `/watchlist` |
| Today's best deals | c0 r2, 9×2 | white | H3 + "See all deals" link, 4 ProductCards → products with the biggest gap between `highest_list_price` and `lowest_price` |
| Stores we compare | c9 r2, 3×1 | butter-200 | Retailer logo circles, "12 stores, checked every 6 hours" → `retailers` count |
| Savings stat | c9 r3, 3×1 | blush-200 | "Saved by shoppers this week", Price L total → sum of drops from `alert_notifications` (show a placeholder until real data exists) |
| Shop by category | c0 r4, 6×2 | white | 3×2 mini-tiles alternating butter/blush: Skincare, Makeup, Hair, Tools, Fragrance, Nails, with product counts → `/search?category=` |
| Trending searches | c6 r4, 6×1 | blush-50 | Wrapping chips → most-searched queries (static list for now) |
| How it works | c6 r5, 6×1 | butter-100 | 3 numbered steps: Search / Compare / Get alerts |

**Search Results** (title row "24 results for “lip mask”" + "Sort" chip; grid of 4 rows)
- Filters tile c0 r0 3×4 white: Category and Brand checkboxes, price range slider, "In stock only" and "On sale" toggles. Filters update URL search params.
- Result tiles are 3×2 white, at c3/c6/c9 on rows 0 and 2: image (h-180), brand, name, price + "Lowest of N stores", bell button (opens the Set Alert modal).
- The 6th slot (c9 r2, blush-100) is the promo "Can't find it?" + "Search more stores" button → `search-and-ingest`.
- Add loading skeletons (`butter-100` shimmer) and an empty state.

**Product Detail** (breadcrumb; grid of 5 rows)
| Tile | Position | Tone | Content |
|---|---|---|---|
| Product hero | c0 r0, 6×2 | white | Image (230 wide), brand, H2 name, rating line, shade swatches (selected = 2.5px `cocoa-500` ring), size chips, "Prices last checked X ago" |
| Best price | c6 r0, 3×2 | butter-100 | "Lowest price" badge, Price L, "at {retailer}", struck-through list price + discount badge, "Buy at {retailer}" (FILL width) → `/go/[listingId]`, shipping note |
| Price alert | c9 r0, 3×2 | blush-200 | Bell, H3 "Want it cheaper?", AlertForm. Logged-out users see "Sign in required to save alerts" |
| Compare all stores | c0 r2, 9×2 | white | H3 + "Shade · Size", 4 RetailerRows + "Show N more stores" |
| Price history | c9 r2, 3×2 | butter-200 | H3, range chips, chart, 90-day low badge, "Now $X above its 90-day low" |
| About this product | c0 r4, 6×1 | white | Description + attribute chips |
| You might also like | c6 r4, 6×1 | blush-50 | 3 compact cards (44px image, name, price) |

Mobile order: hero → best price → alert → compare → history → details → similar. Add a sticky bottom bar on mobile with "From $X · Buy" and a bell button.

**Watchlist** (4 rows): header tile 12×1 `butter-100` (H2 "My Watchlist", "Watching N items · N price hits", filter chips All / Price hit / Watching / Paused); price-hit card c0 r1 6×2 `blush-200` (big image, "Price hit!" badge, H2 name, "Target · Now", "Buy now for $X" + "Edit alert"); AlertCards 3×1 white; "Notifications" tile 3×1 `butter-100` with Email and Text toggles; "Find something else to watch" tile 6×1 `blush-50` with a large SearchBar. Empty state: "Your watchlist is empty" + "Find something to watch".

**Set Alert modal**: 480px wide, white, rounded-24, padding 28, overlay `cocoa-800` at 40%. Contents: product thumbnail + name + "Now $X"; H3 "Set a price alert"; radio "Tell me about any price drop" / "Tell me when it drops below [$ input]"; "How should we tell you?": "Email me at {email}" checkbox, "Text me" checkbox → phone input + soft "Send code" button; consent caption (`cocoa-400`): *"By checking "Text me" you agree to receive automated price alert texts from Glow & Save. Msg & data rates may apply. Reply STOP to cancel."*; right-aligned "Cancel" (secondary) and "Save alert" (primary). Trap focus, close on Esc.

**Not in Figma yet (build from these notes):** Sign In (centered 480px card on `butter-50`, "Continue with Google", email magic link, then "Check your inbox"), Settings (bento tiles: Account, Email alerts toggle, Text alerts with phone verification), and the email template (600px, `butter-50` background, white card, old price struck through, new price large, discount badge, "Buy at {retailer}" button, "Manage alerts", Unsubscribe link).

## 6. Folder structure
Follow `docs/build-spec.md` §3. Add:
```
lib/mock-data.ts        # Milestone 1 only; delete once real data is wired
components/bento/       # BentoGrid.tsx, BentoTile.tsx
docs/build-spec.md      # the full technical spec
```

## 7. Commands
```
npm run dev                         # local site at http://localhost:3000
npm run lint && npm run build       # run before finishing any milestone
npx supabase db push                # apply migrations (linked project)
npx supabase functions serve        # run Edge Functions locally
npx supabase functions deploy <name>
```

## 8. Open questions for the user (ask when you reach them)
- Final site name and domain (the "Glow & Save" name is a placeholder).
- Which stores matter most (Ulta, Sephora, Amazon, Target, Walmart…), which sets seed data and affiliate priorities.
- SerpApi plan and monthly search budget, which sets the cron batch size.
- Whether SMS is needed at launch or can wait until after the email alerts are proven.
