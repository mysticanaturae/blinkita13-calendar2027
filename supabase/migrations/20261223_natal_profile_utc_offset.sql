-- BLINKITA 13 · preserve the exact occurrence of ambiguous local birth times.
-- Existing profiles remain valid; NULL means use the resolver's default candidate.
alter table public.natal_profiles
  add column if not exists birth_utc_offset_minutes integer;

alter table public.natal_profiles
  drop constraint if exists natal_profiles_birth_utc_offset_minutes_check;

alter table public.natal_profiles
  add constraint natal_profiles_birth_utc_offset_minutes_check
  check (
    birth_utc_offset_minutes is null
    or birth_utc_offset_minutes between -840 and 840
  );

comment on column public.natal_profiles.birth_utc_offset_minutes is
  'Selected historical UTC offset in minutes for the saved local birth time; distinguishes repeated DST clock times.';
