-- Creating an order failed with a foreign key error: the status log row was
-- inserted by a BEFORE trigger, when the order row did not exist yet.
-- Log from an AFTER trigger instead; keep updated_at in a BEFORE trigger.
-- Safe to run more than once.

create or replace function public.set_order_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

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
  return null;
end;
$$;

drop trigger if exists orders_set_updated_at_trigger on public.orders;
create trigger orders_set_updated_at_trigger
  before update on public.orders
  for each row execute procedure public.set_order_updated_at();

drop trigger if exists orders_status_log_trigger on public.orders;
create trigger orders_status_log_trigger
  after insert or update on public.orders
  for each row execute procedure public.log_order_status();
