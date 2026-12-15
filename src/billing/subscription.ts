const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const subscriptionStatuses = [
  "active", "canceled", "incomplete", "incomplete_expired", "past_due", "paused", "trialing", "unpaid",
] as const;

export type SubscriptionStatus = (typeof subscriptionStatuses)[number];

export type BillingRecord = {
  ownerId: string;
  customerId: string;
  subscriptionId: string;
  status: SubscriptionStatus;
  priceId: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
};

type StripeCustomer = string | { id?: string; deleted?: unknown } | null;
type StripePrice = string | { id?: string };

export type StripeSubscriptionShape = {
  id: string;
  customer: StripeCustomer;
  status: string;
  cancel_at_period_end?: boolean;
  metadata?: { user_id?: string } | null;
  items?: { data?: { current_period_end?: number; price?: StripePrice }[] };
};

function userIdOf(value: string | null | undefined) {
  const id = value?.trim().toLowerCase();
  return id && uuid.test(id) ? id : undefined;
}

function customerIdOf(customer: StripeCustomer) {
  if (typeof customer === "string" && customer.startsWith("cus_")) return customer;
  if (customer && typeof customer === "object" && !customer.deleted && customer.id?.startsWith("cus_")) return customer.id;
}

function priceIdOf(price: StripePrice | undefined) {
  if (typeof price === "string") return price.startsWith("price_") ? price : null;
  if (price?.id?.startsWith("price_")) return price.id;
  return null;
}

export function isSubscriptionStatus(status: string): status is SubscriptionStatus {
  return (subscriptionStatuses as readonly string[]).includes(status);
}

export function recordFromSubscription(subscription: StripeSubscriptionShape, fallbackUserId?: string | null): BillingRecord | undefined {
  const ownerId = userIdOf(subscription.metadata?.user_id) ?? userIdOf(fallbackUserId);
  const customerId = customerIdOf(subscription.customer);
  const item = subscription.items?.data?.[0];
  if (!ownerId || !customerId || !subscription.id.startsWith("sub_") || !isSubscriptionStatus(subscription.status)) return;
  const seconds = item?.current_period_end;
  const currentPeriodEnd = typeof seconds === "number" && Number.isFinite(seconds)
    ? new Date(seconds * 1000).toISOString() : null;
  return {
    ownerId,
    customerId,
    subscriptionId: subscription.id,
    status: subscription.status,
    priceId: priceIdOf(item?.price),
    currentPeriodEnd,
    cancelAtPeriodEnd: subscription.cancel_at_period_end === true,
  };
}
