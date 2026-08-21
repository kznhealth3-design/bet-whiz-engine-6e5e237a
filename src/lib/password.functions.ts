import { createServerFn } from "@tanstack/react-start";

/** Envía en español el correo de restablecimiento de contraseña (sin plantillas por defecto). */
export const sendPasswordResetEmail = createServerFn({ method: "POST" })
  .inputValidator((d: { email: string; redirectTo: string }) => {
    const email = (d?.email ?? "").trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("Correo no válido");
    return { email, redirectTo: d.redirectTo };
  })
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { sendEmail } = await import("./email.server");

    const { data: link, error } = await supabaseAdmin.auth.admin.generateLink({
      type: "recovery",
      email: data.email,
      options: { redirectTo: data.redirectTo },
    });
    // Nunca revelamos si la cuenta existe.
    if (error || !link?.properties?.action_link) return { ok: true };

    await sendEmail(
      data.email,
      "Restablece tu contraseña de APUESTAVIP",
      "Restablece tu contraseña",
      `<p>Hola,</p>
       <p>Recibimos una solicitud para restablecer la contraseña de tu cuenta APUESTAVIP.</p>
       <p><a href="${link.properties.action_link}">Pulsa aquí para crear una contraseña nueva</a></p>
       <p>El enlace caduca en 60 minutos. Si no solicitaste este cambio, puedes ignorar este mensaje: tu contraseña actual seguirá siendo válida.</p>
       <p>Gracias,<br/>Equipo de soporte de APUESTAVIP</p>`,
    );
    return { ok: true };
  });
