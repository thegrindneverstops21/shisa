-- Idempotent starter catalog for Batch D. Existing admin edits are preserved on reruns.
insert into public.categories (id, name, slug, sort_order) values
  ('10000000-0000-0000-0000-000000000006', 'Comfort', 'comfort', 6),
  ('10000000-0000-0000-0000-000000000007', 'Desserts', 'desserts', 7)
on conflict (slug) do nothing;

insert into public.menu_items (id, category_id, name, description, ingredients, price_cents, image_path, is_available, is_featured, sort_order) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'The Smoky', 'Flame-grilled beef, smoked cheddar, house sauce and onion.', array['beef patty','smoked cheddar','onion','house sauce'], 12900, 'the-smoky.jpg', true, true, 1),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'Peri-Peri Wings', 'Charred wings finished in bright South African peri-peri.', array['chicken wings','peri-peri','lime'], 9900, 'peri-peri-wings.jpg', true, true, 2),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000003', 'Boerewors Roll', 'Traditional boerewors, chakalaka and mustard in a toasted roll.', array['boerewors','chakalaka','mustard'], 7900, 'boerewors-roll.jpg', true, false, 3),
  ('20000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000004', 'Flame Fries', 'Crisp fries tossed in SHISA spice.', array['potatoes','SHISA spice'], 3900, 'flame-fries.jpg', true, false, 4),
  ('20000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000003', 'Karoo Lamb Chops', 'Flame-seared lamb chops with rosemary and lemon.', array['Karoo lamb','rosemary','lemon'], 18900, null, true, true, 5),
  ('20000000-0000-0000-0000-000000000006', '10000000-0000-0000-0000-000000000003', 'Pepper Rump Steak', 'Grilled rump steak with cracked pepper butter.', array['beef rump','black pepper','butter'], 16900, null, true, false, 6),
  ('20000000-0000-0000-0000-000000000007', '10000000-0000-0000-0000-000000000003', 'Flame-Grilled Chicken', 'Quarter chicken, flame grilled and brushed with house basting.', array['chicken','house basting','lemon'], 11900, null, true, false, 7),
  ('20000000-0000-0000-0000-000000000008', '10000000-0000-0000-0000-000000000001', 'Double Ember Burger', 'Two flame-grilled patties, cheddar, pickles and ember sauce.', array['beef patties','cheddar','pickles','ember sauce'], 15900, null, true, true, 8),
  ('20000000-0000-0000-0000-000000000009', '10000000-0000-0000-0000-000000000001', 'Mushroom Swiss Burger', 'Flame-grilled beef, sautéed mushrooms and Swiss cheese.', array['beef patty','mushrooms','Swiss cheese'], 13900, null, true, false, 9),
  ('20000000-0000-0000-0000-000000000010', '10000000-0000-0000-0000-000000000002', 'Sticky BBQ Wings', 'Smoky grilled wings glazed with sticky barbecue sauce.', array['chicken wings','BBQ glaze','sesame'], 9900, null, true, false, 10),
  ('20000000-0000-0000-0000-000000000011', '10000000-0000-0000-0000-000000000002', 'Lemon Herb Wings', 'Charred wings with lemon, garlic and garden herbs.', array['chicken wings','lemon','garlic','herbs'], 9900, null, true, false, 11),
  ('20000000-0000-0000-0000-000000000012', '10000000-0000-0000-0000-000000000006', 'Three-Cheese Mac', 'Creamy macaroni baked with a golden cheese crust.', array['macaroni','cheddar','mozzarella','parmesan'], 8900, null, true, true, 12),
  ('20000000-0000-0000-0000-000000000013', '10000000-0000-0000-0000-000000000006', 'Pap & Tomato Gravy', 'Soft maize pap served with slow-cooked tomato gravy.', array['maize meal','tomato','onion'], 5900, null, true, false, 13),
  ('20000000-0000-0000-0000-000000000014', '10000000-0000-0000-0000-000000000004', 'House Chakalaka', 'A warmly spiced South African tomato and bean relish.', array['tomato','beans','peppers','onion'], 4500, null, true, false, 14),
  ('20000000-0000-0000-0000-000000000015', '10000000-0000-0000-0000-000000000004', 'Charred Sweet Corn', 'Sweet corn grilled over open flame with seasoned butter.', array['sweet corn','butter','SHISA spice'], 4900, null, true, false, 15),
  ('20000000-0000-0000-0000-000000000016', '10000000-0000-0000-0000-000000000007', 'Malva Pudding', 'Warm apricot sponge pudding with a rich cream sauce.', array['apricot','sponge cake','cream'], 6900, null, true, true, 16),
  ('20000000-0000-0000-0000-000000000017', '10000000-0000-0000-0000-000000000007', 'Milk Tart', 'Classic cinnamon milk tart with a crisp pastry shell.', array['milk custard','cinnamon','pastry'], 5900, null, true, false, 17),
  ('20000000-0000-0000-0000-000000000018', '10000000-0000-0000-0000-000000000005', 'Fresh Lemonade', 'House-made lemon juice, lightly sweetened and served cold.', array['lemon','water','sugar'], 3900, null, true, false, 18)
on conflict (id) do nothing;

-- Fill the four already licensed image paths without overwriting an admin-set image.
update public.menu_items as item set image_path = coalesce(item.image_path, seed.image_path)
from (values
  ('20000000-0000-0000-0000-000000000001'::uuid, 'the-smoky.jpg'::text),
  ('20000000-0000-0000-0000-000000000002'::uuid, 'peri-peri-wings.jpg'::text),
  ('20000000-0000-0000-0000-000000000003'::uuid, 'boerewors-roll.jpg'::text),
  ('20000000-0000-0000-0000-000000000004'::uuid, 'flame-fries.jpg'::text)
) as seed(id, image_path)
where item.id = seed.id;

insert into public.customization_groups (id, menu_item_id, name, kind, is_required, min_selections, max_selections, sort_order) values
  ('50000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Choose your patty', 'choice', true, 1, 1, 1),
  ('50000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', 'Add extras', 'choice', false, 0, 3, 2),
  ('50000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000002', 'Choose your heat', 'choice', true, 1, 1, 1),
  ('50000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000002', 'Choose a dip', 'choice', false, 0, 2, 2),
  ('50000000-0000-0000-0000-000000000005', '20000000-0000-0000-0000-000000000003', 'Choose your relish', 'choice', true, 1, 1, 1),
  ('50000000-0000-0000-0000-000000000006', '20000000-0000-0000-0000-000000000004', 'Choose your seasoning', 'choice', true, 1, 1, 1),
  ('50000000-0000-0000-0000-000000000007', '20000000-0000-0000-0000-000000000004', 'Add a dip', 'choice', false, 0, 2, 2),
  ('50000000-0000-0000-0000-000000000008', '20000000-0000-0000-0000-000000000005', 'Choose doneness', 'choice', true, 1, 1, 1),
  ('50000000-0000-0000-0000-000000000009', '20000000-0000-0000-0000-000000000005', 'Choose a baste', 'choice', true, 1, 1, 2),
  ('50000000-0000-0000-0000-000000000010', '20000000-0000-0000-0000-000000000006', 'Choose doneness', 'choice', true, 1, 1, 1),
  ('50000000-0000-0000-0000-000000000011', '20000000-0000-0000-0000-000000000006', 'Finish your steak', 'choice', false, 0, 2, 2),
  ('50000000-0000-0000-0000-000000000012', '20000000-0000-0000-0000-000000000007', 'Choose your basting', 'choice', true, 1, 1, 1),
  ('50000000-0000-0000-0000-000000000013', '20000000-0000-0000-0000-000000000008', 'Choose your patty', 'choice', true, 1, 1, 1),
  ('50000000-0000-0000-0000-000000000014', '20000000-0000-0000-0000-000000000008', 'Add extras', 'choice', false, 0, 3, 2),
  ('50000000-0000-0000-0000-000000000015', '20000000-0000-0000-0000-000000000009', 'Add extras', 'choice', false, 0, 3, 1),
  ('50000000-0000-0000-0000-000000000016', '20000000-0000-0000-0000-000000000010', 'Choose your heat', 'choice', true, 1, 1, 1),
  ('50000000-0000-0000-0000-000000000017', '20000000-0000-0000-0000-000000000010', 'Choose a dip', 'choice', false, 0, 2, 2),
  ('50000000-0000-0000-0000-000000000018', '20000000-0000-0000-0000-000000000011', 'Choose your finish', 'choice', true, 1, 1, 1),
  ('50000000-0000-0000-0000-000000000019', '20000000-0000-0000-0000-000000000012', 'Make it yours', 'choice', false, 0, 3, 1),
  ('50000000-0000-0000-0000-000000000020', '20000000-0000-0000-0000-000000000013', 'Choose your gravy', 'choice', true, 1, 1, 1),
  ('50000000-0000-0000-0000-000000000021', '20000000-0000-0000-0000-000000000014', 'Choose your spice', 'choice', true, 1, 1, 1),
  ('50000000-0000-0000-0000-000000000022', '20000000-0000-0000-0000-000000000015', 'Choose a finish', 'choice', false, 0, 2, 1),
  ('50000000-0000-0000-0000-000000000023', '20000000-0000-0000-0000-000000000016', 'Serve it with', 'choice', false, 0, 2, 1),
  ('50000000-0000-0000-0000-000000000024', '20000000-0000-0000-0000-000000000017', 'Serve it with', 'choice', false, 0, 2, 1),
  ('50000000-0000-0000-0000-000000000025', '20000000-0000-0000-0000-000000000018', 'Choose sweetness', 'choice', true, 1, 1, 1)
on conflict (id) do nothing;

insert into public.customization_options (id, group_id, name, price_cents, is_available, sort_order) values
  ('60000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', 'Classic beef', 0, true, 1),
  ('60000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000001', 'Double beef', 4500, true, 2),
  ('60000000-0000-0000-0000-000000000003', '50000000-0000-0000-0000-000000000001', 'Plant-based patty', 2000, true, 3),
  ('60000000-0000-0000-0000-000000000004', '50000000-0000-0000-0000-000000000002', 'Extra smoked cheddar', 1000, true, 1),
  ('60000000-0000-0000-0000-000000000005', '50000000-0000-0000-0000-000000000002', 'Avocado', 1200, true, 2),
  ('60000000-0000-0000-0000-000000000006', '50000000-0000-0000-0000-000000000002', 'Crispy bacon', 1800, true, 3),
  ('60000000-0000-0000-0000-000000000007', '50000000-0000-0000-0000-000000000003', 'Mild peri-peri', 0, true, 1),
  ('60000000-0000-0000-0000-000000000008', '50000000-0000-0000-0000-000000000003', 'Medium peri-peri', 0, true, 2),
  ('60000000-0000-0000-0000-000000000009', '50000000-0000-0000-0000-000000000003', 'Extra hot peri-peri', 0, true, 3),
  ('60000000-0000-0000-0000-000000000010', '50000000-0000-0000-0000-000000000004', 'Peri mayo', 1000, true, 1),
  ('60000000-0000-0000-0000-000000000011', '50000000-0000-0000-0000-000000000004', 'Blue cheese', 1200, true, 2),
  ('60000000-0000-0000-0000-000000000012', '50000000-0000-0000-0000-000000000005', 'Chakalaka', 0, true, 1),
  ('60000000-0000-0000-0000-000000000013', '50000000-0000-0000-0000-000000000005', 'Tomato relish', 0, true, 2),
  ('60000000-0000-0000-0000-000000000014', '50000000-0000-0000-0000-000000000005', 'Caramelised onion', 500, true, 3),
  ('60000000-0000-0000-0000-000000000015', '50000000-0000-0000-0000-000000000006', 'SHISA spice', 0, true, 1),
  ('60000000-0000-0000-0000-000000000016', '50000000-0000-0000-0000-000000000006', 'Lemon herb', 0, true, 2),
  ('60000000-0000-0000-0000-000000000017', '50000000-0000-0000-0000-000000000006', 'Sea salt', 0, true, 3),
  ('60000000-0000-0000-0000-000000000018', '50000000-0000-0000-0000-000000000007', 'Peri mayo', 1000, true, 1),
  ('60000000-0000-0000-0000-000000000019', '50000000-0000-0000-0000-000000000007', 'Tomato relish', 800, true, 2),
  ('60000000-0000-0000-0000-000000000020', '50000000-0000-0000-0000-000000000008', 'Medium', 0, true, 1),
  ('60000000-0000-0000-0000-000000000021', '50000000-0000-0000-0000-000000000008', 'Medium rare', 0, true, 2),
  ('60000000-0000-0000-0000-000000000022', '50000000-0000-0000-0000-000000000008', 'Well done', 0, true, 3),
  ('60000000-0000-0000-0000-000000000023', '50000000-0000-0000-0000-000000000009', 'Rosemary garlic', 0, true, 1),
  ('60000000-0000-0000-0000-000000000024', '50000000-0000-0000-0000-000000000009', 'Peri butter', 500, true, 2),
  ('60000000-0000-0000-0000-000000000025', '50000000-0000-0000-0000-000000000010', 'Medium rare', 0, true, 1),
  ('60000000-0000-0000-0000-000000000026', '50000000-0000-0000-0000-000000000010', 'Medium', 0, true, 2),
  ('60000000-0000-0000-0000-000000000027', '50000000-0000-0000-0000-000000000010', 'Well done', 0, true, 3),
  ('60000000-0000-0000-0000-000000000028', '50000000-0000-0000-0000-000000000011', 'Pepper butter', 1000, true, 1),
  ('60000000-0000-0000-0000-000000000029', '50000000-0000-0000-0000-000000000011', 'Mushroom sauce', 1500, true, 2),
  ('60000000-0000-0000-0000-000000000030', '50000000-0000-0000-0000-000000000011', 'Blue cheese crumble', 1200, true, 3),
  ('60000000-0000-0000-0000-000000000031', '50000000-0000-0000-0000-000000000012', 'Lemon herb baste', 0, true, 1),
  ('60000000-0000-0000-0000-000000000032', '50000000-0000-0000-0000-000000000012', 'Peri-peri baste', 0, true, 2),
  ('60000000-0000-0000-0000-000000000033', '50000000-0000-0000-0000-000000000012', 'Smoky BBQ baste', 0, true, 3),
  ('60000000-0000-0000-0000-000000000034', '50000000-0000-0000-0000-000000000013', 'Classic beef', 0, true, 1),
  ('60000000-0000-0000-0000-000000000035', '50000000-0000-0000-0000-000000000013', 'Plant-based patty', 2000, true, 2),
  ('60000000-0000-0000-0000-000000000036', '50000000-0000-0000-0000-000000000014', 'Avocado', 1200, true, 1),
  ('60000000-0000-0000-0000-000000000037', '50000000-0000-0000-0000-000000000014', 'Crispy bacon', 1800, true, 2),
  ('60000000-0000-0000-0000-000000000038', '50000000-0000-0000-0000-000000000014', 'Jalapeños', 700, true, 3),
  ('60000000-0000-0000-0000-000000000039', '50000000-0000-0000-0000-000000000015', 'Extra Swiss cheese', 1000, true, 1),
  ('60000000-0000-0000-0000-000000000040', '50000000-0000-0000-0000-000000000015', 'Caramelised onion', 500, true, 2),
  ('60000000-0000-0000-0000-000000000041', '50000000-0000-0000-0000-000000000015', 'Avocado', 1200, true, 3),
  ('60000000-0000-0000-0000-000000000042', '50000000-0000-0000-0000-000000000016', 'Mild BBQ', 0, true, 1),
  ('60000000-0000-0000-0000-000000000043', '50000000-0000-0000-0000-000000000016', 'Smoky medium', 0, true, 2),
  ('60000000-0000-0000-0000-000000000044', '50000000-0000-0000-0000-000000000016', 'Hot BBQ', 0, true, 3),
  ('60000000-0000-0000-0000-000000000045', '50000000-0000-0000-0000-000000000017', 'Ranch dip', 1000, true, 1),
  ('60000000-0000-0000-0000-000000000046', '50000000-0000-0000-0000-000000000017', 'Blue cheese dip', 1200, true, 2),
  ('60000000-0000-0000-0000-000000000047', '50000000-0000-0000-0000-000000000018', 'Garlic lemon', 0, true, 1),
  ('60000000-0000-0000-0000-000000000048', '50000000-0000-0000-0000-000000000018', 'Herb butter', 500, true, 2),
  ('60000000-0000-0000-0000-000000000049', '50000000-0000-0000-0000-000000000019', 'Crispy bacon', 1500, true, 1),
  ('60000000-0000-0000-0000-000000000050', '50000000-0000-0000-0000-000000000019', 'Jalapeños', 700, true, 2),
  ('60000000-0000-0000-0000-000000000051', '50000000-0000-0000-0000-000000000019', 'Truffle oil', 1200, true, 3),
  ('60000000-0000-0000-0000-000000000052', '50000000-0000-0000-0000-000000000020', 'Tomato gravy', 0, true, 1),
  ('60000000-0000-0000-0000-000000000053', '50000000-0000-0000-0000-000000000020', 'Chakalaka gravy', 500, true, 2),
  ('60000000-0000-0000-0000-000000000054', '50000000-0000-0000-0000-000000000021', 'Mild', 0, true, 1),
  ('60000000-0000-0000-0000-000000000055', '50000000-0000-0000-0000-000000000021', 'Medium', 0, true, 2),
  ('60000000-0000-0000-0000-000000000056', '50000000-0000-0000-0000-000000000021', 'Hot', 0, true, 3),
  ('60000000-0000-0000-0000-000000000057', '50000000-0000-0000-0000-000000000022', 'Seasoned butter', 500, true, 1),
  ('60000000-0000-0000-0000-000000000058', '50000000-0000-0000-0000-000000000022', 'Peri salt', 300, true, 2),
  ('60000000-0000-0000-0000-000000000059', '50000000-0000-0000-0000-000000000023', 'Vanilla custard', 800, true, 1),
  ('60000000-0000-0000-0000-000000000060', '50000000-0000-0000-0000-000000000023', 'Cream', 800, true, 2),
  ('60000000-0000-0000-0000-000000000061', '50000000-0000-0000-0000-000000000024', 'Vanilla ice cream', 900, true, 1),
  ('60000000-0000-0000-0000-000000000062', '50000000-0000-0000-0000-000000000024', 'Berry compote', 700, true, 2),
  ('60000000-0000-0000-0000-000000000063', '50000000-0000-0000-0000-000000000025', 'Lightly sweet', 0, true, 1),
  ('60000000-0000-0000-0000-000000000064', '50000000-0000-0000-0000-000000000025', 'Classic', 0, true, 2),
  ('60000000-0000-0000-0000-000000000065', '50000000-0000-0000-0000-000000000025', 'Extra sweet', 0, true, 3),
  ('60000000-0000-0000-0000-000000000066', '50000000-0000-0000-0000-000000000002', 'Extra smoked cheddar (double)', 1000, true, 4)
on conflict (id) do nothing;

-- Extra cheddar is available only with the classic or double beef burger.
insert into public.option_dependencies (option_id, depends_on_option_id) values
  ('60000000-0000-0000-0000-000000000004', '60000000-0000-0000-0000-000000000001'),
  ('60000000-0000-0000-0000-000000000066', '60000000-0000-0000-0000-000000000002')
on conflict (option_id, depends_on_option_id) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('menu-images', 'menu-images', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "public read menu images" on storage.objects;
create policy "public read menu images" on storage.objects for select using (bucket_id = 'menu-images');
drop policy if exists "admins manage menu images" on storage.objects;
create policy "admins manage menu images" on storage.objects for all
using (bucket_id = 'menu-images' and public.is_admin())
with check (bucket_id = 'menu-images' and public.is_admin());
