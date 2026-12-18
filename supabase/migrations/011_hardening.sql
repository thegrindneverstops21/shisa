alter table public.orders
  add column if not exists customer_name text not null default '',
  add column if not exists customer_phone text,
  add column if not exists dispatched_at timestamptz;

alter table public.menu_items
  add column if not exists is_archived boolean not null default false;

create table if not exists public.payment_methods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  brand text not null,
  last4 text not null check (last4 ~ '^[0-9]{4}$'),
  exp_month integer not null check (exp_month between 1 and 12),
  exp_year integer not null,
  provider_token text not null unique,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

create unique index if not exists payment_methods_one_default_idx
  on public.payment_methods(user_id) where is_default;

create table if not exists public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null,
  line text not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

create unique index if not exists addresses_one_default_idx
  on public.addresses(user_id) where is_default;

create table if not exists public.dining_tables (
  id uuid primary key default gen_random_uuid(),
  label text not null unique,
  qr_code text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.payment_methods enable row level security;
alter table public.addresses enable row level security;
alter table public.dining_tables enable row level security;

drop policy if exists "orders own insert" on public.orders;

drop policy if exists "guest menu items" on public.menu_items;
create policy "guest menu items" on public.menu_items
  for select using (is_archived = false);

drop policy if exists "payment methods read own" on public.payment_methods;
create policy "payment methods read own" on public.payment_methods
  for select using (auth.uid() = user_id or public.is_admin());

drop policy if exists "addresses own" on public.addresses;
create policy "addresses own" on public.addresses
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "active dining tables public read" on public.dining_tables;
create policy "active dining tables public read" on public.dining_tables
  for select using (is_active = true);

drop policy if exists "admin dining tables" on public.dining_tables;
create policy "admin dining tables" on public.dining_tables
  for all using (public.is_admin()) with check (public.is_admin());

revoke all on public.payment_methods from anon, authenticated;
grant select (id, user_id, brand, last4, exp_month, exp_year, is_default, created_at)
  on public.payment_methods to authenticated;
grant select, insert, update, delete on public.addresses to authenticated;
grant select on public.dining_tables to anon, authenticated;
grant insert, update, delete on public.dining_tables to authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name, surname, contact_number, delivery_address)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', ''),
    coalesce(new.raw_user_meta_data->>'surname', ''),
    nullif(trim(new.raw_user_meta_data->>'contact_number'), ''),
    nullif(trim(new.raw_user_meta_data->>'delivery_address'), '')
  )
  on conflict (id) do update set
    name = excluded.name,
    surname = excluded.surname,
    contact_number = excluded.contact_number,
    delivery_address = excluded.delivery_address,
    updated_at = now();

  insert into public.user_roles (user_id, role)
  values (new.id, 'customer')
  on conflict (user_id) do nothing;
  return new;
end;
$$;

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
  if new.status = old.status then return new; end if;

  v_valid := case old.status
    when 'placed' then new.status in ('accepted', 'rejected', 'cancelled')
    when 'accepted' then new.status in ('preparing', 'cancelled')
    when 'preparing' then new.status in ('ready', 'cancelled')
    when 'ready' then
      (new.status = 'completed' and new.fulfilment <> 'delivery') or
      (new.status = 'out_for_delivery' and new.fulfilment = 'delivery') or
      new.status = 'cancelled'
    when 'out_for_delivery' then new.status = 'completed'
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
  if new.status = 'out_for_delivery' then new.dispatched_at := now(); end if;
  if new.status = 'completed' then new.completed_at := now(); end if;
  if new.status = 'cancelled' then new.cancelled_at := now(); end if;

  insert into public.order_status_history (order_id, from_status, to_status, reason, changed_by)
  values (new.id, old.status, new.status, v_reason, auth.uid());
  return new;
end;
$$;

drop trigger if exists order_status_transition on public.orders;
create trigger order_status_transition
before update of status on public.orders
for each row execute function public.enforce_order_status_transition();
