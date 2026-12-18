-- RLS policies do not grant table privileges. Keep grants narrow for anon,
-- grant DML to authenticated roles (RLS still limits rows/actions), and let the
-- server-only service role perform trusted seeding and Edge Function work.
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