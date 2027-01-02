-- GALAKTIČNI METULJ · osebni Creator Space v obstoječem MY BLINKITA računu
-- Javno ime je neobvezno in se objavi samo ob ločenem izrecnem soglasju.
alter table public.galactic_butterfly_participants
  add column if not exists creator_display_name text,
  add column if not exists show_public_name boolean not null default false,
  add column if not exists updated_at timestamptz not null default now();

alter table public.galactic_butterfly_participants
  drop constraint if exists galactic_butterfly_creator_display_name_length_check;

alter table public.galactic_butterfly_participants
  add constraint galactic_butterfly_creator_display_name_length_check
  check (creator_display_name is null or char_length(btrim(creator_display_name)) between 1 and 40);

create index if not exists galactic_butterfly_recent_public_creators_idx
  on public.galactic_butterfly_participants (created_at desc)
  where is_active = true and show_public_name = true and creator_display_name is not null;
