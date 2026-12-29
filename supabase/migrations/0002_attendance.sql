-- Staff attendance: employees, daily in/out times, holidays and shift rules.
-- Present/absent/late figures are computed in src/lib/attendance.ts, never stored.

create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  department text not null,
  designation text not null,
  gender text not null default 'MALE' check (gender in ('MALE', 'FEMALE', 'OTHER')),
  monthly_salary numeric(12, 2) not null default 0 check (monthly_salary >= 0),
  joined_on date,
  left_on date,
  created_at timestamptz not null default now(),
  check (left_on is null or joined_on is null or left_on >= joined_on)
);

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees (id) on delete restrict,
  work_date date not null,
  login_time time,
  logout_time time,
  updated_by uuid references auth.users (id),
  updated_at timestamptz not null default now(),
  unique (employee_id, work_date)
);

create index if not exists attendance_work_date_idx on public.attendance (work_date);

create table if not exists public.holidays (
  holiday_date date primary key,
  name text not null,
  paid boolean not null default true
);

-- exactly one row (id is always 1)
create table if not exists public.attendance_settings (
  id smallint primary key default 1 check (id = 1),
  company_name text not null default 'Garment ERP',
  company_address text not null default '',
  shift_name text not null default 'H1',
  shift_start time not null default '09:00',
  grace_minutes integer not null default 0 check (grace_minutes >= 0),
  full_day_hours numeric(4, 2) not null default 8 check (full_day_hours > 0),
  half_day_hours numeric(4, 2) not null default 4 check (half_day_hours > 0),
  weekly_off_day smallint not null default 0 check (weekly_off_day between 0 and 6),
  salary_days integer not null default 30 check (salary_days > 0),
  salary_hours_per_day numeric(4, 2) not null default 12 check (salary_hours_per_day > 0),
  check (half_day_hours <= full_day_hours)
);

insert into public.attendance_settings (id) values (1) on conflict (id) do nothing;

alter table public.employees enable row level security;
alter table public.attendance enable row level security;
alter table public.holidays enable row level security;
alter table public.attendance_settings enable row level security;

create policy "employees: authenticated full access" on public.employees
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "attendance: authenticated full access" on public.attendance
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "holidays: authenticated full access" on public.holidays
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "attendance_settings: authenticated full access" on public.attendance_settings
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
