import { FEATURED_KEYS } from "./sports";
import { buildDailyVipPreview, gradeDailyVipLeg, type VipDailyPreview } from "./vip-daily";

const KEY_PREFIX = "vip-daily:";
const EMPTY_PREFIX = "vip-daily-empty:";
const EMPTY_RETRY_MS = 15 * 60_000;

type StoredPreview = { preview?: VipDailyPreview };

async function readPreviews() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("feed_cache")
    .select("key, payload")
    .like("key", `${KEY_PREFIX}%`)
    .order("key", { ascending: false })
    .limit(14);
  if (error) throw new Error(error.message);
  return (data ?? [])
    .map((row) => (row.payload as StoredPreview | null)?.preview)
    .filter((preview): preview is VipDailyPreview => Boolean(preview?.date && preview.legs?.length === 3));
}

async function savePreview(preview: VipDailyPreview) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.from("feed_cache").upsert({
    key: `${KEY_PREFIX}${preview.date}`,
    payload: { preview } as never,
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
}

async function refreshResults(preview: VipDailyPreview): Promise<VipDailyPreview> {
  if (preview.legs.every((leg) => leg.result)) return preview;
  const { fetchEventResults } = await import("./odds.server");
  const scores = await fetchEventResults(preview.legs.map((leg) => leg.eventId));
  const byId = new Map(scores.map((score) => [score.id, score]));
  let changed = false;
  const legs = preview.legs.map((leg) => {
    const score = byId.get(leg.eventId);
    if (!score?.completed || score.homeScore === null || score.awayScore === null) return leg;
    const graded = gradeDailyVipLeg(leg, {
      home: score.homeScore,
      away: score.awayScore,
      completed: true,
    });
    if (!graded.result) return leg;
    if (leg.result === graded.result && leg.scoreSummary === graded.scoreSummary) return leg;
    changed = true;
    return { ...leg, ...graded };
  });
  if (!changed) return preview;
  const next = {
    ...preview,
    legs,
    status: legs.every((leg) => leg.result) ? ("settled" as const) : ("open" as const),
  };
  await savePreview(next);
  return next;
}

/** Created and refreshed only when a signed-in visitor opens Club VIP. */
export async function loadDailyVipPreviews() {
  const today = new Date().toISOString().slice(0, 10);
  const stored = await readPreviews();
  let current = stored.find((preview) => preview.date === today) ?? null;

  if (!current) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: empty } = await supabaseAdmin
      .from("feed_cache")
      .select("updated_at")
      .eq("key", `${EMPTY_PREFIX}${today}`)
      .maybeSingle();
    const checkedAt = Date.parse(empty?.updated_at ?? "");
    const recentlyChecked = Number.isFinite(checkedAt) && Date.now() - checkedAt < EMPTY_RETRY_MS;
    if (!recentlyChecked) {
      const { fetchOddsMulti } = await import("./odds.server");
      const events = await fetchOddsMulti(FEATURED_KEYS, 400);
      current = buildDailyVipPreview(events, today);
      if (current) {
        await savePreview(current);
      } else {
        await supabaseAdmin.from("feed_cache").upsert({
          key: `${EMPTY_PREFIX}${today}`,
          payload: { checked: true } as never,
          updated_at: new Date().toISOString(),
        });
      }
    }
  }

  const previous = stored
    .filter((preview) => preview.date < today)
    .sort((a, b) => b.date.localeCompare(a.date))[0] ?? null;

  return {
    current: current ? await refreshResults(current) : null,
    previous: previous ? await refreshResults(previous) : null,
  };
}
