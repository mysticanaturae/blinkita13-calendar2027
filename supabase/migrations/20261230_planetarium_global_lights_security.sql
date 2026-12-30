-- Harden the global-light timestamp trigger against search_path changes.
alter function public.set_planetarium_public_profiles_updated_at()
  set search_path = public, pg_temp;
