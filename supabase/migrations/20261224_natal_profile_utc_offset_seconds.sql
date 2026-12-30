-- Preserve exact historical IANA offsets, including pre-standard-time offsets with seconds.
-- The legacy minute column remains for compatibility with existing saved profiles.
alter table public.natal_profiles
  add column if not exists birth_utc_offset_seconds integer;

alter table public.natal_profiles
  drop constraint if exists natal_profiles_birth_utc_offset_seconds_check;

alter table public.natal_profiles
  add constraint natal_profiles_birth_utc_offset_seconds_check
  check (
    birth_utc_offset_seconds is null
    or birth_utc_offset_seconds between -50400 and 50400
  );

comment on column public.natal_profiles.birth_utc_offset_seconds is
  'Exact selected historical UTC offset in seconds for the saved local birth time.';
