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
        const sports = [
          "football",
          "basketball",
          "american-football",
          "baseball",
          "hockey",
          "volleyball",
          "handball",
          "rugby",
        ];
        const counts: Record<string, number> = {};
        // Football refreshes every hour; one additional sport rotates per run.
        // This keeps the request under serverless time limits.
        const hour = new Date().getUTCHours();
        const selected = sports[hour % sports.length] ?? "football";
        for (const s of [...new Set(["football", selected])]) {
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
