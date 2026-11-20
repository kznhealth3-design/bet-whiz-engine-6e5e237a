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
 * La liquidación pertenece a live-pulse, no a este trabajo de precarga.
 */
async function warm({ request }: { request: Request }) {
  if (!authorized(request)) return new Response("Unauthorized", { status: 401 });

  // Retired: stale external schedules must never refresh matches while idle.
  return Response.json({ ok: true, skipped: "visitor-only" });
}

export const Route = createFileRoute("/api/public/warm-feed")({
  server: {
    handlers: {
      GET: warm,
      POST: warm,
    },
  },
});
