import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Genera y envía un código de 6 dígitos al correo del usuario recién registrado. */
export const sendVerificationCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { sendEmail } = await import("./email.server");
    const code = String(Math.floor(100000 + Math.random() * 900000));
    await supabaseAdmin.from("email_verifications").upsert({
      user_id: context.userId,
      code,
      attempts: 0,
      expires_at: new Date(Date.now() + 20 * 60_000).toISOString(),
    });
    const email = context.claims?.email as string | undefined;
    if (email) {
      await sendEmail(
        email,
        `Tu código de verificación: ${code}`,
        "Verifica tu correo",
        `<p>Usa este código para confirmar tu cuenta APUESTAVIP:</p>
         <p style="font-size:30px;letter-spacing:8px;font-weight:800;color:#d4af37">${code}</p>
         <p>El código caduca en 20 minutos. Si no fuiste tú, ignora este mensaje.</p>`,
      );
    }
    return { ok: true };
  });

/** Valida el código, marca el correo verificado y dispara los correos de bienvenida. */
export const verifyEmailCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { code: string }) => {
    if (!/^\d{6}$/.test(d.code?.trim() ?? "")) throw new Error("El código debe tener 6 dígitos");
    return { code: d.code.trim() };
  })
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { notifyUser } = await import("./email.server");
    const { data: row } = await supabaseAdmin
      .from("email_verifications")
      .select("*")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!row) throw new Error("Solicita un código nuevo");
    if (new Date(row.expires_at).getTime() < Date.now()) throw new Error("El código caducó");
    if (row.attempts >= 8) throw new Error("Demasiados intentos, solicita un código nuevo");
    if (row.code !== data.code) {
      await supabaseAdmin
        .from("email_verifications")
        .update({ attempts: row.attempts + 1 })
        .eq("user_id", context.userId);
      throw new Error("Código incorrecto");
    }
    await supabaseAdmin.from("email_verifications").delete().eq("user_id", context.userId);
    await supabaseAdmin
      .from("profiles")
      .update({ email_verified: true })
      .eq("id", context.userId);

    await notifyUser(context.userId, {
      title: "¡Bienvenido a APUESTAVIP!",
      body: "Tu cuenta está verificada. Ya puedes apostar en simples y combinadas.",
      kind: "bienvenida",
      html: `<p>Tu cuenta ya está verificada y lista.</p>
        <ul><li>Apuestas simples y combinadas en más de 80 países</li>
        <li>Resultados y liquidación automática</li>
        <li>Retiros a tu banco local</li></ul>
        <p>¡Mucha suerte!</p>`,
    });
    const { moneyFor } = await import("./money.server");
    const { MEMBERSHIP_PLANS } = await import("./vip");
    const fx = await moneyFor(context.userId);
    const planPrice = fx.fmt(MEMBERSHIP_PLANS[0]!.price);
    await notifyUser(context.userId, {
      title: "Activa tu membresía VIP",
      body: `Tu membresía está pendiente. Actívala desde ${planPrice} para recibir los pronósticos VIP.`,
      kind: "membresia",
      html: `<p>Tu membresía aparece como <b>pendiente</b>.</p>
        <p>Actívala desde <b>${planPrice}</b> y obtén acceso a los pronósticos VIP, al grupo privado de Telegram y a la atención prioritaria.</p>
        <p>Recuerda que el <b>seguro de apuestas es obligatorio</b> para operar con retiros garantizados.</p>`,
    });
    return { ok: true };
  });

export const registerConsent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("profiles")
      .update({ terms_accepted_at: new Date().toISOString() })
      .eq("id", context.userId);
    return { ok: true };
  });
