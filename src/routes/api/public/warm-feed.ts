import { createFileRoute } from "@tanstack/react-router";

/**
 * Pre-carga los partidos del día en la caché (memoria + base de datos) sin
 * necesidad de que un usuario abra la app. Ideal para un cron cada 30-60 min.
 */
export const Route = createFileRoute("/api/public/warm-feed")({
  server: {
    handlers: {
      GET: async () => {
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
        for (const s of sports) {
          try {
            counts[s] = (await fetchScoresRaw(`${s}:`)).length;
          } catch {
            counts[s] = -1;
          }
        }
        return Response.json({ ok: true, counts, at: new Date().toISOString() });
      },
    },
  },
});
