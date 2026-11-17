const DAY_MS = 24 * 60 * 60 * 1000;

/** Keep complete tickets whose publication date falls within the last 30 days. */
export function recentVipHistory<T extends { created_at?: string | null; commence_time?: string | null }>(groups: T[][], now = Date.now()): T[][] {
  const cutoff = now - 30 * DAY_MS;
  return groups.filter((legs) => {
    const head = legs[0];
    const raw = head?.created_at ?? head?.commence_time;
    if (!raw) return false;
    const date = Date.parse(raw);
    return Number.isFinite(date) && date >= cutoff && date <= now;
  });
}