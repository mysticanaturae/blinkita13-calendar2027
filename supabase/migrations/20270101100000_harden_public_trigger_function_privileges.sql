-- BLINKITA MULTIVERSE · Restrict trigger-only RPC and pin its sibling trigger function.
begin;

-- This function is intended to run only from the existing auth.users trigger.
-- PostgreSQL checks EXECUTE permission when CREATE TRIGGER is issued; revoking
-- browser-role access does not disable the already-created trigger.
revoke all on function public.younique_handle_new_user()
  from public, anon, authenticated;
grant execute on function public.younique_handle_new_user()
  to service_role;

-- The payment event table is server-managed; browser roles need no direct privileges.
revoke all on table public.planetarium_payment_events from public, anon, authenticated;
grant select, insert, update, delete on table public.planetarium_payment_events to service_role;

-- The function only uses NEW and pg_catalog.now(); an empty path is sufficient.
alter function public.set_planetarium_memberships_updated_at()
  set search_path = '';

commit;
