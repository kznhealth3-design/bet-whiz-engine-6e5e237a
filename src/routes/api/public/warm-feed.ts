import { createFileRoute } from "@tanstack/react-router";

function authorized(request: Request) {
  const expected = process.env["CRON_SECRET"] ?? process.env["LOVABLE_CRON_SECRET"];
  const supplied = request?.headers.get("authorization");
  const apiKey = request?.headers.get("apikey") ?? "";
  const projectPublishableKey = "sb_publishable_p4HRaVtK39mu3j4yYSw7LQ_Z4U0ixwz";
  const keys = [
    projectPublishableKey,
    process.env["VITE_SUPABASE_PUBLISHABLE_KEY"],
    process.env["SUPABASE_PUBLISHABLE_KEY"],
    process.env["SUPABASE_ANON_KEY"],
    import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined,
  ].filter(Boolean) as string[];
  if (!!expected && supplied === `Bearer ${expected}`) return true;
  return !!apiKey && keys.includes(apiKey);
}

/**
 * Pre-carga los partidos del día en la caché (memoria + base de datos) y
 * liquida boletos terminados. Ideal para un cron cada 30-60 min.
 */
async function warm({ request }: { request: Request }) {
  if (!authorized(request)) return new Response("Unauthorized", { status: 401 });

  const { fetchScoresRaw } = await import("@/lib/odds.server");
  const sports = ["soccer", "basketball", "football", "baseball", "hockey"];
  const counts: Record<string, number> = {};
  const hour = new Date().getUTCHours();
  const selected = sports[hour % sports.length] ?? "soccer";
  for (const s of [...new Set(["soccer", selected])]) {
    try {
      counts[s] = (await fetchScoresRaw(`${s}:`)).length;
    } catch {
      counts[s] = -1;
    }
  }
  const { settleAllOpenBets } = await import("@/lib/settle.server");
  const settlement = await settleAllOpenBets();
  return Response.json({ ok: true, counts, settlement, at: new Date().toISOString() });
}

export const Route = createFileRoute("/api/public/warm-feed")({
  server: {
    handlers: {
      GET: warm,
      POST: warm,
    },
  },
});
