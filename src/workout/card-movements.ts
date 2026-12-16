/** Visible exercises on a workout card. Longer lists stay on the workout page. */
export const cardMovementLimit = 4;

export function capCardMovements<T>(movements: readonly T[], limit = cardMovementLimit) {
  const count = Number.isInteger(limit) && limit > 0 ? limit : cardMovementLimit;
  const shown = movements.slice(0, count);
  return { shown, hiddenCount: movements.length - shown.length };
}
