-- Preserve the time-scale provenance captured when a natal profile is saved.
-- Existing rows remain valid; metadata is populated the next time a profile is saved.
alter table public.natal_profiles
  add column if not exists time_scale_metadata jsonb;

comment on column public.natal_profiles.time_scale_metadata is
  'Versioned snapshot of the original natal calculation time-scale diagnostics, UTC instant, model version and boundary-data version.';
