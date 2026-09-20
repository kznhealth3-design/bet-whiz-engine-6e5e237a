/**
 * Marca como vencidas las membresías cuya fecha ya pasó y avisa al usuario
 * por notificación en la app y correo. Idempotente: solo actúa sobre las que
 * siguen con estado 'activa', así cada usuario recibe el aviso una sola vez.
 */
export async function expireMemberships() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const now = new Date().toISOString();
  const { data: rows, error } = await supabaseAdmin
    .from("profiles")
    .select("id, membership_plan, membership_expires_at")
    .eq("membership_status", "activa")
    .not("membership_expires_at", "is", null)
    .lt("membership_expires_at", now)
    .limit(200);
  if (error) return { expired: 0, error: error.message };
  const list = (rows ?? []) as Array<{
    id: string;
    membership_plan: string | null;
    membership_expires_at: string | null;
  }>;
  if (list.length === 0) return { expired: 0 };

  const { notifyUser } = await import("./email.server");
  let expired = 0;
  for (const p of list) {
    const { error: upErr } = await supabaseAdmin
      .from("profiles")
      .update({ membership_status: "vencida" })
      .eq("id", p.id)
      .eq("membership_status", "activa");
    if (upErr) continue;
    expired++;
    const vence = p.membership_expires_at
      ? new Date(p.membership_expires_at).toLocaleDateString("es-ES", {
          day: "2-digit",
          month: "long",
          year: "numeric",
        })
      : "";
    await notifyUser(p.id, {
      title: "Tu membresía VIP ha vencido",
      body: `Tu membresía ${p.membership_plan ?? "VIP"} venció el ${vence}. Reactívala para seguir recibiendo y apostando los pronósticos VIP.`,
      kind: "membership",
      html: `<p>Tu <b>membresía VIP</b> (${p.membership_plan ?? "VIP"}) <b style="color:#b91c1c">ha vencido</b> el ${vence}.</p>
        <p>Mientras esté vencida no podrás apostar los pronósticos VIP ni recibirás los beneficios del Club VIP.</p>
        <p>Entra a la app y pulsa <b>ACTIVAR MEMBRESÍA</b> para renovarla al instante.</p>`,
    });
  }
  return { expired };
}
