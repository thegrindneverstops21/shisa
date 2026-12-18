-- Run after migrations 001 through 012 and seed migrations 003/005.
-- Uses the first existing auth user and seeded menu IDs. All changes roll back.
begin;

do $$
begin
  if not exists (select 1 from auth.users) then
    raise exception 'Create a test auth user before running this SQL test';
  end if;
end;
$$;

insert into public.promotions (code, name, kind, amount_cents, minimum_order_cents, uses, is_active)
values ('SHISA_SQL_TEST_PROMO', 'SQL test promotion', 'fixed', 1000, 0, 0, true)
on conflict (code) do update set
  kind = excluded.kind,
  amount_cents = excluded.amount_cents,
  percent = null,
  minimum_order_cents = 0,
  usage_limit = null,
  starts_at = null,
  ends_at = null,
  uses = 0,
  is_active = true;

select set_config(
  'request.jwt.claim.sub',
  (select id::text from auth.users order by created_at limit 1),
  true
);
set local role authenticated;

do $$
declare
  v_order_id uuid;
  v_duplicate_id uuid;
  v_promo_order_id uuid;
  v_discount integer;
  v_key text := 'sql-valid-' || gen_random_uuid()::text;
  v_promo_key text := 'sql-promo-' || gen_random_uuid()::text;
  v_message text;
  v_rejected boolean;
  v_lines jsonb := jsonb_build_array(jsonb_build_object(
    'menu_item_id', '20000000-0000-0000-0000-000000000001',
    'quantity', 1,
    'option_ids', jsonb_build_array('40000000-0000-0000-0000-000000000001'),
    'instructions', 'SQL test'
  ));
begin
  v_order_id := public.place_order(v_key, 'collection', null, null, '', v_lines);
  if v_order_id is null then raise exception 'Valid order returned no ID'; end if;
  v_duplicate_id := public.place_order(v_key, 'collection', null, null, '', v_lines);
  if v_duplicate_id <> v_order_id then raise exception 'Idempotency key created a duplicate order'; end if;

  v_rejected := false;
  begin
    perform public.place_order('sql-foreign-option-' || gen_random_uuid()::text, 'collection', null, null, '',
      jsonb_build_array(jsonb_build_object(
        'menu_item_id', '20000000-0000-0000-0000-000000000001',
        'quantity', 1,
        'option_ids', jsonb_build_array('40000000-0000-0000-0000-000000000005')
      )));
  exception when others then
    get stacked diagnostics v_message = message_text;
    if v_message not like 'An option is invalid or unavailable%' then raise; end if;
    v_rejected := true;
  end;
  if not v_rejected then raise exception 'Option from another dish was accepted'; end if;

  v_rejected := false;
  begin
    perform public.place_order('sql-quantity-' || gen_random_uuid()::text, 'collection', null, null, '',
      jsonb_build_array(jsonb_build_object(
        'menu_item_id', '20000000-0000-0000-0000-000000000001',
        'quantity', 21,
        'option_ids', jsonb_build_array('40000000-0000-0000-0000-000000000001')
      )));
  exception when others then
    get stacked diagnostics v_message = message_text;
    if v_message not like 'Item quantity must be between 1 and 20%' then raise; end if;
    v_rejected := true;
  end;
  if not v_rejected then raise exception 'Quantity 21 was accepted'; end if;

  v_rejected := false;
  begin
    perform public.place_order('sql-no-address-' || gen_random_uuid()::text, 'delivery', null, null, '', v_lines);
  exception when others then
    get stacked diagnostics v_message = message_text;
    if v_message not like 'Delivery address is required%' then raise; end if;
    v_rejected := true;
  end;
  if not v_rejected then raise exception 'Delivery without an address was accepted'; end if;

  v_promo_order_id := public.place_order(
    v_promo_key, 'collection', null, null, '', v_lines, 'SHISA_SQL_TEST_PROMO'
  );
  select discount_cents into v_discount from public.orders where id = v_promo_order_id;
  if v_discount <> 1000 then raise exception 'Promotion discount was not applied'; end if;
end;
$$;

rollback;
