-- One attendance app shared by two companies; every employee belongs to one.
create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  address text not null default '',
  created_at timestamptz not null default now()
);

insert into public.companies (name) values ('Shree Sai Knits'), ('Sansai') on conflict (name) do nothing;

alter table public.employees add column if not exists company_id uuid references public.companies (id) on delete restrict;
update public.employees set company_id = (select id from public.companies where name = 'Shree Sai Knits')
  where company_id is null;
alter table public.employees alter column company_id set not null;

alter table public.companies enable row level security;
create policy "companies: authenticated full access" on public.companies
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
