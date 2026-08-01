-- Garment Factory ERP - initial schema
-- Single-user today, but every table carries created_by / role hooks so
-- multi-role access (supervisor, accounts, admin) can be layered on later
-- via RLS policy changes only - no table rebuild required.

-- ---------------------------------------------------------------------
-- profiles: one row per auth user, holds the future "role"
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  role text not null default 'admin' check (role in ('admin', 'supervisor', 'accounts')),
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data ->> 'full_name');
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ---------------------------------------------------------------------
-- orders
-- ---------------------------------------------------------------------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  style_number text not null,
  lot_number text,
  customer text not null,
  order_qty integer not null check (order_qty > 0),
  budgeted_cost_per_piece numeric(12, 2) not null default 0,
  order_value numeric(14, 2) not null default 0,
  status text not null default 'Booked' check (status in ('Booked', 'In production', 'Shipped')),
  ship_date date,
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists orders_status_idx on public.orders (status);
create index if not exists orders_ship_date_idx on public.orders (ship_date);

create table if not exists public.order_status_log (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  status text not null check (status in ('Booked', 'In production', 'Shipped')),
  changed_at timestamptz not null default now(),
  changed_by uuid references auth.users (id)
);

create index if not exists order_status_log_order_idx on public.order_status_log (order_id);

-- log the initial status + every status change automatically
create or replace function public.log_order_status()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_status_log (order_id, status, changed_by)
    values (new.id, new.status, new.created_by);
  elsif tg_op = 'UPDATE' and new.status is distinct from old.status then
    insert into public.order_status_log (order_id, status, changed_by)
    values (new.id, new.status, auth.uid());
  end if;
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists orders_status_log_trigger on public.orders;
create trigger orders_status_log_trigger
  before insert or update on public.orders
  for each row execute procedure public.log_order_status();

-- ---------------------------------------------------------------------
-- fabric plan (per order)
-- ---------------------------------------------------------------------
create table if not exists public.fabric_plan (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  fabric_type text not null,
  gsm numeric(8, 2),
  consumption_per_piece numeric(10, 4) not null default 0,
  wastage_percent numeric(5, 2) not null default 0,
  supplier text,
  lead_time_days integer,
  created_at timestamptz not null default now()
);

create index if not exists fabric_plan_order_idx on public.fabric_plan (order_id);

-- ---------------------------------------------------------------------
-- trims BOM (per order, one row per trim item)
-- ---------------------------------------------------------------------
create table if not exists public.trims_bom (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  trim_name text not null,
  consumption_per_piece numeric(10, 4) not null default 0,
  supplier text,
  lead_time_days integer,
  created_at timestamptz not null default now()
);

create index if not exists trims_bom_order_idx on public.trims_bom (order_id);

-- ---------------------------------------------------------------------
-- production stage entries
-- ---------------------------------------------------------------------
create table if not exists public.stage_entries (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  stage text not null check (stage in (
    'Cutting',
    'Sticker & Cut QC',
    'Printing',
    'Production Line',
    'In-line Checking',
    'Final Checking (AQL)',
    'Ironing',
    'Packing'
  )),
  contractor_name text not null,
  entry_date date not null default current_date,
  qty_done integer not null default 0 check (qty_done >= 0),
  qty_rejected integer not null default 0 check (qty_rejected >= 0),
  qty_rework integer not null default 0 check (qty_rework >= 0),
  approval_status text not null default 'pending' check (approval_status in ('pending', 'approved')),
  approved_at timestamptz,
  approved_by uuid references auth.users (id),
  notes text,
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now()
);

create index if not exists stage_entries_order_idx on public.stage_entries (order_id);
create index if not exists stage_entries_contractor_idx on public.stage_entries (contractor_name, stage);
create index if not exists stage_entries_approval_idx on public.stage_entries (approval_status);

-- "approved quantity" that counts toward pay = qty_done - rejected - rework
create or replace view public.stage_entries_payable
  with (security_invoker = true) as
select
  se.*,
  greatest(se.qty_done - se.qty_rejected - se.qty_rework, 0) as approved_qty
from public.stage_entries se
where se.approval_status = 'approved';

-- ---------------------------------------------------------------------
-- contractor rates (per contractor/stage pair)
-- ---------------------------------------------------------------------
create table if not exists public.contractor_rates (
  id uuid primary key default gen_random_uuid(),
  contractor_name text not null,
  stage text not null check (stage in (
    'Cutting',
    'Sticker & Cut QC',
    'Printing',
    'Production Line',
    'In-line Checking',
    'Final Checking (AQL)',
    'Ironing',
    'Packing'
  )),
  rate_per_piece numeric(10, 2) not null default 0,
  updated_at timestamptz not null default now(),
  unique (contractor_name, stage)
);

-- rollup: approved qty x rate per contractor/stage
create or replace view public.contractor_payable_summary
  with (security_invoker = true) as
select
  p.contractor_name,
  p.stage,
  coalesce(sum(p.approved_qty), 0) as approved_qty,
  coalesce(r.rate_per_piece, 0) as rate_per_piece,
  coalesce(sum(p.approved_qty), 0) * coalesce(r.rate_per_piece, 0) as payable_amount
from public.stage_entries_payable p
left join public.contractor_rates r
  on r.contractor_name = p.contractor_name and r.stage = p.stage
group by p.contractor_name, p.stage, r.rate_per_piece;

-- weekly summary: approved qty x rate per contractor/stage/ISO week
create or replace view public.contractor_weekly_summary
  with (security_invoker = true) as
select
  p.contractor_name,
  p.stage,
  date_trunc('week', p.entry_date)::date as week_start,
  (date_trunc('week', p.entry_date) + interval '6 days')::date as week_end,
  sum(p.approved_qty) as approved_qty,
  coalesce(r.rate_per_piece, 0) as rate_per_piece,
  sum(p.approved_qty) * coalesce(r.rate_per_piece, 0) as payable_amount
from public.stage_entries_payable p
left join public.contractor_rates r
  on r.contractor_name = p.contractor_name and r.stage = p.stage
group by p.contractor_name, p.stage, date_trunc('week', p.entry_date), r.rate_per_piece
order by week_start desc;

-- ---------------------------------------------------------------------
-- TNA (time & action) milestones
-- ---------------------------------------------------------------------
create table if not exists public.tna_milestones (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  milestone text not null check (milestone in (
    'Fabric Booking',
    'Fabric In-house',
    'Cutting Start',
    'Cutting Complete',
    'Production Start',
    'Production Complete',
    'Final Checking',
    'Ship Date'
  )),
  planned_date date,
  actual_date date,
  late_alert_sent boolean not null default false,
  created_at timestamptz not null default now(),
  unique (order_id, milestone)
);

create index if not exists tna_milestones_order_idx on public.tna_milestones (order_id);

-- seed the 8 milestone rows whenever a new order is created
create or replace function public.seed_tna_milestones()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.tna_milestones (order_id, milestone)
  values
    (new.id, 'Fabric Booking'),
    (new.id, 'Fabric In-house'),
    (new.id, 'Cutting Start'),
    (new.id, 'Cutting Complete'),
    (new.id, 'Production Start'),
    (new.id, 'Production Complete'),
    (new.id, 'Final Checking'),
    (new.id, 'Ship Date');
  return new;
end;
$$;

drop trigger if exists orders_seed_tna_trigger on public.orders;
create trigger orders_seed_tna_trigger
  after insert on public.orders
  for each row execute procedure public.seed_tna_milestones();

-- ---------------------------------------------------------------------
-- WhatsApp alert log (kept isolated from the rest of the schema)
-- ---------------------------------------------------------------------
create table if not exists public.whatsapp_log (
  id uuid primary key default gen_random_uuid(),
  message text not null,
  status text not null check (status in ('sent', 'failed', 'skipped')),
  related_type text,
  related_id uuid,
  error text,
  sent_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Row Level Security
-- Single user today: any authenticated user has full access.
-- To add roles later, tighten these policies using profiles.role -
-- no schema changes required.
-- ---------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.orders enable row level security;
alter table public.order_status_log enable row level security;
alter table public.fabric_plan enable row level security;
alter table public.trims_bom enable row level security;
alter table public.stage_entries enable row level security;
alter table public.contractor_rates enable row level security;
alter table public.tna_milestones enable row level security;
alter table public.whatsapp_log enable row level security;

create policy "profiles: self read" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles: self update" on public.profiles
  for update using (auth.uid() = id);

create policy "orders: authenticated full access" on public.orders
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "order_status_log: authenticated full access" on public.order_status_log
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "fabric_plan: authenticated full access" on public.fabric_plan
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "trims_bom: authenticated full access" on public.trims_bom
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "stage_entries: authenticated full access" on public.stage_entries
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "contractor_rates: authenticated full access" on public.contractor_rates
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "tna_milestones: authenticated full access" on public.tna_milestones
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "whatsapp_log: authenticated full access" on public.whatsapp_log
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

-- views run with security_invoker so they need explicit select grants
grant select on public.stage_entries_payable to authenticated;
grant select on public.contractor_payable_summary to authenticated;
grant select on public.contractor_weekly_summary to authenticated;
