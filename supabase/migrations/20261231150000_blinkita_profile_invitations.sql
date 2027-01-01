-- BLINKITA MULTIVERSE
-- Migration 2: Email invitations for profile access
begin;

create table if not exists public.profile_invitations (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.natal_profiles(id) on delete restrict,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  invited_email text not null,
  app_key text not null,
  permission_level text not null check (permission_level in ('view','use','edit')),
  token_hash text not null unique,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  accepted_by_user_id uuid references auth.users(id) on delete set null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check (length(trim(invited_email)) between 3 and 254),
  check (app_key = '*' or app_key in (
    'my-star-origin','earth-stars','horoscope','planetarium',
    'my-consciousness','my-blinkita','calendar-2027'
  ))
);

create index if not exists profile_invitations_owner_idx
  on public.profile_invitations(owner_user_id, profile_id, created_at desc);
create index if not exists profile_invitations_email_idx
  on public.profile_invitations(lower(invited_email), expires_at)
  where accepted_at is null and revoked_at is null;

alter table public.profile_invitations enable row level security;
revoke all on public.profile_invitations from anon, authenticated;
grant all on public.profile_invitations to service_role;

-- Acceptance is atomic: validate invitation + verified email, create grant,
-- write audit record, and mark invitation accepted in one transaction.
create or replace function public.accept_profile_invitation(
  p_token_hash text,
  p_accepting_user_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $function$
declare
  v_invitation public.profile_invitations%rowtype;
  v_user_email text;
  v_email_confirmed_at timestamptz;
  v_permission_id uuid;
begin
  select * into v_invitation
  from public.profile_invitations
  where token_hash = p_token_hash
  for update;

  if not found then
    raise exception 'INVITATION_NOT_FOUND' using errcode = 'P0001';
  end if;
  if v_invitation.revoked_at is not null then
    raise exception 'INVITATION_REVOKED' using errcode = 'P0001';
  end if;
  if v_invitation.accepted_at is not null then
    raise exception 'INVITATION_ALREADY_ACCEPTED' using errcode = 'P0001';
  end if;
  if v_invitation.expires_at <= now() then
    raise exception 'INVITATION_EXPIRED' using errcode = 'P0001';
  end if;

  select email, email_confirmed_at into v_user_email, v_email_confirmed_at
  from auth.users where id = p_accepting_user_id;

  if v_user_email is null or v_email_confirmed_at is null
     or lower(trim(v_user_email)) <> lower(trim(v_invitation.invited_email)) then
    raise exception 'INVITATION_EMAIL_MISMATCH' using errcode = 'P0001';
  end if;
  if p_accepting_user_id = v_invitation.owner_user_id then
    raise exception 'OWNER_CANNOT_ACCEPT_OWN_INVITATION' using errcode = 'P0001';
  end if;
  if not exists (
    select 1 from public.natal_profiles
    where id = v_invitation.profile_id and user_id = v_invitation.owner_user_id
  ) then
    raise exception 'INVITATION_PROFILE_OWNER_MISMATCH' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.natal_profiles
    where id = v_invitation.profile_id and archived_at is not null
  ) then
    raise exception 'PROFILE_ARCHIVED' using errcode = 'P0001';
  end if;

  with replaced_grants as (
    update public.profile_permissions
    set revoked_at = now()
    where profile_id = v_invitation.profile_id
      and granted_to_user_id = p_accepting_user_id
      and app_key = v_invitation.app_key
      and revoked_at is null
      and (expires_at is null or expires_at > now())
    returning id, permission_level, expires_at
  )
  insert into public.profile_permission_audit (
    profile_id, actor_user_id, target_user_id, app_key, action, previous_values, new_values
  )
  select
    v_invitation.profile_id,
    v_invitation.owner_user_id,
    p_accepting_user_id,
    v_invitation.app_key,
    'permission_replaced_on_invitation_acceptance',
    jsonb_build_object(
      'permission_id', replaced_grants.id,
      'permission_level', replaced_grants.permission_level,
      'expires_at', replaced_grants.expires_at
    ),
    jsonb_build_object('revoked_at', now())
  from replaced_grants;

  insert into public.profile_permissions (
    profile_id, granted_to_user_id, granted_by_user_id,
    app_key, permission_level, expires_at
  ) values (
    v_invitation.profile_id, p_accepting_user_id, v_invitation.owner_user_id,
    v_invitation.app_key, v_invitation.permission_level, v_invitation.expires_at
  ) returning id into v_permission_id;

  insert into public.profile_permission_audit (
    profile_id, actor_user_id, target_user_id, app_key, action, new_values
  ) values (
    v_invitation.profile_id, v_invitation.owner_user_id, p_accepting_user_id,
    v_invitation.app_key, 'permission_granted_via_invitation',
    jsonb_build_object(
      'permission_id', v_permission_id,
      'permission_level', v_invitation.permission_level,
      'expires_at', v_invitation.expires_at,
      'invitation_id', v_invitation.id
    )
  );

  update public.profile_invitations
  set accepted_at = now(), accepted_by_user_id = p_accepting_user_id
  where id = v_invitation.id;

  return jsonb_build_object(
    'accepted', true,
    'profile_id', v_invitation.profile_id,
    'permission_id', v_permission_id,
    'permission_level', v_invitation.permission_level,
    'app_key', v_invitation.app_key
  );
end;
$function$;

revoke all on function public.accept_profile_invitation(text, uuid) from public, anon, authenticated;
grant execute on function public.accept_profile_invitation(text, uuid) to service_role;

commit;
