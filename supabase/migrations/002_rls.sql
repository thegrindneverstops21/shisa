alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.categories enable row level security;
alter table public.menu_items enable row level security;
alter table public.customization_groups enable row level security;
alter table public.customization_options enable row level security;
alter table public.option_dependencies enable row level security;
alter table public.favorites enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_item_options enable row level security;
alter table public.order_status_history enable row level security;
alter table public.payments enable row level security;
alter table public.promotions enable row level security;
alter table public.promotion_redemptions enable row level security;
alter table public.restaurant_settings enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$ select exists (
  select 1 from public.user_roles
  where user_id = auth.uid() and role = 'admin'
) $$;

create policy "profiles read own" on public.profiles for select using (auth.uid() = id or public.is_admin());
create policy "profiles insert own" on public.profiles for insert with check (auth.uid() = id);
create policy "profiles update own" on public.profiles for update using (auth.uid() = id or public.is_admin());

create policy "roles read own" on public.user_roles for select using (auth.uid() = user_id or public.is_admin());

create policy "guest menu categories" on public.categories for select using (true);
create policy "guest menu items" on public.menu_items for select using (true);
create policy "guest customisation groups" on public.customization_groups for select using (true);
create policy "guest customisation options" on public.customization_options for select using (true);
create policy "guest dependencies" on public.option_dependencies for select using (true);
create policy "guest settings" on public.restaurant_settings for select using (true);

create policy "admin categories" on public.categories for all using (public.is_admin()) with check (public.is_admin());
create policy "admin menu" on public.menu_items for all using (public.is_admin()) with check (public.is_admin());
create policy "admin groups" on public.customization_groups for all using (public.is_admin()) with check (public.is_admin());
create policy "admin options" on public.customization_options for all using (public.is_admin()) with check (public.is_admin());
create policy "admin dependencies" on public.option_dependencies for all using (public.is_admin()) with check (public.is_admin());
create policy "admin settings" on public.restaurant_settings for all using (public.is_admin()) with check (public.is_admin());

create policy "favorites own" on public.favorites for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "orders own or admin" on public.orders for select using (auth.uid() = customer_id or public.is_admin());
create policy "orders own insert" on public.orders for insert with check (auth.uid() = customer_id);
create policy "admin orders update" on public.orders for update using (public.is_admin()) with check (public.is_admin());
create policy "order items own or admin" on public.order_items for select using (
  exists (select 1 from public.orders o where o.id = order_id and (o.customer_id = auth.uid() or public.is_admin()))
);
create policy "order options own or admin" on public.order_item_options for select using (
  exists (
    select 1 from public.order_items oi
    join public.orders o on o.id = oi.order_id
    where oi.id = order_item_id and (o.customer_id = auth.uid() or public.is_admin())
  )
);
create policy "status own or admin" on public.order_status_history for select using (
  exists (select 1 from public.orders o where o.id = order_id and (o.customer_id = auth.uid() or public.is_admin()))
);
create policy "payments own or admin" on public.payments for select using (
  exists (select 1 from public.orders o where o.id = order_id and (o.customer_id = auth.uid() or public.is_admin()))
);

create policy "promotions admin" on public.promotions for all using (public.is_admin()) with check (public.is_admin());
create policy "promotion redemptions own" on public.promotion_redemptions for select using (auth.uid() = customer_id or public.is_admin());

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  insert into public.user_roles (user_id, role) values (new.id, 'customer') on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Data API privileges are separate from RLS policies.
grant usage on schema public to anon, authenticated, service_role;

grant select on public.categories,
  public.menu_items,
  public.customization_groups,
  public.customization_options,
  public.option_dependencies,
  public.restaurant_settings
to anon;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant execute on function public.is_admin() to anon, authenticated, service_role;

alter default privileges for role postgres in schema public
grant all privileges on tables to service_role;

alter default privileges for role postgres in schema public
grant all privileges on sequences to service_role;
