import { createFileRoute } from "@tanstack/react-router";

/**
 * Pre-carga los partidos del día en la caché (memoria + base de datos) sin
 * necesidad de que un usuario abra la app. Ideal para un cron cada 30-60 min.
 */
export const Route = createFileRoute("/api/public/warm-feed")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const expected = process.env["CRON_SECRET"] ?? process.env["LOVABLE_CRON_SECRET"];
        const supplied = request?.headers.get("authorization");
        if (!expected || supplied !== `Bearer ${expected}`) {
          return new Response("Unauthorized", { status: 401 });
        }
        const { fetchScoresRaw } = await import("@/lib/odds.server");
        const sports = ["soccer", "basketball", "football", "baseball", "hockey"];
        const counts: Record<string, number> = {};
        // Soccer refreshes every run; one additional sport rotates per run so
        // the request always stays under the serverless time limit.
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
      },
    },
  },
});
