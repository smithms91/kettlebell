-- One subscription row per signed-in user. The browser can read its own row.
-- Stripe webhooks write with the server secret key (service_role). Clients cannot.
create table public.billing_subscriptions (
  owner_id uuid primary key references auth.users (id) on delete cascade,
  stripe_customer_id text not null,
  stripe_subscription_id text not null,
  status text not null check (status in (
    'active', 'canceled', 'incomplete', 'incomplete_expired', 'past_due', 'paused', 'trialing', 'unpaid'
  )),
  price_id text,
  current_period_end timestamptz,
  event_created timestamptz not null,
  updated_at timestamptz not null default now(),
  unique (stripe_customer_id),
  unique (stripe_subscription_id),
  constraint billing_subscription_ids_valid check (
    stripe_customer_id ~ '^cus_[A-Za-z0-9]+$'
    and stripe_subscription_id ~ '^sub_[A-Za-z0-9]+$'
    and (price_id is null or price_id ~ '^price_[A-Za-z0-9]+$')
  )
);

revoke all on public.billing_subscriptions from public, anon, authenticated;
grant select on public.billing_subscriptions to authenticated;
grant select, insert, update, delete on public.billing_subscriptions to service_role;

alter table public.billing_subscriptions enable row level security;

create policy billing_subscriptions_read_own on public.billing_subscriptions for select to authenticated
  using (owner_id = (select auth.uid()) and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false');
