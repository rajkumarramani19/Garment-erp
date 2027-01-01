# Garment Factory ERP

A web app for tracking orders, fabric/trims BOM, production stage progress,
contractor payments, TNA (Time & Action) calendars, and turnover — built with
Next.js (App Router). The attendance app runs entirely on Cloudflare's free plan;
the hidden factory pages were written for Supabase.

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

### Diwali bonus

Reports → Diwali bonus (office login only) works out the bonus on a chosen date from the current monthly salary and the joining date:

- 2 years of service or more: 2 months' salary.
- Less than 2 years: 2 months' salary x completed months / 24 (1 year = 1 month's salary).
- No joining date: no bonus is shown until the date is entered under Employees.

### Staff check-in

Staff open `/checkin` on their phone and tap Check in / Check out; times go straight into the daily attendance.

- **Admin registers first.** Add the employee with their phone number under Employees. Only then can they create a login at `/checkin` with that phone number, their registered name and a password they choose. "Reset password" there removes the login so they can set it again.
- **GPS or QR** is chosen under Attendance → GPS & QR check-in: GPS, QR, either, or both together (the default). Add each work location there and print its QR code. The allowed distance is 10 to 50 m (default 50); phone GPS is often off by 10-20 m, so very small limits refuse people who are really there.
- Checking in and checking out each need their own QR scan. Staff who visit printing units also start and finish at the office; the admin can type a time in on the daily attendance page for exceptions.
- Phones share GPS only on `https` sites. A fake-GPS app can defeat GPS and a photo of the QR code can defeat QR; "both together" is the strictest option.
- Changing someone's phone number removes their login, so they set a password again.

## Tech stack

- Next.js 15 as static files, Tailwind CSS
- Cloudflare Workers (API in `worker/`) and D1 (SQLite database, schema in `migrations/`)

## Run it locally

```bash
npm install
npm run dev      # builds, creates a local database and serves http://localhost:8787
```

`npm start` serves the last build again. Create the first office login as described below, with `--local` instead of `--remote`.

## Deploying to Cloudflare (free plan)

```bash
npm run build
npm run deploy   # applies new migrations, then uploads
```

- Pages are plain files, which are free to serve. Only `/api/*` runs code, about one request per screen or tap (the free plan has 100,000 a day).
- The free plan allows about 10 ms of CPU per request. That is why reports are calculated in the browser and the slow part of password hashing runs on the phone (`src/lib/password.ts`).
- D1 keeps 7 days of history on the free plan (Time Travel), so a mistake can be undone. For longer backups: `npx wrangler d1 export DB --remote --output backup.sql`. That file contains salaries; keep it private.

### Office logins

Every office login can see and change everything, salaries included. Add and remove them under Shift & holidays.

The first one, and a forgotten password when nobody else can sign in, needs a one-time code entered at `/login/setup`. Make one like this; only its hash is stored:

```bash
CODE=$(openssl rand -hex 8 | tr a-f A-F)
HASH=$(printf %s "$CODE" | sha256sum | cut -d' ' -f1)
npx wrangler d1 execute DB --remote --command "INSERT INTO setup_codes VALUES ('$HASH', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '+2 days'))"
echo "$CODE"
```

### Who can do what

- `worker/index.ts` refuses every office call without an office session; staff calls take the person from their own session, never from the request.
- Sessions are `HttpOnly` cookies that last 90 days; the database holds only their hashes.
- GPS distance and the QR code are checked on the server. Exact staff coordinates are not stored.

## The hidden factory pages

Orders, production, contractors, approvals, the dashboard and the daily TNA check are kept in the repo as `*.erp.tsx` / `*.erp.ts` (and `vercel.erp.json`), which Next.js ignores. They need a server and a Supabase project (`supabase/migrations/0001_init.sql`, `.env.example`), so bringing them back means renaming them, removing `output: "export"` and choosing a host that runs Next.js.

## Adding WhatsApp alerts later

The WhatsApp integration lives entirely in `src/lib/whatsapp/`. It's called from two places:

- `src/app/(app)/production/actions.ts` → `createStageEntry`, when a new entry needs supervisor approval.
- `src/app/api/cron/tna-check/route.ts`, once a day, for any TNA milestone that has gone late.

Until `WHATSAPP_ACCESS_TOKEN` / `WHATSAPP_PHONE_NUMBER_ID` / `WHATSAPP_ALERT_TO_NUMBER` are set, calls are no-ops that get recorded in the `whatsapp_log` table with `status = 'skipped'` — nothing else in the app depends on WhatsApp being configured.

## Project structure

```
src/app/                  pages: attendance/, employees/, reports/ for the office, checkin/ for staff, login/
src/components/           shared UI
src/lib/attendance.ts     every present/absent/late/salary rule
src/lib/checkin.ts        GPS, QR, phone and name checks (used by the server)
src/lib/api.ts            typed calls to the server
worker/                   the API: auth.ts, staff.ts, office.ts
migrations/               D1 schema
supabase/                 schema of the hidden factory pages
```
