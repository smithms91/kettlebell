export type MembershipDetail = {
  source: "stripe" | "preview";
  cancelAtPeriodEnd: boolean;
  periodEnd: string | null;
  now: number;
};

/** Whole days until a Stripe period ends. A time still later today counts as one day. */
export function daysUntilPeriodEnd(periodEnd: string | null, now: number) {
  if (!periodEnd) return null;
  const end = Date.parse(periodEnd);
  if (!Number.isFinite(end)) return null;
  const remaining = end - now;
  if (remaining <= 0) return 0;
  return Math.ceil(remaining / 86_400_000);
}

export function membershipDetail({ source, cancelAtPeriodEnd, periodEnd, now }: MembershipDetail) {
  if (source === "preview") {
    return "This account is on Premium through the preview switch. There isn’t a Stripe renewal date.";
  }
  const days = daysUntilPeriodEnd(periodEnd, now);
  if (days === null) return "Your subscription is active.";
  if (days === 0) {
    return cancelAtPeriodEnd ? "Your subscription will cancel today." : "Your subscription renews today.";
  }
  const unit = days === 1 ? "day" : "days";
  return cancelAtPeriodEnd
    ? `Your subscription will cancel in ${days} ${unit}.`
    : `Your subscription renews in ${days} ${unit}.`;
}
