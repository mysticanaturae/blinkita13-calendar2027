create table if not exists public.blinkita_horoscope_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  natal_profile_id uuid null references public.natal_profiles(id) on delete set null,
  birth_date date null,
  sun_constellation text not null,
  moon_constellation text not null,
  ascendant_constellation text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint blinkita_horoscope_sun_check check (sun_constellation in ('Strelec','Kozorog','Vodnar','Ribi','Oven','Bik','Dvojčka','Rak','Lev','Devica','Tehtnica','Škorpijon','Kačenosec')),
  constraint blinkita_horoscope_moon_check check (moon_constellation in ('Strelec','Kozorog','Vodnar','Ribi','Oven','Bik','Dvojčka','Rak','Lev','Devica','Tehtnica','Škorpijon','Kačenosec')),
  constraint blinkita_horoscope_ascendant_check check (ascendant_constellation in ('Strelec','Kozorog','Vodnar','Ribi','Oven','Bik','Dvojčka','Rak','Lev','Devica','Tehtnica','Škorpijon','Kačenosec'))
);
create table if not exists public.blinkita_horoscope_journal (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  reading_date date not null,
  entry_text text not null default '',
  horoscope_snapshot jsonb not null default '{}'::jsonb,
  tzolkin_snapshot jsonb null,
  personal_energy jsonb null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint blinkita_horoscope_entry_length check (char_length(entry_text) <= 12000),
  constraint blinkita_horoscope_journal_user_day_unique unique (user_id, reading_date)
);
create index if not exists blinkita_horoscope_journal_user_date_idx on public.blinkita_horoscope_journal (user_id, reading_date desc);
alter table public.blinkita_horoscope_profiles enable row level security;
alter table public.blinkita_horoscope_journal enable row level security;
revoke all on public.blinkita_horoscope_profiles from anon, authenticated;
revoke all on public.blinkita_horoscope_journal from anon, authenticated;
grant all on public.blinkita_horoscope_profiles to service_role;
grant all on public.blinkita_horoscope_journal to service_role;
