import { createFileRoute } from "@tanstack/react-router";

/**
 * Liquidación automática de boletos. Pensado para un cron cada hora
 * (pg_cron, Vercel Cron, cron-job.org…):
 *   GET /api/public/settle-bets?secret=<SETTLE_CRON_SECRET>
 *
 * Consume como máximo unas pocas peticiones al proveedor por ejecución:
 * agrupa hasta 20 partidos por llamada y solo revisa apuestas cuyo partido
 * empezó hace más de 2 horas.
 */
export const Route = createFileRoute("/api/public/settle-bets")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const secret = process.env["SETTLE_CRON_SECRET"];
        if (secret) {
          const url = new URL(request.url);
          const given =
            url.searchParams.get("secret") ??
            request.headers.get("x-cron-secret") ??
            "";
          if (given !== secret) return new Response("Unauthorized", { status: 401 });
        }
        try {
          const { settlePendingBets } = await import("@/lib/settle.server");
          const result = await settlePendingBets();
          return Response.json({ ok: true, ...result, at: new Date().toISOString() });
        } catch (e) {
          return Response.json(
            { ok: false, error: e instanceof Error ? e.message : "settle failed" },
            { status: 500 },
          );
        }
      },
    },
  },
});
