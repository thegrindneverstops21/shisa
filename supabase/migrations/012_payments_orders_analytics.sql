drop function if exists public.place_order(text, text, text, text, text, jsonb);

create or replace function public.place_order(
  p_idempotency_key text,
  p_fulfilment text,
  p_delivery_address text,
  p_table_number text,
  p_instructions text,
  p_lines jsonb,
  p_promo_code text default null,
  p_payment_method_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_customer_id uuid := auth.uid();
  v_order_id uuid;
  v_existing uuid;
  v_subtotal numeric := 0;
  v_delivery integer := 0;
  v_discount numeric := 0;
  v_total numeric := 0;
  v_line jsonb;
  v_item record;
  v_order_item_id uuid;
  v_option_id uuid;
  v_option record;
  v_group record;
  v_quantity integer;
  v_option_count integer;
  v_valid_option_count integer;
  v_selected_ids uuid[];
  v_settings record;
  v_profile record;
  v_promotion public.promotions%rowtype;
  v_payment_method public.payment_methods%rowtype;
  v_customer_name text;
begin
  if v_customer_id is null then raise exception 'Authentication required'; end if;
  if nullif(trim(p_idempotency_key), '') is null then raise exception 'Idempotency key is required'; end if;

  select id into v_existing from public.orders
  where idempotency_key = p_idempotency_key and customer_id = v_customer_id;
  if v_existing is not null then return v_existing; end if;

  if p_fulfilment not in ('delivery', 'collection', 'dine_in') then
    raise exception 'Invalid fulfilment method';
  end if;
  if jsonb_typeof(p_lines) is distinct from 'array' then raise exception 'Cart lines must be an array'; end if;
  if jsonb_array_length(p_lines) = 0 then raise exception 'Cart is empty'; end if;
  if p_fulfilment = 'delivery' and coalesce(trim(p_delivery_address), '') = '' then
    raise exception 'Delivery address is required';
  end if;
  if p_fulfilment = 'dine_in' and coalesce(trim(p_table_number), '') = '' then
    raise exception 'Table number is required';
  end if;

  select * into v_settings from public.restaurant_settings where id = 1;
  if found then
    if not v_settings.accepting_orders then raise exception 'Restaurant is not accepting orders'; end if;
    if p_fulfilment = 'delivery' and not v_settings.delivery_enabled then raise exception 'Delivery is unavailable'; end if;
    if p_fulfilment = 'collection' and not v_settings.collection_enabled then raise exception 'Collection is unavailable'; end if;
    if p_fulfilment = 'dine_in' and not v_settings.dine_in_enabled then raise exception 'Dine-in is unavailable'; end if;
    if p_fulfilment = 'delivery' then v_delivery := coalesce(v_settings.delivery_fee_cents, 0); end if;
  end if;

  if p_fulfilment = 'dine_in' and exists (select 1 from public.dining_tables) and not exists (
    select 1 from public.dining_tables where label = trim(p_table_number) and is_active
  ) then raise exception 'Dine-in table is unavailable'; end if;

  if p_payment_method_id is not null then
    select * into v_payment_method from public.payment_methods
    where id = p_payment_method_id and user_id = v_customer_id;
    if not found then raise exception 'Payment method is unavailable'; end if;
  end if;

  for v_line in select value from jsonb_array_elements(p_lines)
  loop
    if coalesce(v_line->>'quantity', '') !~ '^[0-9]+$' then raise exception 'Invalid item quantity'; end if;
    v_quantity := (v_line->>'quantity')::integer;
    if v_quantity < 1 or v_quantity > 20 then raise exception 'Item quantity must be between 1 and 20'; end if;
    select * into v_item from public.menu_items
      where id = (v_line->>'menu_item_id')::uuid and is_available and not is_archived;
    if v_item.id is null then raise exception 'Unavailable menu item'; end if;
    if jsonb_typeof(coalesce(v_line->'option_ids', '[]'::jsonb)) is distinct from 'array' then
      raise exception 'Customisation options must be an array';
    end if;

    select coalesce(array_agg(value::uuid), array[]::uuid[]) into v_selected_ids
      from jsonb_array_elements_text(coalesce(v_line->'option_ids', '[]'::jsonb));
    select count(*) into v_option_count from unnest(v_selected_ids);
    select count(distinct o.id) into v_valid_option_count
      from public.customization_options o
      join public.customization_groups g on g.id = o.group_id
      where o.id = any(v_selected_ids) and o.is_available and g.menu_item_id = v_item.id;
    if v_option_count <> v_valid_option_count then raise exception 'An option is invalid or unavailable'; end if;
    if v_option_count <> (select count(distinct selected_id) from unnest(v_selected_ids) as selected_id) then
      raise exception 'Duplicate customisation option';
    end if;

    for v_group in select * from public.customization_groups where menu_item_id = v_item.id
    loop
      select count(*) into v_option_count from public.customization_options o
        where o.group_id = v_group.id and o.id = any(v_selected_ids);
      if v_option_count < greatest(v_group.min_selections, case when v_group.is_required then 1 else 0 end)
        or v_option_count > v_group.max_selections then
        raise exception 'Invalid selection count for %', v_group.name;
      end if;
    end loop;
    if exists (
      select 1 from public.option_dependencies d where d.option_id = any(v_selected_ids)
        and not (d.depends_on_option_id = any(v_selected_ids))
    ) then raise exception 'A selected option requires another option'; end if;

    v_subtotal := v_subtotal + v_item.price_cents::numeric * v_quantity;
    select coalesce(sum(o.price_cents), 0) into v_option_count
      from public.customization_options o where o.id = any(v_selected_ids);
    v_subtotal := v_subtotal + v_option_count::numeric * v_quantity;
  end loop;

  if nullif(trim(p_promo_code), '') is not null then
    select * into v_promotion from public.promotions
      where upper(code) = upper(trim(p_promo_code)) order by id limit 1 for update;
    if not found or not v_promotion.is_active then raise exception 'Promotion code is invalid'; end if;
    if v_promotion.starts_at is not null and v_promotion.starts_at > now() then raise exception 'Promotion is not active yet'; end if;
    if v_promotion.ends_at is not null and v_promotion.ends_at <= now() then raise exception 'Promotion has expired'; end if;
    if v_subtotal < v_promotion.minimum_order_cents then raise exception 'Order does not meet the promotion minimum'; end if;
    if v_promotion.usage_limit is not null and v_promotion.uses >= v_promotion.usage_limit then
      raise exception 'Promotion usage limit has been reached';
    end if;
    if v_promotion.kind = 'percent' then
      if v_promotion.percent is null or v_promotion.percent < 1 or v_promotion.percent > 100 then
        raise exception 'Promotion configuration is invalid';
      end if;
      v_discount := floor(v_subtotal * v_promotion.percent / 100);
    else
      v_discount := greatest(v_promotion.amount_cents, 0);
    end if;
    v_discount := least(v_subtotal, v_discount);
  end if;
  v_total := greatest(v_subtotal + v_delivery - v_discount, 0);
  if v_total > 2147483647 or v_subtotal > 2147483647 then raise exception 'Order total is too large'; end if;

  select * into v_profile from public.profiles where id = v_customer_id;
  v_customer_name := coalesce(nullif(trim(concat_ws(' ', v_profile.name, v_profile.surname)), ''), 'Customer');

  insert into public.orders (
    order_number, customer_id, customer_name, customer_phone, fulfilment,
    subtotal_cents, delivery_cents, discount_cents, total_cents,
    delivery_address, table_number, special_instructions, idempotency_key
  ) values (
    'SH-' || to_char(now(), 'YYMMDD') || '-' || substr(gen_random_uuid()::text, 1, 6),
    v_customer_id, v_customer_name, v_profile.contact_number,
    p_fulfilment::public.fulfilment_type, v_subtotal::integer, v_delivery,
    v_discount::integer, v_total::integer, nullif(trim(p_delivery_address), ''),
    nullif(trim(p_table_number), ''), coalesce(trim(p_instructions), ''), p_idempotency_key
  ) returning id into v_order_id;

  for v_line in select value from jsonb_array_elements(p_lines)
  loop
    v_quantity := (v_line->>'quantity')::integer;
    select * into v_item from public.menu_items
      where id = (v_line->>'menu_item_id')::uuid and is_available and not is_archived;
    insert into public.order_items (order_id, menu_item_id, item_name_snapshot, unit_price_cents, quantity, instructions_snapshot)
    values (v_order_id, v_item.id, v_item.name, v_item.price_cents, v_quantity, coalesce(v_line->>'instructions', ''))
    returning id into v_order_item_id;
    for v_option_id in select value::uuid from jsonb_array_elements_text(coalesce(v_line->'option_ids', '[]'::jsonb))
    loop
      select o.* into v_option from public.customization_options o
        join public.customization_groups g on g.id = o.group_id
        where o.id = v_option_id and o.is_available and g.menu_item_id = v_item.id;
      insert into public.order_item_options (order_item_id, option_id, option_name_snapshot, price_cents_snapshot)
      values (v_order_item_id, v_option.id, v_option.name, v_option.price_cents);
    end loop;
  end loop;

  insert into public.order_status_history (order_id, to_status, changed_by)
    values (v_order_id, 'placed', v_customer_id);
  insert into public.payments (order_id, provider, provider_token, status, amount_cents)
    values (v_order_id, 'test', v_payment_method.provider_token, 'pending', v_total::integer);
  if v_promotion.id is not null then
    insert into public.promotion_redemptions (promotion_id, order_id, customer_id)
      values (v_promotion.id, v_order_id, v_customer_id);
    update public.promotions set uses = uses + 1 where id = v_promotion.id;
  end if;
  return v_order_id;
exception when unique_violation then
  select id into v_existing from public.orders
    where idempotency_key = p_idempotency_key and customer_id = v_customer_id;
  if v_existing is not null then return v_existing; end if;
  raise;
end;
$$;

revoke all on function public.place_order(text, text, text, text, text, jsonb, text, uuid) from public;
grant execute on function public.place_order(text, text, text, text, text, jsonb, text, uuid) to authenticated;

create or replace function public.add_payment_method(
  p_card_number text,
  p_exp_month integer,
  p_exp_year integer
)
returns table(method_id uuid, brand text, last4 text, exp_month integer, exp_year integer, is_default boolean)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_number text;
  v_brand text;
  v_sum integer := 0;
  v_digit integer;
  v_index integer;
  v_default boolean;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if p_card_number is null or p_card_number !~ '^[0-9 -]+$' then raise exception 'Enter a valid test card number'; end if;
  v_number := regexp_replace(p_card_number, '[ -]', '', 'g');
  if length(v_number) < 12 or length(v_number) > 19 then raise exception 'Enter a valid test card number'; end if;
  if p_exp_month not between 1 and 12 or p_exp_year < extract(year from current_date)::integer or
     (p_exp_year = extract(year from current_date)::integer and p_exp_month < extract(month from current_date)::integer) then
    raise exception 'Card expiry date has passed';
  end if;

  for v_index in 1..length(v_number) loop
    v_digit := substr(v_number, v_index, 1)::integer;
    if mod(length(v_number) - v_index, 2) = 1 then
      v_digit := v_digit * 2;
      if v_digit > 9 then v_digit := v_digit - 9; end if;
    end if;
    v_sum := v_sum + v_digit;
  end loop;
  if mod(v_sum, 10) <> 0 then raise exception 'Test card number failed validation'; end if;

  v_brand := case
    when v_number like '4%' then 'Visa'
    when v_number ~ '^(5[1-5]|2(2[2-9]|[3-6][0-9]|7[01]|720))' then 'Mastercard'
    when v_number ~ '^3[47]' then 'American Express'
    when v_number ~ '^(6011|65)' then 'Discover'
    else 'Other'
  end;
  perform 1 from auth.users where id = v_user_id for update;
  select not exists (select 1 from public.payment_methods where user_id = v_user_id) into v_default;
  return query insert into public.payment_methods as pm (
    user_id, brand, last4, exp_month, exp_year, provider_token, is_default
  ) values (
    v_user_id, v_brand, right(v_number, 4), p_exp_month, p_exp_year,
    'tok_test_' || gen_random_uuid()::text, v_default
  ) returning pm.id, pm.brand, pm.last4, pm.exp_month, pm.exp_year, pm.is_default;
end;
$$;

revoke all on function public.add_payment_method(text, integer, integer) from public;
grant execute on function public.add_payment_method(text, integer, integer) to authenticated;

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

-- Disable the earlier client-selected payment result RPC; payments must use pay_order.
revoke all on function public.complete_test_payment(uuid, boolean) from public, anon, authenticated;

create or replace function public.admin_analytics(p_from timestamptz, p_to timestamptz)
returns table(report_date date, revenue_cents bigint, completed_order_count bigint, order_count bigint)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'Admin access required'; end if;
  if p_from is null or p_to is null or p_to <= p_from then raise exception 'Invalid analytics date range'; end if;

  return query
  with dates as (
    select generate_series(
      date_trunc('day', p_from)::date,
      date_trunc('day', p_to - interval '1 microsecond')::date,
      interval '1 day'
    )::date as report_date
  )
  select dates.report_date,
    coalesce(sum(o.total_cents) filter (
      where o.payment_status = 'paid' and o.status not in ('cancelled', 'rejected')
    ), 0)::bigint,
    count(o.id) filter (where o.status = 'completed')::bigint,
    count(o.id)::bigint
  from dates left join public.orders o on o.placed_at::date = dates.report_date
  group by dates.report_date order by dates.report_date;
end;
$$;

revoke all on function public.admin_analytics(timestamptz, timestamptz) from public;
grant execute on function public.admin_analytics(timestamptz, timestamptz) to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'orders'
  ) then
    alter publication supabase_realtime add table public.orders;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'order_status_history'
  ) then
    alter publication supabase_realtime add table public.order_status_history;
  end if;
end;
$$;
