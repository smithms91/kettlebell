-- Newer Stripe events must not be overwritten by an older retry.
create or replace function public.save_billing_subscription(
  p_owner_id uuid,
  p_customer_id text,
  p_subscription_id text,
  p_status text,
  p_price_id text,
  p_period_end timestamptz,
  p_event_created timestamptz
) returns void
language plpgsql
set search_path = ''
as $$
begin
  insert into public.billing_subscriptions (
    owner_id, stripe_customer_id, stripe_subscription_id, status, price_id,
    current_period_end, event_created, updated_at
  ) values (
    p_owner_id, p_customer_id, p_subscription_id, p_status, p_price_id,
    p_period_end, p_event_created, now()
  )
  on conflict (owner_id) do update set
    stripe_customer_id = excluded.stripe_customer_id,
    stripe_subscription_id = excluded.stripe_subscription_id,
    status = excluded.status,
    price_id = excluded.price_id,
    current_period_end = excluded.current_period_end,
    event_created = excluded.event_created,
    updated_at = now()
  where public.billing_subscriptions.event_created <= excluded.event_created;
end;
$$;

revoke all on function public.save_billing_subscription(uuid, text, text, text, text, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.save_billing_subscription(uuid, text, text, text, text, timestamptz, timestamptz) to service_role;
