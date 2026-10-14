import { createFileRoute } from "@tanstack/react-router";

function authorized(request: Request) {
  const expected = process.env["CRON_SECRET"] ?? process.env["LOVABLE_CRON_SECRET"];
  const supplied = request?.headers.get("authorization");
  const apiKey = request?.headers.get("apikey") ?? "";
  // Publishable keys are public identifiers. Keep the backend project's key as
  // a fallback so scheduled settlement survives host-specific env drift.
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
 * Trabajo ligero: refresca el estado/marcador de los eventos con apuestas
 * abiertas y liquida las que ya terminaron. Acepta GET y POST (pg_cron usa POST).
 */
async function pulse({ request }: { request: Request }) {
  if (!authorized(request)) return new Response("Unauthorized", { status: 401 });

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { fetchEventStates } = await import("@/lib/odds.server");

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

  const { settleAllOpenBets, backfillSettledVipBets } = await import("@/lib/settle.server");
  const settlement = await settleAllOpenBets();
  let backfill: unknown = null;
  try {
    backfill = await backfillSettledVipBets();
  } catch (err) {
    backfill = { error: err instanceof Error ? err.message : String(err) };
  }

  let memberships: unknown = null;
  try {
    const { expireMemberships } = await import("@/lib/membership-expiry.server");
    memberships = await expireMemberships();
  } catch (err) {
    memberships = { error: err instanceof Error ? err.message : String(err) };
  }

  let accounts: unknown = null;
  try {
    const { deactivateInactiveAccounts, sendProcessingFeeReminders } = await import("@/lib/account-jobs.server");
    accounts = { ...(await deactivateInactiveAccounts()), ...(await sendProcessingFeeReminders()) };
  } catch (err) {
    accounts = { error: err instanceof Error ? err.message : String(err) };
  }

  return Response.json({
    ok: true,
    accounts,
    events: ids.length,
    states,
    settlement,
    backfill,
    memberships,
    at: new Date().toISOString(),
  });

}

export const Route = createFileRoute("/api/public/live-pulse")({
  server: {
    handlers: {
      GET: pulse,
      POST: pulse,
    },
  },
});
