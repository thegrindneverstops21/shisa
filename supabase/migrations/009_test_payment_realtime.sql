create or replace function public.complete_test_payment(
  p_order_id uuid,
  p_succeeded boolean
)
returns public.payment_status
language plpgsql
security definer
set search_path = public
as $$
declare
  v_customer_id uuid := auth.uid();
  v_order public.orders%rowtype;
  v_status public.payment_status;
begin
  if v_customer_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id and customer_id = v_customer_id
  for update;
  if not found then
    raise exception 'Order not found';
  end if;
  if v_order.status in ('cancelled', 'rejected') then
    raise exception 'Payment cannot be processed for this order';
  end if;

  select status into v_status
  from public.payments
  where order_id = p_order_id and provider = 'test'
  for update;
  if not found then
    raise exception 'Test payment record not found';
  end if;
  if v_status = 'paid' then
    return v_status;
  end if;

  v_status := case when p_succeeded then 'paid'::public.payment_status
                   else 'failed'::public.payment_status end;
  update public.payments set status = v_status where order_id = p_order_id;
  update public.orders set payment_status = v_status where id = p_order_id;
  return v_status;
end;
$$;

revoke all on function public.complete_test_payment(uuid, boolean) from public;
grant execute on function public.complete_test_payment(uuid, boolean) to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'orders'
  ) then
    alter publication supabase_realtime add table public.orders;
  end if;
end;
$$;
