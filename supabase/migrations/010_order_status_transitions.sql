create or replace function public.enforce_order_status_transition()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_reason text := nullif(trim(new.cancellation_reason), '');
  v_valid boolean := false;
begin
  if new.status = old.status then
    return new;
  end if;

  v_valid := case old.status
    when 'placed' then new.status in ('accepted', 'rejected', 'cancelled')
    when 'accepted' then new.status in ('preparing', 'cancelled')
    when 'preparing' then new.status in ('ready', 'cancelled')
    when 'ready' then
      (new.status = 'completed' and new.fulfilment <> 'delivery') or
      (new.status = 'out_for_delivery' and new.fulfilment = 'delivery') or
      new.status = 'cancelled'
    when 'out_for_delivery' then new.status in ('completed', 'cancelled')
    else false
  end;
  if not v_valid then
    raise exception 'Invalid order status transition: % to %', old.status, new.status;
  end if;
  if new.status in ('rejected', 'cancelled') and v_reason is null then
    raise exception 'A reason is required to reject or cancel an order';
  end if;

  if new.status = 'accepted' then new.accepted_at := now(); end if;
  if new.status = 'preparing' then new.preparing_at := now(); end if;
  if new.status = 'ready' then new.ready_at := now(); end if;
  if new.status = 'completed' then new.completed_at := now(); end if;
  if new.status = 'cancelled' then new.cancelled_at := now(); end if;

  insert into public.order_status_history (order_id, from_status, to_status, reason, changed_by)
  values (new.id, old.status, new.status, v_reason, auth.uid());
  return new;
end;
$$;

revoke all on function public.enforce_order_status_transition() from public;

drop trigger if exists order_status_transition on public.orders;
create trigger order_status_transition
before update of status on public.orders
for each row execute function public.enforce_order_status_transition();
