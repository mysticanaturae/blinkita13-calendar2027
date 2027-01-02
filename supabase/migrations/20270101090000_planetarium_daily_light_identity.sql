-- BLINKITA 13 · One daily light per signed-in account and local date.
-- Preserve guest visits and claim the browser's guest row when its owner signs in.
begin;

with ranked as (
  select id,
         row_number() over (
           partition by user_id, reading_date
           order by created_at desc, id desc
         ) as position
  from public.planetarium_daily_lights
  where user_id is not null
)
delete from public.planetarium_daily_lights d
using ranked r
where d.id = r.id and r.position > 1;

create unique index if not exists planetarium_daily_lights_date_user_unique
  on public.planetarium_daily_lights (reading_date, user_id)
  where user_id is not null;

-- Keep the foreign-key cleanup and user lookup efficient independently of the date key.
create index if not exists planetarium_daily_lights_user_id_idx
  on public.planetarium_daily_lights (user_id)
  where user_id is not null;

create or replace function public.record_planetarium_daily_light(
  p_user_id uuid,
  p_visitor_key_hash text,
  p_user_key_hash text,
  p_reading_date date,
  p_location_label text,
  p_map_lat numeric,
  p_map_lon numeric
) returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_light public.planetarium_daily_lights%rowtype;
begin
  if p_reading_date is null then raise exception 'INVALID_READING_DATE'; end if;

  if p_user_id is not null then
    if p_user_key_hash is null or char_length(p_user_key_hash) <> 64 then
      raise exception 'INVALID_USER_KEY_HASH';
    end if;

    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user_id::text || ':' || p_reading_date::text, 0));

    select * into v_light
    from public.planetarium_daily_lights
    where user_id = p_user_id and reading_date = p_reading_date
    order by created_at desc, id desc
    limit 1 for update;

    if found then
      update public.planetarium_daily_lights
      set location_label = p_location_label, map_lat = p_map_lat, map_lon = p_map_lon
      where id = v_light.id;
      delete from public.planetarium_daily_lights
      where user_id = p_user_id and reading_date = p_reading_date and id <> v_light.id;
      if p_visitor_key_hash is not null then
        delete from public.planetarium_daily_lights
        where reading_date = p_reading_date and visitor_key_hash = p_visitor_key_hash and user_id is null;
      end if;
      return pg_catalog.jsonb_build_object('ok', true, 'reading_date', p_reading_date);
    end if;

    if p_visitor_key_hash is not null then
      select * into v_light
      from public.planetarium_daily_lights
      where reading_date = p_reading_date and visitor_key_hash = p_visitor_key_hash and user_id is null
      limit 1 for update;
      if found then
        update public.planetarium_daily_lights
        set user_id = p_user_id, visitor_key_hash = p_user_key_hash,
            location_label = p_location_label, map_lat = p_map_lat, map_lon = p_map_lon
        where id = v_light.id;
        return pg_catalog.jsonb_build_object('ok', true, 'reading_date', p_reading_date);
      end if;
    end if;

    insert into public.planetarium_daily_lights(
      user_id, visitor_key_hash, reading_date, location_label, map_lat, map_lon
    ) values (p_user_id, p_user_key_hash, p_reading_date, p_location_label, p_map_lat, p_map_lon);
  else
    if p_visitor_key_hash is null or char_length(p_visitor_key_hash) <> 64 then
      raise exception 'INVALID_VISITOR_KEY_HASH';
    end if;
    insert into public.planetarium_daily_lights(
      user_id, visitor_key_hash, reading_date, location_label, map_lat, map_lon
    ) values (null, p_visitor_key_hash, p_reading_date, p_location_label, p_map_lat, p_map_lon)
    on conflict (reading_date, visitor_key_hash)
    do update set location_label = excluded.location_label,
                  map_lat = excluded.map_lat,
                  map_lon = excluded.map_lon;
  end if;

  return pg_catalog.jsonb_build_object('ok', true, 'reading_date', p_reading_date);
end;
$$;

revoke all on function public.record_planetarium_daily_light(uuid,text,text,date,text,numeric,numeric)
  from public, anon, authenticated;
revoke all on table public.planetarium_daily_lights from public, anon, authenticated;
grant select, insert, update, delete on public.planetarium_daily_lights to service_role;
grant execute on function public.record_planetarium_daily_light(uuid,text,text,date,text,numeric,numeric)
  to service_role;

commit;
