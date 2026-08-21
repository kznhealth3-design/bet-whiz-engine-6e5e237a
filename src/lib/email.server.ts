/**
 * Envío de correos (Resend) + bandeja de notificaciones en la app.
 * Server-only: nunca importar desde componentes.
 */

export const BRAND = "APUESTAVIP";
export const BRAND_DOMAIN = "apuestavip.site";
const FROM = `APUESTAVIP <no-reply@apuestavip.site>`;

function layout(title: string, bodyHtml: string) {
  return `<!doctype html><html lang="es"><body style="margin:0;background:#0d0d0c;font-family:Inter,Arial,sans-serif;color:#f5f2ea">
  <div style="max-width:560px;margin:0 auto;padding:28px 20px">
    <div style="text-align:center;margin-bottom:22px">
      <span style="font-size:24px;font-weight:800;letter-spacing:1px;color:#d4af37">APUESTA</span><span style="font-size:24px;font-weight:800;letter-spacing:1px;color:#f5f2ea">VIP</span>
      <div style="font-size:9px;letter-spacing:4px;color:#8b8778;margin-top:4px">APUESTAS DE ÉLITE</div>
    </div>
    <div style="background:#16150f;border:1px solid #2a2820;border-radius:14px;padding:22px">
      <h1 style="margin:0 0 12px;font-size:18px;color:#d4af37">${title}</h1>
      <div style="font-size:14px;line-height:1.6;color:#ddd8c8">${bodyHtml}</div>
    </div>
    <p style="margin-top:18px;font-size:11px;color:#7d7a6d;text-align:center">
      ${BRAND} · ${BRAND_DOMAIN}<br/>Juega con responsabilidad. Prohibido para menores de 18 años.
    </p>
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
        text: `${title}\n\n${toText(bodyHtml)}\n\n${BRAND} · ${BRAND_DOMAIN}`,
        // Cabeceras transaccionales: evitan la pestaña "Promociones" de Gmail.
        headers: {
          "X-Entity-Ref-ID": crypto.randomUUID(),
          "X-Priority": "1",
          "Auto-Submitted": "auto-generated",
          "List-Unsubscribe": `<mailto:soporte@${BRAND_DOMAIN}?subject=unsubscribe>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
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

/** Crea la notificación en la app y manda el mismo aviso por correo. */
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
  const to = await emailOf(userId);
  if (to) await sendEmail(to, opts.title, opts.title, opts.html ?? `<p>${opts.body}</p>`);
}
