-- BLINKITA 13 · independent Planetarium access for members and the verified owner.
-- Replaces the old natal_profiles policies that depended on YOUNIQUE PREMIUM.
-- Run once in the existing Supabase SQL Editor before deploying the matching application code.

drop policy if exists "Premium members can read own natal profiles" on public.natal_profiles;
drop policy if exists "Premium members can create own natal profiles" on public.natal_profiles;
drop policy if exists "Premium members can update own natal profiles" on public.natal_profiles;
drop policy if exists "Premium members can delete own natal profiles" on public.natal_profiles;

drop policy if exists "Planetarium members and owner can read own natal profiles" on public.natal_profiles;
create policy "Planetarium members and owner can read own natal profiles"
on public.natal_profiles for select to authenticated
using (
  auth.uid() = user_id
  and (
    (
      lower(coalesce(auth.jwt() ->> 'email', '')) = 'blanka.thomas11@gmail.com'
      and coalesce(auth.jwt() ->> 'email_verified', 'false') = 'true'
    )
    or exists (
      select 1 from public.planetarium_memberships m
      where m.user_id = auth.uid()
        and m.status = 'active'
        and m.current_period_end is not null
        and m.current_period_end > now()
    )
  )
);

drop policy if exists "Planetarium members and owner can create own natal profiles" on public.natal_profiles;
create policy "Planetarium members and owner can create own natal profiles"
on public.natal_profiles for insert to authenticated
with check (
  auth.uid() = user_id
  and (
    (
      lower(coalesce(auth.jwt() ->> 'email', '')) = 'blanka.thomas11@gmail.com'
      and coalesce(auth.jwt() ->> 'email_verified', 'false') = 'true'
    )
    or exists (
      select 1 from public.planetarium_memberships m
      where m.user_id = auth.uid()
        and m.status = 'active'
        and m.current_period_end is not null
        and m.current_period_end > now()
    )
  )
);

drop policy if exists "Planetarium members and owner can update own natal profiles" on public.natal_profiles;
create policy "Planetarium members and owner can update own natal profiles"
on public.natal_profiles for update to authenticated
using (
  auth.uid() = user_id
  and (
    (
      lower(coalesce(auth.jwt() ->> 'email', '')) = 'blanka.thomas11@gmail.com'
      and coalesce(auth.jwt() ->> 'email_verified', 'false') = 'true'
    )
    or exists (
      select 1 from public.planetarium_memberships m
      where m.user_id = auth.uid()
        and m.status = 'active'
        and m.current_period_end is not null
        and m.current_period_end > now()
    )
  )
)
with check (
  auth.uid() = user_id
  and (
    (
      lower(coalesce(auth.jwt() ->> 'email', '')) = 'blanka.thomas11@gmail.com'
      and coalesce(auth.jwt() ->> 'email_verified', 'false') = 'true'
    )
    or exists (
      select 1 from public.planetarium_memberships m
      where m.user_id = auth.uid()
        and m.status = 'active'
        and m.current_period_end is not null
        and m.current_period_end > now()
    )
  )
);

drop policy if exists "Planetarium members and owner can delete own natal profiles" on public.natal_profiles;
create policy "Planetarium members and owner can delete own natal profiles"
on public.natal_profiles for delete to authenticated
using (
  auth.uid() = user_id
  and (
    (
      lower(coalesce(auth.jwt() ->> 'email', '')) = 'blanka.thomas11@gmail.com'
      and coalesce(auth.jwt() ->> 'email_verified', 'false') = 'true'
    )
    or exists (
      select 1 from public.planetarium_memberships m
      where m.user_id = auth.uid()
        and m.status = 'active'
        and m.current_period_end is not null
        and m.current_period_end > now()
    )
  )
);
