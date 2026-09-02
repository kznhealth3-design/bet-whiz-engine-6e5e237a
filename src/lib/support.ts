declare global {
  interface Window {
    smartsupp?: (...args: unknown[]) => void;
    smartsuppKey?: string;
  }
}

/** Mensajes listos para enviar al soporte según el contexto. */
export const SUPPORT_MESSAGES = {
  membership: (price: string) =>
    `Hola, quiero activar mi membresía VIP (${price}). Por favor envíenme los datos de la cuenta para realizar el pago.`,
  insurance: (price: string) =>
    `Hola, quiero activar el Seguro de Apuestas (${price}). Por favor envíenme los datos de la cuenta para realizar el pago.`,
  deposit: (amount: string, name?: string, email?: string) =>
    `Hola, quiero depositar ${amount} en mi cuenta. Mi nombre es ${name || "—"} y mi correo es ${email || "—"}. Por favor envíenme los datos de la cuenta receptora para completar el depósito.`,
  withdrawal: (ref?: string) =>
    `Hola, tengo una consulta sobre mi retiro${ref ? ` (${ref})` : ""}. Por favor revisen el estado de mi solicitud.`,
  vat: (name?: string, email?: string) =>
    `Hola, necesito mi código VAT para completar un retiro. Mi nombre es ${name || "—"} y mi correo es ${email || "—"}. Por favor verifiquen mi cuenta y envíenme el código VAT.`,
  cot: (name?: string, email?: string) =>
    `Hola, necesito mi código COT (Cost of Transfer) para completar un retiro. Mi nombre es ${name || "—"} y mi correo es ${email || "—"}. Por favor verifiquen mi cuenta y envíenme el código COT.`,
  transaction: (ref?: string) =>
    `Hola, tengo una consulta sobre un movimiento de mi cuenta${ref ? ` (${ref})` : ""}. Por favor revisen el detalle.`,
  generic: () => "Hola, necesito ayuda con mi cuenta.",
} as const;

/** Abre el chat de soporte usando la API estable que funcionaba anteriormente. */
export async function openSmartsuppChat(message?: string) {
  if (typeof window === "undefined") return;

  const ready = await new Promise<boolean>((resolve) => {
    let tries = 0;
    const check = () => {
      if (typeof window.smartsupp === "function") return resolve(true);
      if (++tries > 40) return resolve(false);
      setTimeout(check, 250);
    };
    check();
  });

  if (!ready || typeof window.smartsupp !== "function") {
    const { toast } = await import("sonner");
    toast.info("El chat de soporte se está cargando. Inténtalo de nuevo en unos segundos.");
    return;
  }

  const sp = window.smartsupp;
  sp("chat:open");
  if (!message) return;

  // Restore the supported command that was used before the prefill regression.
  setTimeout(() => {
    try {
      sp("chat:message", message);
    } catch {
      /* ignore */
    }
  }, 800);
}
