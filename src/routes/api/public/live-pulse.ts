import { createFileRoute } from "@tanstack/react-router";

/**
 * Trabajo ligero: solo refresca el estado/marcador de los eventos con apuestas
 * abiertas y liquida las que ya terminaron. Pensado para correr cada 5-10 min.
 */
function authorized(request: Request) {
  const expected = process.env["CRON_SECRET"] ?? process.env["LOVABLE_CRON_SECRET"];
  const supplied = request?.headers.get("authorization");
  const apiKey = request?.headers.get("apikey") ?? "";
  const keys = [
    process.env["VITE_SUPABASE_PUBLISHABLE_KEY"],
    process.env["SUPABASE_PUBLISHABLE_KEY"],
    process.env["SUPABASE_ANON_KEY"],
    import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined,
  ].filter(Boolean) as string[];
  if (!!expected && supplied === `Bearer ${expected}`) return true;
  return !!apiKey && keys.includes(apiKey);
}

const handler = async ({ request }: { request: Request }) => {
  {
    {
      {
        if (!authorized(request)) {
          return new Response("Unauthorized", { status: 401 });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { fetchEventStates } = await import("@/lib/odds.server");

        // Ids de eventos con apuestas abiertas
        const { data: rows } = await supabaseAdmin
          .from("bet_selections")
          .select("event_id, bets!inner(status)")
          .eq("result", "abierta")
          .eq("bets.status", "abierta")
          .limit(500);

        const ids = [
          ...new Set(
            ((rows ?? []) as Array<{ event_id: string | null }>)
              .map((r) => r.event_id)
              .filter((v): v is string => !!v),
          ),
        ];

        let states = 0;
        if (ids.length > 0) {
          try {
            states = (await fetchEventStates(ids)).length;
          } catch {
            states = -1;
          }
        }

        const { settleAllOpenBets } = await import("@/lib/settle.server");
        const settlement = await settleAllOpenBets();

        return Response.json({
          ok: true,
          events: ids.length,
          states,
          settlement,
          at: new Date().toISOString(),
        });
      },
    },
  },
});
