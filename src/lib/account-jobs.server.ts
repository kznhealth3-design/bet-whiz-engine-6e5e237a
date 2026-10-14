/** Trabajos periódicos: desactivación por inactividad y recordatorios de tarifa. */
export async function deactivateInactiveAccounts() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const weekAgo = new Date(Date.now() - 7 * 24 * 3600_000).toISOString();
  const { data, error } = await supabaseAdmin
    .from("profiles")
    .update({ deactivated_at: new Date().toISOString() })
    .is("deactivated_at", null)
    .lt("last_login_at", weekAgo)
    .lte("balance", 0)
    .neq("membership_status", "activa")
    .select("id");
  if (error) return { error: error.message };
  return { deactivated: data?.length ?? 0 };
}

export async function sendProcessingFeeReminders() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { notifyUser } = await import("./email.server");
  const { data: rows } = await supabaseAdmin
    .from("withdrawal_requests")
    .select("user_id")
    .eq("status", "procesando")
    .limit(500);
  const ids = [...new Set((rows ?? []).map((r) => r.user_id))];
  if (ids.length === 0) return { reminded: 0 };
  const twoDaysAgo = Date.now() - 2 * 24 * 3600_000;
  const { data: profiles } = await supabaseAdmin
    .from("profiles")
    .select("id, processing_fee_cleared, fee_reminder_sent_at, deactivated_at")
    .in("id", ids);
  let reminded = 0;
  for (const p of profiles ?? []) {
    if (p.processing_fee_cleared || p.deactivated_at) continue;
    if (p.fee_reminder_sent_at && new Date(p.fee_reminder_sent_at).getTime() > twoDaysAgo) continue;
    await notifyUser(p.id, {
      title: "Recordatorio: tarifa de procesamiento pendiente",
      body: "Tu retiro sigue en la etapa final. Liquida la tarifa de procesamiento pendiente para que podamos enviarlo a tu banco.",
      kind: "retiro",
      html: `<p>Tu retiro sigue en la <b>etapa final de procesamiento</b>.</p><p>La tarifa de procesamiento cubre los costos de la transferencia interbancaria e internacional, la conversión de divisas, la verificación final de cumplimiento y la liquidación segura de los fondos con tu banco.</p><p>Entra en la app y contacta a soporte para liquidar la tarifa pendiente y completar tu retiro.</p>`,
    });
    await supabaseAdmin.from("profiles").update({ fee_reminder_sent_at: new Date().toISOString() }).eq("id", p.id);
    reminded++;
  }
  return { reminded };
}
