const windowMs = 10 * 60 * 1000;
const maxAttempts = 5;
const hits = new Map<string, number[]>();

/** Short in-memory burst limit. Five tries per ten minutes for one address. */
export function allowContactAttempt(key: string, now = Date.now()) {
  const recent = (hits.get(key) ?? []).filter((time) => now - time < windowMs);
  if (recent.length >= maxAttempts) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 2000) {
    const oldest = hits.keys().next().value;
    if (oldest) hits.delete(oldest);
  }
  return true;
}

export function resetContactAttempts() {
  hits.clear();
}
