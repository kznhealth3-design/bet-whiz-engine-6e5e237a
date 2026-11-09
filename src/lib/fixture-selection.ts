type Fixture = { commenceTime: string; completed: boolean; live: boolean };

/** Apply limits only after putting live and earliest scheduled games first. */
export function selectFixtures<T extends Fixture>(fixtures: T[], limit: number, now = Date.now()): T[] {
  return fixtures
    .filter((f) => !f.completed && (f.live || Date.parse(f.commenceTime) > now - 4 * 3600_000))
    .sort((a, b) => Number(b.live) - Number(a.live) || Date.parse(a.commenceTime) - Date.parse(b.commenceTime))
    .slice(0, limit);
}

export const oddsQueryKey = (keys: string[], limit: number) => ["odds", keys, limit] as const;