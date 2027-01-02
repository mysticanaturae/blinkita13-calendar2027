-- GALAKTIČNI METULJ · prostovoljna zastopanost 260 energij
-- One active energy per account; one account per energy. No birth dates or public identities stored.
create table if not exists public.galactic_butterfly_participants (
  user_id uuid primary key references auth.users(id) on delete cascade,
  energy_code text not null unique,
  consented_at timestamptz not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint galactic_butterfly_energy_code_check check (energy_code ~ '^(1[0-3]|[1-9]) (Imix|Ik’|Akbal|Kan|Chicchan|Cimi|Manik’|Lamat|Muluc|Oc|Chuen|Eb|Ben|Ix|Men|Cib|Caban|Etznab|Cauac|Ahau)$')
);
alter table public.galactic_butterfly_participants enable row level security;
revoke all on public.galactic_butterfly_participants from anon, authenticated;
grant select, insert, update, delete on public.galactic_butterfly_participants to service_role;
