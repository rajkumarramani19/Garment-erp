-- Staff self check-in by GPS and/or QR code.
-- Staff are NOT Supabase auth users: any authenticated user can read every
-- table (salaries included). They sign in with phone + password and only ever
-- reach the database through server code using the service role.

alter table public.employees add column if not exists phone text unique check (phone ~ '^[0-9]{10}$');

alter table public.attendance_settings add column if not exists checkin_mode text not null default 'gps_and_qr'
  check (checkin_mode in ('gps', 'qr', 'gps_or_qr', 'gps_and_qr'));

create table if not exists public.work_locations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  radius_m integer not null default 100 check (radius_m between 20 and 5000),
  qr_token uuid not null default gen_random_uuid() unique,
  created_at timestamptz not null default now()
);

-- one row per employee who has set a password
create table if not exists public.staff_logins (
  employee_id uuid primary key references public.employees (id) on delete cascade,
  password_hash text not null,
  failed_attempts integer not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.staff_sessions (
  token_hash text primary key,
  employee_id uuid not null references public.staff_logins (employee_id) on delete cascade,
  expires_at timestamptz not null
);

-- how each self check-in was verified; exact coordinates are not kept
create table if not exists public.attendance_punches (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees (id) on delete restrict,
  work_date date not null,
  kind text not null check (kind in ('in', 'out')),
  method text not null check (method in ('gps', 'qr', 'gps_and_qr')),
  location_name text not null,
  distance_m integer,
  punched_at timestamptz not null default now()
);

create index if not exists attendance_punches_date_idx on public.attendance_punches (work_date);

alter table public.work_locations enable row level security;
alter table public.staff_logins enable row level security;
alter table public.staff_sessions enable row level security;
alter table public.attendance_punches enable row level security;

create policy "work_locations: authenticated full access" on public.work_locations
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "attendance_punches: authenticated read" on public.attendance_punches
  for select using (auth.role() = 'authenticated');

-- staff_logins and staff_sessions deliberately have no policies: service role only.
