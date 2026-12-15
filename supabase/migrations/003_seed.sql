insert into public.categories (id, name, slug, sort_order) values
  ('10000000-0000-0000-0000-000000000001', 'Burgers', 'burgers', 1),
  ('10000000-0000-0000-0000-000000000002', 'Wings', 'wings', 2),
  ('10000000-0000-0000-0000-000000000003', 'Straight Off The Grill', 'grill', 3),
  ('10000000-0000-0000-0000-000000000004', 'Sides', 'sides', 4),
  ('10000000-0000-0000-0000-000000000005', 'Drinks', 'drinks', 5)
on conflict (slug) do nothing;

insert into public.menu_items (id, category_id, name, description, ingredients, price_cents, is_available, is_featured, sort_order) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'The Smoky', 'Flame-grilled beef, smoked cheddar, house sauce and onion.', array['beef patty','smoked cheddar','onion','house sauce'], 12900, true, true, 1),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'Peri-Peri Wings', 'Charred wings finished in our bright South African peri-peri.', array['chicken wings','peri-peri','lime'], 9900, true, true, 2),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000003', 'Boerewors Roll', 'Traditional boerewors, chakalaka and mustard in a toasted roll.', array['boerewors','chakalaka','mustard'], 7900, true, false, 3),
  ('20000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000004', 'Flame Fries', 'Crisp fries tossed in SHISA spice.', array['potatoes','SHISA spice'], 3900, true, false, 4)
on conflict (id) do nothing;

insert into public.restaurant_settings (id, name, address, delivery_fee_cents) values
  (1, 'SHISA', 'Johannesburg, South Africa', 3500)
on conflict (id) do nothing;
