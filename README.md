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
2. **Run the schema migration**: open the SQL editor in your Supabase project and run the contents of `supabase/migrations/0001_init.sql`, then `0002_attendance.sql`, `0003_staff_checkin.sql`, `0004_employee_shift_start.sql`, `0005_companies.sql` and `0006_staff_functions.sql` from the same folder. This creates all tables, views, RLS policies, and triggers (including auto-seeding the 8 TNA milestones whenever an order is created).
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

## Deploying to Cloudflare (free plan)

The attendance app is built as plain files (`output: "export"`), served by Cloudflare Workers static assets. Requests for them are free and no server code runs, so the free plan's CPU limit does not apply. The browser talks to Supabase directly:

- Office pages use the signed-in user's Supabase session and row level security.
- Staff pages can only call the functions in `supabase/migrations/0006_staff_functions.sql`, which check the password, session, GPS distance and QR code inside the database.
- The service role key is not used. Keep it out of Cloudflare.

Steps:

1. In Cloudflare, **Workers & Pages → Create → Import a repository** and pick this repo. The Worker name must be `staff-attendance` (as in `wrangler.jsonc`).
2. Build command: `npm run build`. Deploy command: `npm run deploy`.
3. Add the **build** variables `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Supabase Project Settings → API). Both are public by design. After changing them, build again.

**Turn off new sign-ups in Supabase** (Authentication): every signed-in office user can see and change everything, salaries included.

To try the build locally: `npm run build`, then `npm start`.

## The hidden factory pages

Orders, production, contractors, approvals, the dashboard and the daily TNA check are kept in the repo as `*.erp.tsx` / `*.erp.ts` (and `vercel.erp.json`), which Next.js ignores. They need a server, so bringing them back means renaming them, removing `output: "export"` and choosing a host that runs Next.js.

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
