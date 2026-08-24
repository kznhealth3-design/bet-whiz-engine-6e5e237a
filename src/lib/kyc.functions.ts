import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type KycRow = {
  id: string;
  user_id: string;
  full_name: string;
  doc_type: string;
  doc_id: string;
  status: string;
  admin_note: string | null;
  created_at: string;
  decided_at: string | null;
};

/** Última solicitud de verificación de identidad del usuario. */
export const getMyKyc = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("kyc_requests")
      .select("*")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    return (data as KycRow | null) ?? null;
  });

export const submitKyc = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { fullName: string; docType: string; docId: string }) => {
    if (d.fullName.trim().length < 3) throw new Error("Escribe tu nombre completo");
    if (d.docId.trim().length < 5) throw new Error("Número de documento inválido");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("submit_kyc", {
      _full_name: data.fullName.trim(),
      _doc_type: data.docType,
      _doc_id: data.docId.trim(),
    });
    if (error) throw new Error(error.message);
    const { notifyUser } = await import("./email.server");
    await notifyUser(context.userId, {
      title: "Verificación de identidad recibida",
      body: "Recibimos tus datos. El equipo revisará tu verificación en un máximo de 24 horas.",
      kind: "verificacion",
      html: `<p>Recibimos tus datos de <b>verificación de identidad</b>.</p><p>El equipo la revisará en un máximo de 24 horas y te avisaremos por correo y en la app.</p>`,
    });
    return { ok: true };
  });
