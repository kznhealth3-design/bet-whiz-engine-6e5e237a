import { FeedCache } from "./feed-cache";
import { VISITOR_PULSE_INTERVAL } from "./visitor-work";

const cache = new FeedCache(
  async (key) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.from("feed_cache").select("payload, updated_at").eq("key", key).maybeSingle();
    if (error) throw error;
    return data ? { at: new Date(data.updated_at).getTime(), data: data.payload } : null;
  },
  async (key, data) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("feed_cache").upsert({ key, payload: data as never, updated_at: new Date().toISOString() });
    if (error) throw error;
  },
);

export async function runVisitorSettlement() {
  await cache.get("visitor:settlement", async () => {
    const { settleAllOpenBets, backfillSettledVipBets } = await import("./settle.server");
    await settleAllOpenBets();
    await backfillSettledVipBets();
    return { ok: true };
  }, VISITOR_PULSE_INTERVAL, 0);
}