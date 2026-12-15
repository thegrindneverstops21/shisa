create extension if not exists "pgcrypto";

create type public.order_status as enum (
  'placed','accepted','preparing','ready','out_for_delivery','completed','cancelled','rejected'
);
create type public.payment_status as enum ('pending','paid','failed','refunded');
create type public.fulfilment_type as enum ('delivery','collection','dine_in');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  surname text not null default '',
  contact_number text,
  delivery_address text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin','customer')),
  created_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories(id),
  name text not null,
  description text not null default '',
  ingredients text[] not null default '{}',
  price_cents integer not null check (price_cents >= 0),
  image_path text,
  is_available boolean not null default true,
  is_featured boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.customization_groups (
  id uuid primary key default gen_random_uuid(),
  menu_item_id uuid not null references public.menu_items(id) on delete cascade,
  name text not null,
  kind text not null default 'choice',
  is_required boolean not null default false,
  min_selections integer not null default 0,
  max_selections integer not null default 1,
  sort_order integer not null default 0
);

create table public.customization_options (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.customization_groups(id) on delete cascade,
  name text not null,
  price_cents integer not null default 0,
  is_available boolean not null default true,
  sort_order integer not null default 0
);

create table public.option_dependencies (
  id uuid primary key default gen_random_uuid(),
  option_id uuid not null references public.customization_options(id) on delete cascade,
  depends_on_option_id uuid not null references public.customization_options(id) on delete cascade,
  unique(option_id, depends_on_option_id)
);

create table public.favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  menu_item_id uuid not null references public.menu_items(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, menu_item_id)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_id uuid not null references auth.users(id),
  fulfilment fulfilment_type not null,
  status order_status not null default 'placed',
  payment_status payment_status not null default 'pending',
  subtotal_cents integer not null check (subtotal_cents >= 0),
  delivery_cents integer not null default 0,
  discount_cents integer not null default 0,
  total_cents integer not null check (total_cents >= 0),
  delivery_address text,
  table_number text,
  special_instructions text,
  idempotency_key text not null unique,
  placed_at timestamptz not null default now(),
  accepted_at timestamptz,
  preparing_at timestamptz,
  ready_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  cancellation_reason text
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  menu_item_id uuid references public.menu_items(id),
  item_name_snapshot text not null,
  unit_price_cents integer not null,
  quantity integer not null check (quantity > 0),
  instructions_snapshot text not null default ''
);

create table public.order_item_options (
  id uuid primary key default gen_random_uuid(),
  order_item_id uuid not null references public.order_items(id) on delete cascade,
  option_id uuid references public.customization_options(id),
  option_name_snapshot text not null,
  price_cents_snapshot integer not null
);

create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  from_status order_status,
  to_status order_status not null,
  reason text,
  changed_at timestamptz not null default now(),
  changed_by uuid references auth.users(id)
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  provider text not null default 'test',
  provider_token text,
  status payment_status not null default 'pending',
  amount_cents integer not null,
  created_at timestamptz not null default now()
);

create table public.promotions (
  id uuid primary key default gen_random_uuid(),
  code text unique,
  name text not null,
  description text,
  kind text not null check (kind in ('percent','fixed')),
  amount_cents integer not null default 0,
  percent integer,
  minimum_order_cents integer not null default 0,
  usage_limit integer,
  uses integer not null default 0,
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.promotion_redemptions (
  id uuid primary key default gen_random_uuid(),
  promotion_id uuid not null references public.promotions(id),
  order_id uuid not null references public.orders(id),
  customer_id uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table public.restaurant_settings (
  id integer primary key default 1,
  name text not null default 'SHISA',
  contact_number text,
  address text,
  opening_hours jsonb not null default '{}',
  accepting_orders boolean not null default true,
  delivery_enabled boolean not null default true,
  collection_enabled boolean not null default true,
  dine_in_enabled boolean not null default true,
  delivery_fee_cents integer not null default 3500
);

create index menu_items_category_idx on public.menu_items(category_id);
create index menu_items_available_idx on public.menu_items(is_available);
create index orders_customer_idx on public.orders(customer_id);
create index orders_status_idx on public.orders(status);
