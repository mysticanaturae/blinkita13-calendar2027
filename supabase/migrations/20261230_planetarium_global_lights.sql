-- BLINKITA 13 · Global light network
-- Public profile data is opt-in. Exact coordinates, email addresses and auth IDs are never exposed.
-- Daily reading lights support both signed-in members and anonymous visitors.
create table if not exists public.planetarium_public_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  public_id uuid not null default gen_random_uuid() unique,
  is_public boolean not null default false,
  display_name text,
  location_label text,
  tzolkin_energy text,
  bio text,
  website_url text,
  social_links jsonb not null default '{}'::jsonb,
  show_activity_stats boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint planetarium_public_profiles_name_length check (display_name is null or char_length(display_name) <= 60),
  constraint planetarium_public_profiles_location_length check (location_label is null or char_length(location_label) <= 100),
  constraint planetarium_public_profiles_tzolkin_length check (tzolkin_energy is null or char_length(tzolkin_energy) <= 100),
  constraint planetarium_public_profiles_bio_length check (bio is null or char_length(bio) <= 500),
  constraint planetarium_public_profiles_website_length check (website_url is null or char_length(website_url) <= 300)
);
create index if not exists planetarium_public_profiles_location_idx
  on public.planetarium_public_profiles (location_label) where is_public = true;

create table if not exists public.planetarium_daily_lights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  visitor_key_hash text not null,
  reading_date date not null,
  location_label text,
  created_at timestamptz not null default now(),
  constraint planetarium_daily_lights_visitor_hash_length check (char_length(visitor_key_hash) = 64),
  unique (reading_date, visitor_key_hash)
);
create index if not exists planetarium_daily_lights_date_location_idx
  on public.planetarium_daily_lights (reading_date, location_label);

alter table public.planetarium_public_profiles enable row level security;
alter table public.planetarium_daily_lights enable row level security;

drop policy if exists "Users can read own public profile settings" on public.planetarium_public_profiles;
create policy "Users can read own public profile settings"
  on public.planetarium_public_profiles for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users can create own public profile settings" on public.planetarium_public_profiles;
create policy "Users can create own public profile settings"
  on public.planetarium_public_profiles for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can update own public profile settings" on public.planetarium_public_profiles;
create policy "Users can update own public profile settings"
  on public.planetarium_public_profiles for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can read own daily light records" on public.planetarium_daily_lights;
create policy "Users can read own daily light records"
  on public.planetarium_daily_lights for select to authenticated using (auth.uid() = user_id);

-- Public aggregation and writes run server-side with the service role.
-- Anonymous visitors cannot read or write the table directly.
create or replace function public.set_planetarium_public_profiles_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
drop trigger if exists set_planetarium_public_profiles_updated_at on public.planetarium_public_profiles;
create trigger set_planetarium_public_profiles_updated_at
  before update on public.planetarium_public_profiles
  for each row execute function public.set_planetarium_public_profiles_updated_at();

grant select, insert, update on public.planetarium_public_profiles to authenticated;
grant select on public.planetarium_daily_lights to authenticated;
