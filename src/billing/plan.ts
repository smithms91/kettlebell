/** Account plan. Active and trialing subscriptions are Premium. Anything else stays free. */
export type AccountPlan = "free" | "premium";

export const freeSavedWorkoutLimit = 4;

export type SubscriptionSnapshot = { status: string | null; priceId: string | null };

export function savedWorkoutLimit(plan: AccountPlan) {
  return plan === "premium" ? Number.POSITIVE_INFINITY : freeSavedWorkoutLimit;
}

export function planFromSubscription(row: SubscriptionSnapshot | null | undefined, expectedPriceId: string | undefined): AccountPlan {
  if (!expectedPriceId || !row || row.priceId !== expectedPriceId) return "free";
  return row.status === "active" || row.status === "trialing" ? "premium" : "free";
}

export async function resolveAccountPlan(
  userId: string,
  read: ((userId: string) => Promise<SubscriptionSnapshot | null>) | undefined,
  expectedPriceId?: string,
): Promise<AccountPlan> {
  if (!read || !expectedPriceId) return "free";
  try {
    return planFromSubscription(await read(userId), expectedPriceId);
  } catch {
    return "free";
  }
}

export function canSaveAnotherWorkout(plan: AccountPlan, savedCount: number) {
  return savedCount < savedWorkoutLimit(plan);
}
