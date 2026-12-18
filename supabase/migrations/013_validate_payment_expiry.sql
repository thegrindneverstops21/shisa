create or replace function public.pay_order(p_order_id uuid, p_payment_method_id uuid)
returns public.payment_status
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_order public.orders%rowtype;
  v_method public.payment_methods%rowtype;
  v_status public.payment_status;
  v_current_year integer := extract(year from current_date)::integer;
  v_current_month integer := extract(month from current_date)::integer;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  select * into v_order from public.orders
    where id = p_order_id and customer_id = v_user_id for update;
  if not found then raise exception 'Order not found'; end if;
  if v_order.status in ('cancelled', 'rejected') then raise exception 'Order cannot be paid'; end if;
  if v_order.payment_status = 'paid' then return 'paid'; end if;
  if v_order.payment_status not in ('pending', 'failed') then raise exception 'Order payment cannot be retried'; end if;

  select * into v_method from public.payment_methods
    where id = p_payment_method_id and user_id = v_user_id for update;
  if not found or left(v_method.provider_token, 9) <> 'tok_test_' then
    raise exception 'Test payment method is unavailable';
  end if;
  if v_method.exp_year < v_current_year or
     (v_method.exp_year = v_current_year and v_method.exp_month < v_current_month) then
    raise exception 'Card expiry date has passed';
  end if;

  v_status := case when v_method.last4 = '0002' then 'failed'::public.payment_status
                   else 'paid'::public.payment_status end;
  update public.payments set provider = 'test', provider_token = v_method.provider_token, status = v_status
    where order_id = p_order_id;
  if not found then raise exception 'Order payment record not found'; end if;
  update public.orders set payment_status = v_status where id = p_order_id;
  return v_status;
end;
$$;

revoke all on function public.pay_order(uuid, uuid) from public;
grant execute on function public.pay_order(uuid, uuid) to authenticated;
