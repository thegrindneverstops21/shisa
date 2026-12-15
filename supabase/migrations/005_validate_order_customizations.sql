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
  v_group record;
  v_quantity integer;
  v_option_count integer;
  v_valid_option_count integer;
  v_selected_ids uuid[];
  v_settings record;
begin
  if v_customer_id is null then
    raise exception 'Authentication required';
  end if;
  if p_fulfilment not in ('delivery', 'collection', 'dine_in') then
    raise exception 'Invalid fulfilment method';
  end if;
  if coalesce(jsonb_typeof(p_lines), '') <> 'array' or jsonb_array_length(p_lines) = 0 then
    raise exception 'Cart is empty';
  end if;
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
  end if;

  select id into v_existing
  from public.orders
  where idempotency_key = p_idempotency_key and customer_id = v_customer_id;
  if v_existing is not null then return v_existing; end if;

  for v_line in select value from jsonb_array_elements(p_lines)
  loop
    if coalesce(v_line->>'quantity', '') !~ '^[0-9]+$' then raise exception 'Invalid item quantity'; end if;
    v_quantity := (v_line->>'quantity')::integer;
    if v_quantity < 1 or v_quantity > 20 then raise exception 'Item quantity must be between 1 and 20'; end if;
    select * into v_item from public.menu_items
      where id = (v_line->>'menu_item_id')::uuid and is_available = true;
    if v_item.id is null then raise exception 'Unavailable menu item'; end if;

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
      select 1 from public.option_dependencies d
      where d.option_id = any(v_selected_ids)
        and not (d.depends_on_option_id = any(v_selected_ids))
    ) then raise exception 'A selected option requires another option'; end if;

    v_subtotal := v_subtotal + v_item.price_cents * v_quantity;
    select coalesce(sum(o.price_cents), 0) into v_option_count
      from public.customization_options o where o.id = any(v_selected_ids);
    v_subtotal := v_subtotal + v_option_count * v_quantity;
  end loop;

  if p_fulfilment = 'delivery' then
    select coalesce(delivery_fee_cents, 0) into v_delivery from public.restaurant_settings where id = 1;
  end if;
  v_total := v_subtotal + coalesce(v_delivery, 0);

  insert into public.orders (
    order_number, customer_id, fulfilment, subtotal_cents, delivery_cents,
    discount_cents, total_cents, delivery_address, table_number,
    special_instructions, idempotency_key
  ) values (
    'SH-' || to_char(now(), 'YYMMDD') || '-' || substr(gen_random_uuid()::text, 1, 6),
    v_customer_id, p_fulfilment::public.fulfilment_type, v_subtotal, coalesce(v_delivery, 0),
    0, v_total, nullif(trim(p_delivery_address), ''), nullif(trim(p_table_number), ''),
    coalesce(p_instructions, ''), p_idempotency_key
  ) returning id into v_order_id;

  for v_line in select value from jsonb_array_elements(p_lines)
  loop
    v_quantity := (v_line->>'quantity')::integer;
    select * into v_item from public.menu_items
      where id = (v_line->>'menu_item_id')::uuid and is_available = true;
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
  insert into public.payments (order_id, provider, status, amount_cents)
    values (v_order_id, 'test', 'pending', v_total);
  return v_order_id;
end;
$$;

revoke all on function public.place_order(text, text, text, text, text, jsonb) from public;
grant execute on function public.place_order(text, text, text, text, text, jsonb) to authenticated;

insert into public.customization_groups (id, menu_item_id, name, kind, is_required, min_selections, max_selections, sort_order) values
  ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Pick your cheese', 'choice', true, 1, 1, 1),
  ('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', 'Make it extra', 'choice', false, 0, 2, 2),
  ('30000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000002', 'Choose your heat', 'choice', true, 1, 1, 1)
on conflict (id) do nothing;

insert into public.customization_options (id, group_id, name, price_cents, is_available, sort_order) values
  ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'Smoked cheddar', 0, true, 1),
  ('40000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000001', 'Blue cheese', 1200, true, 2),
  ('40000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000002', 'Extra patty', 3500, true, 1),
  ('40000000-0000-0000-0000-000000000004', '30000000-0000-0000-0000-000000000002', 'Bacon', 1800, true, 2),
  ('40000000-0000-0000-0000-000000000005', '30000000-0000-0000-0000-000000000003', 'Mild', 0, true, 1),
  ('40000000-0000-0000-0000-000000000006', '30000000-0000-0000-0000-000000000003', 'Hot', 0, true, 2),
  ('40000000-0000-0000-0000-000000000007', '30000000-0000-0000-0000-000000000003', 'Extra hot', 0, true, 3)
on conflict (id) do nothing;
