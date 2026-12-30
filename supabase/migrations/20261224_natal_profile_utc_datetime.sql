-- Preserve the exact UTC instant used for every saved natal calculation.
-- Existing profiles remain nullable and are backfilled when the user next saves them.
alter table public.natal_profiles
  add column if not exists birth_utc_datetime timestamptz;

comment on column public.natal_profiles.birth_utc_datetime is
  'Authoritative UTC instant resolved from the saved local birth date/time and selected historical offset.';
