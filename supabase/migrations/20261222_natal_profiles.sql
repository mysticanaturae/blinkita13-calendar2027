-- BLINKITA 13 Premium · private natal profiles
-- Apply this migration to the existing BLINKITA Supabase project.
-- Access requires a server-managed PREMIUM membership with an unexpired period.
create table if not exists public.natal_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  profile_name text not null check (char_length(trim(profile_name)) between 1 and 70),
  birth_date date not null,
  birth_local_time time without time zone not null,
  birth_place text not null check (char_length(trim(birth_place)) between 1 and 200),
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  time_zone text not null check (char_length(trim(time_zone)) between 1 and 100),
  natal_model_version text,
  boundary_data_version text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists natal_profiles_user_created_idx
  on public.natal_profiles (user_id, created_at desc);

alter table public.natal_profiles enable row level security;

revoke all on public.natal_profiles from anon;
revoke all on public.natal_profiles from authenticated;
grant select, insert, update, delete on public.natal_profiles to authenticated;

drop policy if exists "Premium members can read own natal profiles" on public.natal_profiles;
create policy "Premium members can read own natal profiles"
on public.natal_profiles for select to authenticated
using (
  auth.uid() = user_id
  and exists (
    select 1
    from public.younique_memberships m
    where m.user_id = auth.uid()
      and m.plan = 'PREMIUM'
      and m.status = 'active'
      and m.current_period_end is not null
      and m.current_period_end > now()
  )
);

drop policy if exists "Premium members can create own natal profiles" on public.natal_profiles;
create policy "Premium members can create own natal profiles"
on public.natal_profiles for insert to authenticated
with check (
  auth.uid() = user_id
  and exists (
    select 1
    from public.younique_memberships m
    where m.user_id = auth.uid()
      and m.plan = 'PREMIUM'
      and m.status = 'active'
      and m.current_period_end is not null
      and m.current_period_end > now()
  )
);

drop policy if exists "Premium members can update own natal profiles" on public.natal_profiles;
create policy "Premium members can update own natal profiles"
on public.natal_profiles for update to authenticated
using (
  auth.uid() = user_id
  and exists (
    select 1
    from public.younique_memberships m
    where m.user_id = auth.uid()
      and m.plan = 'PREMIUM'
      and m.status = 'active'
      and m.current_period_end is not null
      and m.current_period_end > now()
  )
)
with check (
  auth.uid() = user_id
  and exists (
    select 1
    from public.younique_memberships m
    where m.user_id = auth.uid()
      and m.plan = 'PREMIUM'
      and m.status = 'active'
      and m.current_period_end is not null
      and m.current_period_end > now()
  )
);

drop policy if exists "Premium members can delete own natal profiles" on public.natal_profiles;
create policy "Premium members can delete own natal profiles"
on public.natal_profiles for delete to authenticated
using (
  auth.uid() = user_id
  and exists (
    select 1
    from public.younique_memberships m
    where m.user_id = auth.uid()
      and m.plan = 'PREMIUM'
      and m.status = 'active'
      and m.current_period_end is not null
      and m.current_period_end > now()
  )
);
