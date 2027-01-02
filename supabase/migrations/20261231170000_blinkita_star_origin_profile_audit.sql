-- BLINKITA MULTIVERSE
-- Migration 4: MY STAR ORIGIN birth-data writes and immutable change audit.

begin;

create table if not exists public.profile_change_audit (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.natal_profiles(id) on delete restrict,
  actor_user_id uuid references auth.users(id) on delete set null,
  app_key text not null check (app_key = 'my-star-origin'),
  action text not null check (action in ('birth_profile_created','birth_profile_updated','profile_archived','profile_restored')),
  previous_values jsonb,
  new_values jsonb,
  created_at timestamptz not null default now()
);

create index if not exists profile_change_audit_profile_idx
  on public.profile_change_audit(profile_id, created_at desc);

alter table public.profile_change_audit enable row level security;
revoke all on public.profile_change_audit from anon, authenticated;
grant select, insert on public.profile_change_audit to service_role;

create or replace function public.prevent_profile_change_audit_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'PROFILE_CHANGE_AUDIT_IS_APPEND_ONLY';
end;
$$;

revoke all on function public.prevent_profile_change_audit_mutation() from public, anon, authenticated;
create trigger profile_change_audit_append_only
before update or delete on public.profile_change_audit
for each row execute function public.prevent_profile_change_audit_mutation();

create or replace function public.create_natal_profile_from_star_origin(
  p_actor_user_id uuid,
  p_payload jsonb
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_profile public.natal_profiles%rowtype;
begin
  if p_actor_user_id is null or p_payload is null or jsonb_typeof(p_payload) is distinct from 'object' then
    raise exception 'INVALID_PROFILE_CREATE';
  end if;

  if nullif(trim(p_payload->>'profile_name'), '') is null
     or char_length(trim(p_payload->>'profile_name')) > 70
     or coalesce(p_payload->>'profile_type', '') not in ('self','family','partner','client','other')
     or nullif(trim(p_payload->>'birth_place'), '') is null
     or char_length(trim(p_payload->>'birth_place')) > 200
     or nullif(p_payload->>'latitude', '') is null
     or nullif(p_payload->>'longitude', '') is null
     or nullif(trim(p_payload->>'time_zone'), '') is null
     or char_length(trim(p_payload->>'time_zone')) > 100 then
    raise exception 'INVALID_PROFILE_CREATE';
  end if;

  insert into public.natal_profiles(
    user_id, profile_name, profile_type, birth_date, birth_local_time, birth_place,
    latitude, longitude, time_zone, birth_utc_offset_minutes, birth_utc_offset_seconds,
    birth_utc_datetime, natal_model_version, boundary_data_version, time_scale_metadata
  ) values (
    p_actor_user_id, trim(p_payload->>'profile_name'), p_payload->>'profile_type',
    (p_payload->>'birth_date')::date, (p_payload->>'birth_local_time')::time,
    trim(p_payload->>'birth_place'), nullif(p_payload->>'latitude','')::double precision,
    nullif(p_payload->>'longitude','')::double precision, nullif(trim(p_payload->>'time_zone'),''),
    nullif(p_payload->>'birth_utc_offset_minutes','')::integer,
    nullif(p_payload->>'birth_utc_offset_seconds','')::integer,
    nullif(p_payload->>'birth_utc_datetime','')::timestamptz,
    nullif(p_payload->>'natal_model_version',''), nullif(p_payload->>'boundary_data_version',''),
    coalesce(p_payload->'time_scale_metadata','{}'::jsonb)
  ) returning * into v_profile;

  insert into public.profile_change_audit(
    profile_id, actor_user_id, app_key, action, previous_values, new_values
  ) values (
    v_profile.id, p_actor_user_id, 'my-star-origin', 'birth_profile_created', null,
    jsonb_build_object(
      'profile_name',v_profile.profile_name,'profile_type',v_profile.profile_type,
      'birth_date',v_profile.birth_date,'birth_local_time',v_profile.birth_local_time,
      'birth_place',v_profile.birth_place,'latitude',v_profile.latitude,
      'longitude',v_profile.longitude,'time_zone',v_profile.time_zone,
      'birth_utc_datetime',v_profile.birth_utc_datetime
    )
  );

  return to_jsonb(v_profile);
end;
$$;

create or replace function public.update_natal_profile_from_star_origin(
  p_actor_user_id uuid,
  p_profile_id uuid,
  p_payload jsonb
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_profile public.natal_profiles%rowtype;
  v_updated public.natal_profiles%rowtype;
  v_is_owner boolean;
begin
  if p_actor_user_id is null or p_profile_id is null or p_payload is null or jsonb_typeof(p_payload) is distinct from 'object' then
    raise exception 'INVALID_PROFILE_UPDATE';
  end if;

  select * into v_profile
  from public.natal_profiles
  where id = p_profile_id and archived_at is null
  for update;

  if not found then raise exception 'PROFILE_NOT_FOUND'; end if;

  v_is_owner := v_profile.user_id = p_actor_user_id;
  if not v_is_owner and not exists (
    select 1 from public.profile_permissions pp
    where pp.profile_id = p_profile_id
      and pp.granted_to_user_id = p_actor_user_id
      and pp.revoked_at is null
      and (pp.app_key = '*' or pp.app_key = 'my-star-origin')
      and pp.permission_level = 'edit'
      and (pp.expires_at is null or pp.expires_at > now())
  ) then
    raise exception 'PROFILE_EDIT_NOT_ALLOWED';
  end if;

  if not (p_payload ? 'profile_name' and p_payload ? 'birth_date'
      and p_payload ? 'birth_local_time' and p_payload ? 'birth_place') then
    raise exception 'INVALID_PROFILE_UPDATE';
  end if;

  if nullif(trim(p_payload->>'profile_name'), '') is null
     or char_length(trim(p_payload->>'profile_name')) > 70
     or nullif(trim(p_payload->>'birth_place'), '') is null
     or char_length(trim(p_payload->>'birth_place')) > 200
     or nullif(p_payload->>'latitude', '') is null
     or nullif(p_payload->>'longitude', '') is null
     or nullif(trim(p_payload->>'time_zone'), '') is null
     or char_length(trim(p_payload->>'time_zone')) > 100 then
    raise exception 'INVALID_PROFILE_UPDATE';
  end if;

  update public.natal_profiles set
    profile_name = trim(p_payload->>'profile_name'),
    birth_date = (p_payload->>'birth_date')::date,
    birth_local_time = (p_payload->>'birth_local_time')::time,
    birth_place = trim(p_payload->>'birth_place'),
    latitude = nullif(p_payload->>'latitude','')::double precision,
    longitude = nullif(p_payload->>'longitude','')::double precision,
    time_zone = nullif(trim(p_payload->>'time_zone'),''),
    birth_utc_offset_minutes = nullif(p_payload->>'birth_utc_offset_minutes','')::integer,
    birth_utc_offset_seconds = nullif(p_payload->>'birth_utc_offset_seconds','')::integer,
    birth_utc_datetime = nullif(p_payload->>'birth_utc_datetime','')::timestamptz,
    natal_model_version = nullif(p_payload->>'natal_model_version',''),
    boundary_data_version = nullif(p_payload->>'boundary_data_version',''),
    time_scale_metadata = case when p_payload ? 'time_scale_metadata' then p_payload->'time_scale_metadata' else time_scale_metadata end,
    updated_at = now()
  where id = p_profile_id
  returning * into v_updated;

  insert into public.profile_change_audit(
    profile_id, actor_user_id, app_key, action, previous_values, new_values
  ) values (
    p_profile_id, p_actor_user_id, 'my-star-origin', 'birth_profile_updated',
    jsonb_build_object(
      'profile_name',v_profile.profile_name,'birth_date',v_profile.birth_date,
      'birth_local_time',v_profile.birth_local_time,'birth_place',v_profile.birth_place,
      'latitude',v_profile.latitude,'longitude',v_profile.longitude,'time_zone',v_profile.time_zone,
      'birth_utc_offset_minutes',v_profile.birth_utc_offset_minutes,
      'birth_utc_offset_seconds',v_profile.birth_utc_offset_seconds,
      'birth_utc_datetime',v_profile.birth_utc_datetime,
      'natal_model_version',v_profile.natal_model_version,
      'boundary_data_version',v_profile.boundary_data_version,
      'time_scale_metadata',v_profile.time_scale_metadata
    ),
    jsonb_build_object(
      'profile_name',v_updated.profile_name,'birth_date',v_updated.birth_date,
      'birth_local_time',v_updated.birth_local_time,'birth_place',v_updated.birth_place,
      'latitude',v_updated.latitude,'longitude',v_updated.longitude,'time_zone',v_updated.time_zone,
      'birth_utc_offset_minutes',v_updated.birth_utc_offset_minutes,
      'birth_utc_offset_seconds',v_updated.birth_utc_offset_seconds,
      'birth_utc_datetime',v_updated.birth_utc_datetime,
      'natal_model_version',v_updated.natal_model_version,
      'boundary_data_version',v_updated.boundary_data_version,
      'time_scale_metadata',v_updated.time_scale_metadata
    )
  );

  return to_jsonb(v_updated);
end;
$$;

create or replace function public.restore_natal_profile_from_star_origin(
  p_actor_user_id uuid,
  p_profile_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_profile public.natal_profiles%rowtype;
begin
  if p_actor_user_id is null or p_profile_id is null then
    raise exception 'INVALID_PROFILE_RESTORE';
  end if;

  update public.natal_profiles
  set archived_at = null, updated_at = now()
  where id = p_profile_id
    and user_id = p_actor_user_id
    and archived_at is not null
  returning * into v_profile;

  if not found then raise exception 'PROFILE_NOT_OWNED_OR_NOT_ARCHIVED'; end if;

  insert into public.profile_change_audit(
    profile_id, actor_user_id, app_key, action, previous_values, new_values
  ) values (
    p_profile_id, p_actor_user_id, 'my-star-origin', 'profile_restored',
    jsonb_build_object('archived_at','archived'),
    jsonb_build_object('archived_at',null)
  );

  return to_jsonb(v_profile);
end;
$$;

create or replace function public.archive_natal_profile_from_star_origin(
  p_actor_user_id uuid,
  p_profile_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_profile public.natal_profiles%rowtype;
begin
  update public.natal_profiles
  set archived_at = now(), updated_at = now()
  where id = p_profile_id and user_id = p_actor_user_id and archived_at is null
  returning * into v_profile;

  if not found then raise exception 'PROFILE_NOT_OWNED_OR_ARCHIVED'; end if;

  insert into public.profile_change_audit(
    profile_id, actor_user_id, app_key, action, previous_values, new_values
  ) values (
    p_profile_id, p_actor_user_id, 'my-star-origin', 'profile_archived',
    jsonb_build_object('archived_at',null),
    jsonb_build_object('archived_at',v_profile.archived_at)
  );

  delete from public.user_active_profiles
  where profile_id = p_profile_id;

  return to_jsonb(v_profile);
end;
$$;

revoke all on function public.create_natal_profile_from_star_origin(uuid,jsonb) from public, anon, authenticated;
revoke all on function public.update_natal_profile_from_star_origin(uuid,uuid,jsonb) from public, anon, authenticated;
revoke all on function public.archive_natal_profile_from_star_origin(uuid,uuid) from public, anon, authenticated;
revoke all on function public.restore_natal_profile_from_star_origin(uuid,uuid) from public, anon, authenticated;
grant execute on function public.create_natal_profile_from_star_origin(uuid,jsonb) to service_role;
grant execute on function public.update_natal_profile_from_star_origin(uuid,uuid,jsonb) to service_role;
grant execute on function public.archive_natal_profile_from_star_origin(uuid,uuid) to service_role;
grant execute on function public.restore_natal_profile_from_star_origin(uuid,uuid) to service_role;

commit;
