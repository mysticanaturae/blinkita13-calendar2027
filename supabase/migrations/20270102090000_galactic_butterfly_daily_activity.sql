-- BLINKITA · Personal Galactic Butterfly activity markers.
-- A portal lights only when the account completes at least one meaningful daily action.
begin;

create table if not exists public.galactic_butterfly_daily_activity (
  user_id uuid not null references auth.users(id) on delete cascade,
  activity_date date not null,
  journal_completed boolean not null default false,
  tzolkin_read boolean not null default false,
  horoscope_read boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, activity_date)
);

alter table public.galactic_butterfly_daily_activity enable row level security;
revoke all on table public.galactic_butterfly_daily_activity from public, anon, authenticated;
grant select, insert, update, delete on table public.galactic_butterfly_daily_activity to service_role;

create or replace function public.record_galactic_butterfly_daily_activity(
  p_user_id uuid,
  p_activity_date date,
  p_activity text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.galactic_butterfly_daily_activity%rowtype;
begin
  if p_user_id is null or p_activity_date is null then
    raise exception 'INVALID_ACTIVITY_INPUT';
  end if;
  if p_activity not in ('journal', 'tzolkin', 'horoscope') then
    raise exception 'INVALID_ACTIVITY_TYPE';
  end if;

  insert into public.galactic_butterfly_daily_activity (
    user_id, activity_date, journal_completed, tzolkin_read, horoscope_read, updated_at
  ) values (
    p_user_id, p_activity_date,
    p_activity = 'journal', p_activity = 'tzolkin', p_activity = 'horoscope', pg_catalog.now()
  )
  on conflict (user_id, activity_date) do update set
    journal_completed = public.galactic_butterfly_daily_activity.journal_completed or excluded.journal_completed,
    tzolkin_read = public.galactic_butterfly_daily_activity.tzolkin_read or excluded.tzolkin_read,
    horoscope_read = public.galactic_butterfly_daily_activity.horoscope_read or excluded.horoscope_read,
    updated_at = pg_catalog.now()
  returning * into v_row;

  return pg_catalog.jsonb_build_object(
    'ok', true,
    'activity_date', v_row.activity_date,
    'journal_completed', v_row.journal_completed,
    'tzolkin_read', v_row.tzolkin_read,
    'horoscope_read', v_row.horoscope_read
  );
end;
$$;

revoke all on function public.record_galactic_butterfly_daily_activity(uuid,date,text) from public, anon, authenticated;
grant execute on function public.record_galactic_butterfly_daily_activity(uuid,date,text) to service_role;

commit;
