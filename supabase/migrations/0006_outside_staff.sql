-- Staff who go to printing units etc. after starting at the office:
-- they check in at the office like everyone, but may check out from anywhere.
alter table public.employees add column if not exists works_outside boolean not null default false;
