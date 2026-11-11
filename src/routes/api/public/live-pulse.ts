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

  // Settlement already fetches results for every open selection. Do not run a
  // separate state pass first: it duplicates queries and event processing.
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
