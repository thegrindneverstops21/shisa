create or replace function public.place_order(
  p_idempotency_key text,
  p_fulfilment text,
  p_delivery_address text,
  p_table_number text,
  p_instructions text,
  p_lines jsonb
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
  v_subtotal integer := 0;
  v_delivery integer := 0;
  v_total integer := 0;
  v_line jsonb;
  v_item record;
  v_order_item_id uuid;
  v_option_id uuid;
  v_option record;
begin
  if v_customer_id is null then
    raise exception 'Authentication required';
  end if;
  if coalesce(jsonb_array_length(p_lines), 0) = 0 then
    raise exception 'Cart is empty';
  end if;

  select id into v_existing
  from public.orders
  where idempotency_key = p_idempotency_key and customer_id = v_customer_id;
  if v_existing is not null then
    return v_existing;
  end if;

  for v_line in select * from jsonb_array_elements(p_lines)
  loop
    select * into v_item
    from public.menu_items
    where id = (v_line->>'menu_item_id')::uuid
      and is_available = true;
    if v_item.id is null then
      raise exception 'Unavailable menu item';
    end if;
    v_subtotal := v_subtotal + v_item.price_cents * greatest((v_line->>'quantity')::integer, 1);
  end loop;

  if p_fulfilment = 'delivery' then
    select delivery_fee_cents into v_delivery
    from public.restaurant_settings
    where id = 1;
  end if;
  v_total := v_subtotal + coalesce(v_delivery, 0);

  insert into public.orders (
    order_number, customer_id, fulfilment, subtotal_cents, delivery_cents,
    discount_cents, total_cents, delivery_address, table_number,
    special_instructions, idempotency_key
  ) values (
    'SH-' || to_char(now(), 'YYMMDD') || '-' || substr(gen_random_uuid()::text, 1, 6),
    v_customer_id, p_fulfilment::fulfilment_type, v_subtotal, coalesce(v_delivery, 0),
    0, v_total, p_delivery_address, p_table_number, p_instructions, p_idempotency_key
  ) returning id into v_order_id;

  for v_line in select * from jsonb_array_elements(p_lines)
  loop
    select * into v_item
    from public.menu_items
    where id = (v_line->>'menu_item_id')::uuid
      and is_available = true;

    insert into public.order_items (
      order_id, menu_item_id, item_name_snapshot, unit_price_cents,
      quantity, instructions_snapshot
    ) values (
      v_order_id, v_item.id, v_item.name, v_item.price_cents,
      greatest((v_line->>'quantity')::integer, 1), coalesce(v_line->>'instructions', '')
    ) returning id into v_order_item_id;

    for v_option_id in
      select value::uuid
      from jsonb_array_elements_text(coalesce(v_line->'option_ids', '[]'::jsonb))
    loop
      select * into v_option
      from public.customization_options
      where id = v_option_id and is_available = true;
      if v_option.id is not null then
        insert into public.order_item_options (
          order_item_id, option_id, option_name_snapshot, price_cents_snapshot
        ) values (
          v_order_item_id, v_option.id, v_option.name, v_option.price_cents
        );
        v_subtotal := v_subtotal + v_option.price_cents * greatest((v_line->>'quantity')::integer, 1);
      end if;
    end loop;
  end loop;

  v_total := v_subtotal + coalesce(v_delivery, 0);
  update public.orders
  set subtotal_cents = v_subtotal, total_cents = v_total
  where id = v_order_id;

  insert into public.order_status_history (order_id, to_status, changed_by)
  values (v_order_id, 'placed', v_customer_id);
  insert into public.payments (order_id, provider, status, amount_cents)
  values (v_order_id, 'test', 'pending', v_total);

  return v_order_id;
end;
$$;
