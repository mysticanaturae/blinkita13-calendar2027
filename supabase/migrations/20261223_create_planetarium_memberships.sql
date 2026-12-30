-- BLINKITA 13 Planetarium · independent membership and payment records
-- Apply in the Supabase SQL Editor before deploying code that reads this table.

create table if not exists public.planetarium_memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_code text not null check (plan_code in ('monthly', 'yearly')),
  amount numeric(10,2) not null check (
    (plan_code = 'monthly' and amount = 13.00) or
    (plan_code = 'yearly' and amount = 130.00)
  ),
  currency text not null default 'EUR' check (currency = 'EUR'),
  provider text not null check (provider in ('paypal', 'bank_transfer')),
  status text not null default 'pending' check (
    status in ('pending', 'active', 'cancelled', 'suspended', 'expired', 'failed')
  ),
  paypal_subscription_id text unique,
  paypal_plan_id text,
  payer_email text,
  bank_transfer_reference text,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint planetarium_paypal_fields_check check (
    provider <> 'paypal' or paypal_subscription_id is not null
  )
);

create index if not exists planetarium_memberships_user_status_idx
  on public.planetarium_memberships (user_id, status, current_period_end desc);

create index if not exists planetarium_memberships_provider_status_idx
  on public.planetarium_memberships (provider, status);

create table if not exists public.planetarium_payment_events (
  event_id text primary key,
  event_type text not null,
  subscription_id text,
  processed_at timestamptz not null default now()
);

alter table public.planetarium_memberships enable row level security;
alter table public.planetarium_payment_events enable row level security;

drop policy if exists "Users can read own Planetarium memberships" on public.planetarium_memberships;
create policy "Users can read own Planetarium memberships"
  on public.planetarium_memberships
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can request own bank transfer membership" on public.planetarium_memberships;
create policy "Users can request own bank transfer membership"
  on public.planetarium_memberships
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and provider = 'bank_transfer'
    and status = 'pending'
    and paypal_subscription_id is null
    and current_period_start is null
    and current_period_end is null
  );

-- No client-side UPDATE/DELETE policies are granted. PayPal webhook processing
-- and manual administrator activation must use the Supabase service role / SQL Editor.
-- Payment events are server-only; no client policies are created.

create or replace function public.set_planetarium_memberships_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_planetarium_memberships_updated_at on public.planetarium_memberships;
create trigger set_planetarium_memberships_updated_at
  before update on public.planetarium_memberships
  for each row execute function public.set_planetarium_memberships_updated_at();
