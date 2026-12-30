-- Store only rounded city-centre coordinates for the public map.
-- Coordinates are approximate (one decimal place, roughly 11 km) and never represent a home or exact device location.
alter table public.planetarium_public_profiles
  add column if not exists map_lat numeric(4,1),
  add column if not exists map_lon numeric(4,1);
alter table public.planetarium_daily_lights
  add column if not exists map_lat numeric(4,1),
  add column if not exists map_lon numeric(4,1);
alter table public.planetarium_public_profiles
  drop constraint if exists planetarium_public_profiles_map_lat_range,
  add constraint planetarium_public_profiles_map_lat_range check (map_lat is null or map_lat between -90 and 90),
  drop constraint if exists planetarium_public_profiles_map_lon_range,
  add constraint planetarium_public_profiles_map_lon_range check (map_lon is null or map_lon between -180 and 180);
alter table public.planetarium_daily_lights
  drop constraint if exists planetarium_daily_lights_map_lat_range,
  add constraint planetarium_daily_lights_map_lat_range check (map_lat is null or map_lat between -90 and 90),
  drop constraint if exists planetarium_daily_lights_map_lon_range,
  add constraint planetarium_daily_lights_map_lon_range check (map_lon is null or map_lon between -180 and 180);
