# Garment Factory ERP

A web app for tracking orders, fabric/trims BOM, production stage progress,
contractor payments, TNA (Time & Action) calendars, and turnover — built with
Next.js (App Router) and Supabase.

## Modules

- **Orders** — create/list/edit orders, with every status change logged automatically.
- **Fabric & trims BOM** — per-order fabric plan and trims list, with required quantity computed from consumption + order qty (+ wastage % for fabric).
- **Production stage tracking** — entries for Cutting → Sticker & Cut QC → Printing (optional) → Production Line → In-line Checking → Final Checking (AQL) → Ironing → Packing, each requiring supervisor approval before it counts toward pay.
- **Contractor payments** — rate per contractor/stage, automatic payable rollup (approved qty x rate), and a weekly summary view.
- **TNA calendar** — planned vs actual dates for 8 critical-path milestones per order, flagged late (red) or on track (green).
- **WhatsApp alerts** — isolated module (`src/lib/whatsapp`) that notifies you when a TNA milestone goes late or a stage entry needs approval. Works with the integration unconfigured (sends are just skipped and logged).
- **Daily brief** — one page (and a morning WhatsApp message) with the top 3 things to do, shipments due, late milestones, approvals, yesterday's production and contractor earnings.
- **Dashboard** — monthly turnover (shipped orders), YTD turnover, order counts by status, and rejected/rework pieces for the current month.

## Tech stack

- Next.js 14 (App Router, Server Actions)
- Supabase (Postgres + Auth, email/password)
- Tailwind CSS
- Recharts

## Local setup

1. **Create a Supabase project** at [supabase.com](https://supabase.com).
2. **Run the schema migration**: open the SQL editor in your Supabase project and run the contents of `supabase/migrations/0001_init.sql`, then `0002_fix_order_status_log.sql` (without it, new orders cannot be saved). This creates all tables, views, RLS policies, and triggers (including auto-seeding the 8 TNA milestones whenever an order is created).
3. **Create your login user**: Supabase Dashboard → Authentication → Users → Add user (email + password). This app uses a single login for now; the `profiles.role` column exists so supervisor/accounts/admin roles can be layered on later without a schema rebuild.
4. **Copy environment variables**:
   ```bash
   cp .env.example .env.local
   ```
   Fill in `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` from Project Settings → API. WhatsApp and cron variables are optional to start.
5. **Install and run**:
   ```bash
   npm install
   npm run dev
   ```
   Visit `http://localhost:3000` and sign in.

## Deploying to Vercel

1. Push this repo to GitHub (already done if you're reading this from the repo).
2. In Vercel, **Import Project** from the GitHub repo. No build configuration is needed — it's a standard Next.js app.
3. Add environment variables under **Project Settings → Environment Variables**:

   | Variable | Required | Notes |
   |---|---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase Project Settings → API |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase Project Settings → API |
   | `SUPABASE_SERVICE_ROLE_KEY` | Yes | Supabase Project Settings → API. Server-only, used by the daily TNA late-check cron job. |
   | `WHATSAPP_ACCESS_TOKEN` | Optional | From your WhatsApp Business Cloud API app. Leave unset to skip WhatsApp sends (they're logged as "skipped" instead of failing). |
   | `WHATSAPP_PHONE_NUMBER_ID` | Optional | WhatsApp Cloud API phone number ID. |
   | `WHATSAPP_ALERT_TO_NUMBER` | Optional | The number (with country code, no `+`) that should receive alerts — i.e. your own number. |
   | `WHATSAPP_BRIEF_TEMPLATE` | Optional | Name of the approved template used for the morning brief. See "Daily brief" below. |
   | `WHATSAPP_BRIEF_TEMPLATE_LANGUAGE` | Optional | That template's language code exactly as shown in Meta (default `en`). |
   | `CRON_SECRET` | Yes, for the daily brief | Any random string. Vercel Cron sends this automatically as a bearer token to authorize the cron endpoints. Without it `/api/cron/daily-brief` refuses to run and `/api/cron/tna-check` is unauthenticated. |

4. Redeploy after adding/changing environment variables (Vercel only picks them up on a new build).
5. The daily TNA late-check runs automatically via `vercel.json` (`/api/cron/tna-check`, 03:00 UTC). Vercel Cron requires a paid plan for schedules more frequent than once/day — the default here is once/day, which works on the Hobby plan too.

## Daily brief

Open **Daily Brief** in the sidebar at any time. **Share on WhatsApp** opens WhatsApp with the text filled in and needs no setup.

For an automatic message, `vercel.json` calls `/api/cron/daily-brief` at 02:30 UTC (8:00 am India time; on Vercel's Hobby plan it can arrive any time within that hour). It needs `CRON_SECRET` and the WhatsApp variables.

WhatsApp only delivers free text within 24 hours of your last message to the business number. For reliable delivery, create a template in WhatsApp Manager with one body variable, for example:

> Good morning. Your factory brief: {{1}}. Open the ERP for full details.

Once Meta approves it, put its name in `WHATSAPP_BRIEF_TEMPLATE`. The template message carries a one-line summary; the full brief stays in the ERP.

The rules are in `src/lib/brief/build.ts`. Contractor figures are earnings on approved work; the ERP does not record payments made, so they are not outstanding balances.

## Adding WhatsApp alerts later

The WhatsApp integration lives entirely in `src/lib/whatsapp/`. It's called from three places:

- `src/app/(app)/production/actions.ts` → `createStageEntry`, when a new entry needs supervisor approval.
- `src/app/api/cron/tna-check/route.ts`, once a day, for any TNA milestone that has gone late.
- `src/app/api/cron/daily-brief/route.ts`, once a day, with the morning brief.

Until `WHATSAPP_ACCESS_TOKEN` / `WHATSAPP_PHONE_NUMBER_ID` / `WHATSAPP_ALERT_TO_NUMBER` are set, calls are no-ops that get recorded in the `whatsapp_log` table with `status = 'skipped'` — nothing else in the app depends on WhatsApp being configured.

## Project structure

```
src/
  app/
    login/                 sign-in page + auth server actions
    (app)/                 authenticated shell (sidebar layout)
      dashboard/
      brief/                 daily brief page
      orders/               list, new, [id] detail/edit, [id]/bom, [id]/tna
      production/            stage entry list + new entry form
      approvals/             pending stage-entry approval queue
      contractors/            rate setup + all-time payable summary
      contractors/payments/   weekly payable summary
    api/cron/daily-brief/   morning brief WhatsApp message (Vercel Cron)
    api/cron/tna-check/     daily late-TNA WhatsApp check (Vercel Cron)
  components/               shared UI (sidebar, status badges, forms, chart)
  lib/
    brief/                   daily brief queries (load.ts) and rules (build.ts)
    supabase/                browser / server / admin (service-role) clients
    whatsapp/                self-contained WhatsApp Cloud API module
    constants.ts              order statuses, stage list, TNA milestone list
    format.ts                 currency/date formatting, BOM qty + TNA status helpers
    database.types.ts         hand-written Supabase table/view types
supabase/migrations/0001_init.sql   full schema, RLS policies, triggers, views
supabase/migrations/0002_*.sql       fix for saving new orders
```
