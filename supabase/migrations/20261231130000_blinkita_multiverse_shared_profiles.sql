-- BLINKITA MULTIVERSE
-- Migration 1: Shared profile infrastructure
--
-- This migration adds profile classification, profile sharing permissions,
-- permission audit history, and per-app active profile selection.
--
-- IMPORTANT:
-- - Birth-profile access is mediated by authenticated server APIs.
-- - All access to the new tables is server-side through service_role.
-- - Every API endpoint using service_role MUST independently verify ownership,
--   active permissions, app scope, expiry, and revocation.
-- - Profiles should be archived, not hard-deleted.

begin;

-- 1. Extend existing personal profiles.
alter table public.natal_profiles
  add column if not exists profile_type text
    not null default 'other',
  add column if not exists archived_at timestamptz;

do $migration$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.natal_profiles'::regclass
      and conname = 'natal_profiles_profile_type_check'
  ) then
    alter table public.natal_profiles
      add constraint natal_profiles_profile_type_check
      check (
        profile_type in (
          'self',
          'family',
          'partner',
          'client',
          'other'
        )
      );
  end if;
end;
$migration$;

-- Close the legacy direct Data API path. Current clients use the authenticated profile
-- API, which enforces app scope and profile permissions.
drop policy if exists "Planetarium members and owner can create own natal profiles" on public.natal_profiles;
drop policy if exists "Planetarium members and owner can delete own natal profiles" on public.natal_profiles;
drop policy if exists "Planetarium members and owner can read own natal profiles" on public.natal_profiles;
drop policy if exists "Planetarium members and owner can update own natal profiles" on public.natal_profiles;
revoke all on table public.natal_profiles from public, anon, authenticated;
grant all on table public.natal_profiles to service_role;

-- 2. Profile permissions.
create table if not exists public.profile_permissions (
  id uuid primary key default gen_random_uuid(),

  profile_id uuid not null
    references public.natal_profiles(id)
    on delete restrict,

  granted_to_user_id uuid not null
    references auth.users(id)
    on delete cascade,

  granted_by_user_id uuid
    references auth.users(id)
    on delete set null,

  app_key text not null default '*',

  permission_level text not null
    check (permission_level in ('view', 'use', 'edit')),

  expires_at timestamptz,
  revoked_at timestamptz,

  created_at timestamptz not null default now(),

  check (app_key = '*' or length(trim(app_key)) > 0)
);

create index if not exists profile_permissions_recipient_idx
  on public.profile_permissions(granted_to_user_id);

create index if not exists profile_permissions_profile_idx
  on public.profile_permissions(profile_id);

create index if not exists profile_permissions_active_lookup_idx
  on public.profile_permissions(
    profile_id,
    granted_to_user_id,
    app_key,
    expires_at
  )
  where revoked_at is null;

-- 3. Permission audit history.
create table if not exists public.profile_permission_audit (
  id uuid primary key default gen_random_uuid(),

  profile_id uuid not null
    references public.natal_profiles(id)
    on delete restrict,

  actor_user_id uuid
    references auth.users(id)
    on delete set null,

  target_user_id uuid
    references auth.users(id)
    on delete set null,

  app_key text,
  action text not null,

  previous_values jsonb,
  new_values jsonb,

  created_at timestamptz not null default now()
);

create index if not exists profile_permission_audit_profile_idx
  on public.profile_permission_audit(profile_id, created_at desc);

-- 4. Active profile selection per application.
create table if not exists public.user_active_profiles (
  id uuid primary key default gen_random_uuid(),

  user_id uuid not null
    references auth.users(id)
    on delete cascade,

  app_key text not null,

  profile_id uuid not null
    references public.natal_profiles(id)
    on delete restrict,

  selected_at timestamptz not null default now(),

  unique (user_id, app_key),

  check (length(trim(app_key)) > 0)
);

create index if not exists user_active_profiles_profile_idx
  on public.user_active_profiles(profile_id);

-- 5. Enable RLS on all new tables.
alter table public.profile_permissions enable row level security;
alter table public.profile_permission_audit enable row level security;
alter table public.user_active_profiles enable row level security;

-- 6. Keep direct client access closed.
revoke all on public.profile_permissions from anon, authenticated;
revoke all on public.profile_permission_audit from anon, authenticated;
revoke all on public.user_active_profiles from anon, authenticated;

grant all on public.profile_permissions to service_role;
grant all on public.profile_permission_audit to service_role;
grant all on public.user_active_profiles to service_role;

commit;
