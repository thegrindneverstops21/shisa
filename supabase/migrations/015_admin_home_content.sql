alter table public.restaurant_settings
  add column if not exists logo_path text;

create table if not exists public.home_promotions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subtitle text not null default '',
  kind text not null default 'banner' check (kind in ('banner', 'special')),
  image_path text,
  category_slug text,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.home_promotions enable row level security;
drop policy if exists "active home promotions public read" on public.home_promotions;
create policy "active home promotions public read" on public.home_promotions
for select using (
  is_active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now())
);
drop policy if exists "admin home promotions" on public.home_promotions;
create policy "admin home promotions" on public.home_promotions
for all using (public.is_admin()) with check (public.is_admin());
grant select on public.home_promotions to anon, authenticated;
grant insert, update, delete on public.home_promotions to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('restaurant-assets', 'restaurant-assets', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "public read restaurant assets" on storage.objects;
create policy "public read restaurant assets" on storage.objects
for select using (bucket_id = 'restaurant-assets');
drop policy if exists "admins manage restaurant assets" on storage.objects;
create policy "admins manage restaurant assets" on storage.objects
for all using (bucket_id = 'restaurant-assets' and public.is_admin())
with check (bucket_id = 'restaurant-assets' and public.is_admin());
