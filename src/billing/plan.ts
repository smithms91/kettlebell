/** Account plan seam. Billing is not wired yet — every signed-in user is free. */
export type AccountPlan = "free" | "premium";

export const freeSavedWorkoutLimit = 4;

export function savedWorkoutLimit(plan: AccountPlan) {
  return plan === "premium" ? Number.POSITIVE_INFINITY : freeSavedWorkoutLimit;
}

export function resolveAccountPlan(_userId: string): AccountPlan {
  // Premium subscriptions will resolve here once billing ships.
  return "free";
}

export function canSaveAnotherWorkout(plan: AccountPlan, savedCount: number) {
  return savedCount < savedWorkoutLimit(plan);
}
