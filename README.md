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
- **Dashboard** — monthly turnover (shipped orders), YTD turnover, order counts by status, and rejected/rework pieces for the current month.
- **Staff attendance** — employee list, daily in/out entry, holidays and shift rules, with two printable reports: the monthly consolidated report (one page per employee) and the late hours report (late minutes and salary deduction).

The app currently runs as an attendance app for two companies (Shree Sai & Sun Sai): the menu shows only the staff pages, and the order/production/contractor pages remain in the code but are not linked. Every employee belongs to a company, and attendance and reports can be filtered by it.

### Attendance rules

Editable under Attendance → Shift & holidays:

- A day needs both a login and a logout to count. With only one of them it is marked `A`, as on the existing paper report.
- Hours worked decide present (`X`, 8h+), half day (`/`, 4h+) or absent (`A`).
- Late minutes run from the person's own start time (set under Employees; the default start time if empty) and are counted only on `X` and `/` days, since `A` days are already unpaid.
- Late amount = salary / 30 days / 12 hours / 60 x late minutes. Only the final amount is rounded.
- Reports use each employee's current salary and start time, including for past months.

### Salary

Reports → Salary works out each month from the monthly salary entered under Employees; staff see only their own at `/checkin/salary`.

- One day's pay = salary / 30. Each absent day (and unpaid holiday) takes off one day, a half day takes off half. Weekly offs and paid holidays are paid.
- The late deduction from the late hours report is then taken off.
- Someone who joined or left mid-month is paid for their days only. The current month is an estimate until it ends.
- Days with only one punch count as absent; the report shows how many so they can be corrected before paying.

### Staff check-in

Staff open `/checkin` on their phone and tap Check in / Check out; times go straight into the daily attendance.

- **Admin registers first.** Add the employee with their phone number under Employees. Only then can they create a login at `/checkin` with that phone number, their registered name and a password they choose. "Reset password" there removes the login so they can set it again.
- **GPS or QR** is chosen under Attendance → GPS & QR check-in: GPS, QR, either, or both together (the default). Add each work location there and print its QR code. The allowed distance is 10 to 50 m (default 50); phone GPS is often off by 10-20 m, so very small limits refuse people who are really there.
- Checking in and checking out each need their own QR scan. Staff who visit printing units also start and finish at the office; the admin can type a time in on the daily attendance page for exceptions.
- Phones share GPS only on `https` sites. A fake-GPS app can defeat GPS and a photo of the QR code can defeat QR; "both together" is the strictest option.
- Staff are not Supabase users, because every Supabase user can read all data, including salaries. For the same reason, turn off public sign-ups in Supabase (Authentication → Sign In / Providers).

## Tech stack

- Next.js 14 (App Router, Server Actions)
- Supabase (Postgres + Auth, email/password)
- Tailwind CSS
- Recharts

## Local setup

1. **Create a Supabase project** at [supabase.com](https://supabase.com).
2. **Run the schema migration**: open the SQL editor in your Supabase project and run the contents of `supabase/migrations/0001_init.sql`, then `0002_attendance.sql`, `0003_staff_checkin.sql`, `0004_employee_shift_start.sql` and `0005_companies.sql` from the same folder. This creates all tables, views, RLS policies, and triggers (including auto-seeding the 8 TNA milestones whenever an order is created).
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

## Deploying to Cloudflare Workers

The app runs on Cloudflare through `@opennextjs/cloudflare` (`wrangler.jsonc`, `open-next.config.ts`). Use the **Workers Paid** plan: the free plan allows about 10 ms of CPU per request and checking a staff password takes about 35 ms.

1. In Cloudflare, **Workers & Pages → Create → Import a repository** and pick this repo. The Worker name must be `staff-attendance`.
2. Build command: `npm run cf:build`. Deploy command: `npm run cf:deploy`.
3. Under the **build** variables add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (they are compiled into the app).
4. After the first deploy, under the Worker's **Settings → Variables and Secrets**, add `SUPABASE_SERVICE_ROLE_KEY` and `CRON_SECRET` (any random string) as **secrets**.

The daily TNA check in `vercel.json` does not run on Cloudflare; the attendance app does not use it.

## Deploying to Vercel

1. Push this repo to GitHub (already done if you're reading this from the repo).
2. In Vercel, **Import Project** from the GitHub repo. No build configuration is needed — it's a standard Next.js app.
3. Add environment variables under **Project Settings → Environment Variables**:

   | Variable | Required | Notes |
   |---|---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase Project Settings → API |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase Project Settings → API |
   | `SUPABASE_SERVICE_ROLE_KEY` | Yes | Supabase Project Settings → API. Server-only, used by the daily TNA late-check cron job and staff check-in. |
   | `WHATSAPP_ACCESS_TOKEN` | Optional | From your WhatsApp Business Cloud API app. Leave unset to skip WhatsApp sends (they're logged as "skipped" instead of failing). |
   | `WHATSAPP_PHONE_NUMBER_ID` | Optional | WhatsApp Cloud API phone number ID. |
   | `WHATSAPP_ALERT_TO_NUMBER` | Optional | The number (with country code, no `+`) that should receive alerts — i.e. your own number. |
   | `CRON_SECRET` | Recommended | Any random string. Vercel Cron sends this automatically as a bearer token to authorize `/api/cron/tna-check`; without it the endpoint is unauthenticated. |

4. Redeploy after adding/changing environment variables (Vercel only picks them up on a new build).
5. The daily TNA late-check runs automatically via `vercel.json` (`/api/cron/tna-check`, 03:00 UTC). Vercel Cron requires a paid plan for schedules more frequent than once/day — the default here is once/day, which works on the Hobby plan too.

## Adding WhatsApp alerts later

The WhatsApp integration lives entirely in `src/lib/whatsapp/`. It's called from two places:

- `src/app/(app)/production/actions.ts` → `createStageEntry`, when a new entry needs supervisor approval.
- `src/app/api/cron/tna-check/route.ts`, once a day, for any TNA milestone that has gone late.

Until `WHATSAPP_ACCESS_TOKEN` / `WHATSAPP_PHONE_NUMBER_ID` / `WHATSAPP_ALERT_TO_NUMBER` are set, calls are no-ops that get recorded in the `whatsapp_log` table with `status = 'skipped'` — nothing else in the app depends on WhatsApp being configured.

## Project structure

```
src/
  app/
    login/                 sign-in page + auth server actions
    (app)/                 authenticated shell (sidebar layout)
      dashboard/
      orders/               list, new, [id] detail/edit, [id]/bom, [id]/tna
      production/            stage entry list + new entry form
      approvals/             pending stage-entry approval queue
      contractors/            rate setup + all-time payable summary
      contractors/payments/   weekly payable summary
    api/cron/tna-check/     daily late-TNA WhatsApp check (Vercel Cron)
  components/               shared UI (sidebar, status badges, forms, chart)
  lib/
    supabase/                browser / server / admin (service-role) clients
    whatsapp/                self-contained WhatsApp Cloud API module
    constants.ts              order statuses, stage list, TNA milestone list
    format.ts                 currency/date formatting, BOM qty + TNA status helpers
    database.types.ts         hand-written Supabase table/view types
supabase/migrations/0001_init.sql   full schema, RLS policies, triggers, views
```
