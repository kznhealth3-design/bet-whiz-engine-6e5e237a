/**
 * Envío de correos (Resend) + bandeja de notificaciones en la app.
 * Server-only: nunca importar desde componentes.
 */

export const BRAND = "APUESTAVIP";
export const BRAND_DOMAIN = "apuestavip.site";
const FROM = `APUESTAVIP <no-reply@apuestavip.site>`;

type ReceiptStatus = "pending" | "completed" | "rejected" | "cancelled";

/** Cabecera de estado consistente para comprobantes enviados por correo. */
export function receiptStatusHtml(status: ReceiptStatus, message: string) {
  const ui = {
    pending: { label: "PENDIENTE", color: "#d97706", background: "#fff7ed" },
    completed: { label: "COMPLETADO", color: "#15803d", background: "#f0fdf4" },
    rejected: { label: "RECHAZADO", color: "#b91c1c", background: "#fef2f2" },
    cancelled: { label: "CANCELADO", color: "#b91c1c", background: "#fef2f2" },
  }[status];
  return `<div style="border:1px solid ${ui.color};background:${ui.background};padding:16px;text-align:center">
    <div style="font-size:18px;font-weight:800;color:#1a1a1a">APUESTAVIP</div>
    <div style="margin-top:10px;font-size:13px;font-weight:800;color:${ui.color}">${ui.label}</div>
    <p style="margin:10px 0 0;color:#1a1a1a">${message}</p>
  </div>`;
}

function layout(title: string, bodyHtml: string) {
  // Estilo sobrio tipo mensaje personal: sin banners, sin pie de boletín.
  // Cuanto menos "campaña" parezca, más probable es que llegue a Principal.
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${title}</title></head>
  <body style="margin:0;background:#ffffff;font-family:Arial,Helvetica,sans-serif;color:#1a1a1a">
  <div style="max-width:560px;margin:0 auto;padding:20px">
    <div style="font-size:14px;line-height:1.6;color:#1a1a1a">${bodyHtml}</div>
    <p style="margin-top:20px;font-size:14px;line-height:1.6;color:#1a1a1a">
      Si necesitas ayuda, responde a este mensaje.
    </p>
    <p style="margin-top:6px;font-size:14px;line-height:1.6;color:#1a1a1a">Equipo de soporte</p>
  </div></body></html>`;
}



/** Texto plano derivado del HTML: mejora la entrega en la bandeja principal. */
function toText(html: string) {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function sendEmail(to: string, subject: string, title: string, bodyHtml: string) {
  const key = process.env["RESEND_API_KEY"];
  if (!key || !to) return { ok: false };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: FROM,
        to: [to],
        reply_to: `soporte@${BRAND_DOMAIN}`,
        subject,
        html: layout(title, bodyHtml),
        text: `${toText(bodyHtml)}\n\nSi necesitas ayuda, responde a este mensaje.\nEquipo de soporte`,
        // Nada de cabeceras de envío masivo/automático: List-Unsubscribe, Precedence: bulk
        // o Auto-Submitted empujan el correo a "Promociones" en Gmail.
        headers: {
          "X-Entity-Ref-ID": crypto.randomUUID(),
          "Content-Language": "es",
        },


      }),
    });
    if (!res.ok) {
      console.error("resend error", res.status, await res.text());
      return { ok: false };
    }
    return { ok: true };
  } catch (e) {
    console.error("resend exception", e);
    return { ok: false };
  }
}

async function emailOf(userId: string): Promise<string | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: profile } = await supabaseAdmin
    .from("profiles")
    .select("email")
    .eq("id", userId)
    .maybeSingle();
  if (profile?.email) return profile.email;
  const { data } = await supabaseAdmin.auth.admin.getUserById(userId);
  return data.user?.email ?? null;
}

/** Crea la notificación en la app y manda el mismo aviso por correo si está activado. */
export async function notifyUser(
  userId: string,
  opts: { title: string; body: string; html?: string; kind?: string; email?: boolean },
) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.from("notifications").insert({
    user_id: userId,
    title: opts.title,
    body: opts.body,
    kind: opts.kind ?? "general",
  });
  if (opts.email === false) return;
  const { data: profile, error: profileError } = await supabaseAdmin
    .from("profiles")
    .select("email, email_notifications, deactivated_at")
    .eq("id", userId)
    .maybeSingle();
  // Las cuentas desactivadas por inactividad no reciben correos.
  if (!profileError && (profile as { deactivated_at?: string | null } | null)?.deactivated_at) return;
  // Si un despliegue antiguo aún no tiene la preferencia, conservar el envío normal.
  if (!profileError && profile?.email_notifications === false) return;
  const to = profile?.email ?? (await emailOf(userId));
  if (to) await sendEmail(to, opts.title, opts.title, opts.html ?? `<p>${opts.body}</p>`);
}
