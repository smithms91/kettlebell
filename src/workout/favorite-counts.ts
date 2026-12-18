import { isPremadeSlug } from "./favorites.ts";

const maxCount = 1_000_000_000;

function readCount(value: unknown) {
  if (typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= maxCount) return value;
  if (typeof value === "string" && /^\d{1,10}$/.test(value)) {
    const count = Number(value);
    if (Number.isInteger(count) && count <= maxCount) return count;
  }
}

/** Keep a pre-made slug and its count. Extra fields, including an account id, are ignored. */
export function readPremadeFavoriteCounts(value: unknown) {
  const counts = new Map<string, number>();
  if (!Array.isArray(value)) return counts;
  for (const item of value) {
    if (typeof item !== "object" || item === null || Array.isArray(item)) continue;
    const record = item as Record<string, unknown>;
    if (!isPremadeSlug(record.slug)) continue;
    const count = readCount(record.count);
    if (count === undefined) continue;
    counts.set(record.slug, count);
  }
  return counts;
}
