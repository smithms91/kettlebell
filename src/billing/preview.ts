import { resolveAccountPlan, type AccountPlan, type SubscriptionSnapshot } from "./plan.ts";

/**
 * The only account that can preview Premium without a Stripe subscription.
 * Identity is the auth user id, matched from the local git account against auth.users.
 */
export const planPreviewOwnerId = "a5a9457b-3d85-45fb-93b6-a27dd0d829f9";

export function isPlanPreviewAdmin(userId: string | null | undefined) {
  return userId?.trim().toLowerCase() === planPreviewOwnerId;
}

/**
 * For the admin account, the preview switch is the plan: on is Premium, off or
 * missing is free. Stripe is ignored. Every other account keeps its Stripe plan.
 */
export function planWithPreview(userId: string, stripePlan: AccountPlan, preview: boolean | null | undefined): AccountPlan {
  if (!isPlanPreviewAdmin(userId)) return stripePlan;
  return preview === true ? "premium" : "free";
}

export async function resolveAccountPlanWithPreview(
  userId: string,
  readSubscription: ((userId: string) => Promise<SubscriptionSnapshot | null>) | undefined,
  expectedPriceId: string | undefined,
  readPreview: ((userId: string) => Promise<boolean | null>) | undefined,
): Promise<AccountPlan> {
  const stripePlan = await resolveAccountPlan(userId, readSubscription, expectedPriceId);
  if (!isPlanPreviewAdmin(userId)) return stripePlan;
  if (!readPreview) return "free";
  try {
    return planWithPreview(userId, stripePlan, await readPreview(userId));
  } catch {
    return "free";
  }
}
