import { createServerFn } from "@tanstack/react-start";

export type Rates = { base: "USD"; rates: Record<string, number>; updatedAt: string };

const KEY = "fx-usd-rates";
const TTL = 6 * 60 * 60 * 1000; // 6 h
let mem: { at: number; data: Rates } | null = null;

/** Live USD → local currency rates, cached in memory and in the database. */
export const getRates = createServerFn({ method: "GET" }).handler(async (): Promise<Rates> => {
  if (mem && Date.now() - mem.at < TTL) return mem.data;

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  let stored: Rates | null = null;
  try {
    const { data } = await supabaseAdmin
      .from("feed_cache")
      .select("payload, updated_at")
      .eq("key", KEY)
      .maybeSingle();
    if (data) {
      stored = (data.payload as { v: Rates }).v;
      if (Date.now() - new Date(data.updated_at as string).getTime() < TTL) {
        mem = { at: Date.now(), data: stored };
        return stored;
      }
    }
  } catch {
    /* ignore */
  }

  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD");
    const json = (await res.json()) as { result?: string; rates?: Record<string, number> };
    if (json.result !== "success" || !json.rates) throw new Error("fx");
    const fresh: Rates = { base: "USD", rates: json.rates, updatedAt: new Date().toISOString() };
    mem = { at: Date.now(), data: fresh };
    try {
      await supabaseAdmin.from("feed_cache").upsert({
        key: KEY,
        payload: { v: fresh } as never,
        updated_at: new Date().toISOString(),
      });
    } catch {
      /* best effort */
    }
    return fresh;
  } catch {
    if (stored) return stored;
    return { base: "USD", rates: { USD: 1 }, updatedAt: new Date().toISOString() };
  }
});
