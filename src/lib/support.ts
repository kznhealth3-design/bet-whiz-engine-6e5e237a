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

/** Abre el chat de soporte y deja el mensaje escrito, listo para enviar. */
export async function openSmartsuppChat(message?: string) {
  if (typeof window === "undefined") return;

  // El widget puede estar todavía cargando: esperamos a que la API responda.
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

  // Solo rellenamos el cuadro de texto: el usuario pulsa Enviar.
  const prefill = () => {
    try {
      sp("chat:setInputText", message);
    } catch {
      /* ignore */
    }
    // Respaldo: escribir directamente en el área de texto del widget.
    try {
      const doc =
        (document.querySelector<HTMLIFrameElement>("#smartsupp-widget-container iframe[title*='hat'], #smartsupp-widget-container iframe")
          ?.contentDocument) ?? null;
      const box = (doc ?? document).querySelector<HTMLTextAreaElement>(
        "textarea[data-testid='chatInput'], #smartsupp-widget-container textarea, textarea[placeholder]",
      );
      if (box && !box.value) {
        const setter = Object.getOwnPropertyDescriptor(
          window.HTMLTextAreaElement.prototype,
          "value",
        )?.set;
        setter?.call(box, message);
        box.dispatchEvent(new Event("input", { bubbles: true }));
      }
    } catch {
      /* iframe de otro origen */
    }
  };
  prefill();
  for (const delay of [500, 1200, 2200, 3500]) setTimeout(prefill, delay);

  // Copia de seguridad: el texto también queda en el portapapeles.
  try {
    await navigator.clipboard.writeText(message);
  } catch {
    /* ignore */
  }
}
