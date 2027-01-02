-- BLINKITA MULTIVERSE
-- Migration 3: transactional permission grant/revoke lifecycle
begin;

create or replace function public.grant_profile_permission(
  p_owner_user_id uuid,
  p_profile_id uuid,
  p_target_user_id uuid,
  p_app_key text,
  p_permission_level text,
  p_expires_at timestamptz default null
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  v_archived_at timestamptz;
  v_grant public.profile_permissions%rowtype;
begin
  select archived_at into v_archived_at
  from public.natal_profiles
  where id = p_profile_id and user_id = p_owner_user_id
  for update;

  if not found then
    raise exception 'PROFILE_NOT_OWNED' using errcode = 'P0001';
  end if;
  if v_archived_at is not null then
    raise exception 'PROFILE_ARCHIVED' using errcode = 'P0001';
  end if;
  if p_target_user_id is null or p_target_user_id = p_owner_user_id then
    raise exception 'INVALID_PERMISSION_RECIPIENT' using errcode = 'P0001';
  end if;
  if p_app_key not in ('*','my-star-origin','earth-stars','horoscope','planetarium','my-consciousness','my-blinkita','calendar-2027') then
    raise exception 'INVALID_APP_KEY' using errcode = 'P0001';
  end if;
  if p_permission_level not in ('view','use','edit') then
    raise exception 'INVALID_PERMISSION_LEVEL' using errcode = 'P0001';
  end if;
  if p_expires_at is not null and p_expires_at <= now() then
    raise exception 'INVALID_PERMISSION_EXPIRY' using errcode = 'P0001';
  end if;

  with replaced as (
    update public.profile_permissions
    set revoked_at = now()
    where profile_id = p_profile_id
      and granted_to_user_id = p_target_user_id
      and app_key = p_app_key
      and revoked_at is null
      and (expires_at is null or expires_at > now())
    returning id, permission_level, expires_at
  )
  insert into public.profile_permission_audit (
    profile_id, actor_user_id, target_user_id, app_key, action, previous_values, new_values
  )
  select p_profile_id, p_owner_user_id, p_target_user_id, p_app_key,
    'permission_replaced',
    jsonb_build_object('permission_id', id, 'permission_level', permission_level, 'expires_at', expires_at),
    jsonb_build_object('revoked_at', now())
  from replaced;

  insert into public.profile_permissions (
    profile_id, granted_to_user_id, granted_by_user_id,
    app_key, permission_level, expires_at
  ) values (
    p_profile_id, p_target_user_id, p_owner_user_id,
    p_app_key, p_permission_level, p_expires_at
  ) returning * into v_grant;

  insert into public.profile_permission_audit (
    profile_id, actor_user_id, target_user_id, app_key, action, new_values
  ) values (
    p_profile_id, p_owner_user_id, p_target_user_id, p_app_key,
    'permission_granted',
    jsonb_build_object('permission_id', v_grant.id, 'permission_level', v_grant.permission_level, 'expires_at', v_grant.expires_at)
  );

  return to_jsonb(v_grant);
end;
$function$;

create or replace function public.revoke_profile_permission(
  p_owner_user_id uuid,
  p_profile_id uuid,
  p_permission_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  v_grant public.profile_permissions%rowtype;
  v_revoked_at timestamptz;
begin
  if not exists (
    select 1 from public.natal_profiles
    where id = p_profile_id and user_id = p_owner_user_id
  ) then
    raise exception 'PROFILE_NOT_OWNED' using errcode = 'P0001';
  end if;

  select * into v_grant
  from public.profile_permissions
  where id = p_permission_id and profile_id = p_profile_id
  for update;

  if not found then
    raise exception 'PERMISSION_NOT_FOUND' using errcode = 'P0001';
  end if;
  if v_grant.revoked_at is not null then
    return jsonb_build_object('revoked', true, 'already_revoked', true, 'permission_id', p_permission_id);
  end if;

  v_revoked_at := now();
  update public.profile_permissions
  set revoked_at = v_revoked_at
  where id = p_permission_id;

  insert into public.profile_permission_audit (
    profile_id, actor_user_id, target_user_id, app_key, action, previous_values, new_values
  ) values (
    p_profile_id, p_owner_user_id, v_grant.granted_to_user_id, v_grant.app_key,
    'permission_revoked',
    jsonb_build_object('permission_id', v_grant.id, 'permission_level', v_grant.permission_level, 'expires_at', v_grant.expires_at),
    jsonb_build_object('revoked_at', v_revoked_at)
  );

  return jsonb_build_object('revoked', true, 'permission_id', p_permission_id);
end;
$function$;

revoke all on function public.grant_profile_permission(uuid,uuid,uuid,text,text,timestamptz) from public, anon, authenticated;
revoke all on function public.revoke_profile_permission(uuid,uuid,uuid) from public, anon, authenticated;
grant execute on function public.grant_profile_permission(uuid,uuid,uuid,text,text,timestamptz) to service_role;
grant execute on function public.revoke_profile_permission(uuid,uuid,uuid) to service_role;

commit;
