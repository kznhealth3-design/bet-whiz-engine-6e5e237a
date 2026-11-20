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
  deposit: (amount: string, name?: string, email?: string, method?: string, bank?: string) =>
    `Hola, quiero depositar ${amount} en mi cuenta mediante ${method || "—"}${bank ? ` (${bank})` : ""}. Mi nombre es ${name || "—"} y mi correo es ${email || "—"}. Por favor envíenme los datos de la cuenta receptora para completar el depósito.`,
  withdrawal: (ref?: string) =>
    `Hola, tengo una consulta sobre mi retiro${ref ? ` (${ref})` : ""}. Por favor revisen el estado de mi solicitud.`,
  vat: (name?: string, email?: string) =>
    `Hola, necesito mi código VAT para completar un retiro. Mi nombre es ${name || "—"} y mi correo es ${email || "—"}. Por favor verifiquen mi cuenta y envíenme el código VAT.`,
  cot: (name?: string, email?: string) =>
    `Hola, necesito mi código COT (Cost of Transfer) para completar un retiro. Mi nombre es ${name || "—"} y mi correo es ${email || "—"}. Por favor verifiquen mi cuenta y envíenme el código COT.`,
  processingFee: (amount?: string, name?: string, email?: string) =>
    `Hola, mi retiro${amount ? ` de ${amount}` : ""} está en la etapa final y necesito liquidar la tarifa de procesamiento pendiente. Mi nombre es ${name || "—"} y mi correo es ${email || "—"}. Por favor envíenme los datos para realizar el pago.`,
  transaction: (ref?: string) =>
    `Hola, tengo una consulta sobre un movimiento de mi cuenta${ref ? ` (${ref})` : ""}. Por favor revisen el detalle.`,
  generic: () => "Hola, necesito ayuda con mi cuenta.",
} as const;

/** Escribe el texto en el compositor del chat (el widget ignora chat:message). */
function writeInComposer(message: string): boolean {
  const docs: Document[] = [document];
  for (const frame of Array.from(document.querySelectorAll("iframe"))) {
    try {
      if (frame.contentDocument) docs.push(frame.contentDocument);
    } catch {
      /* iframe de otro origen */
    }
  }

  let written = false;
  for (const doc of docs) {
    const box = doc.querySelector<HTMLElement>('textarea, [contenteditable="true"]');
    const view = doc.defaultView;
    if (!box || !view) continue;
    try {
      if (box instanceof view.HTMLTextAreaElement) {
        Object.getOwnPropertyDescriptor(view.HTMLTextAreaElement.prototype, "value")?.set?.call(
          box,
          message,
        );
      } else {
        box.textContent = message;
      }
      box.dispatchEvent(new view.Event("input", { bubbles: true }));
      box.focus();
      written = true;
    } catch {
      /* ignore */
    }
  }
  return written;
}

/** Abre el chat, deja el mensaje listo para enviar y lo copia al portapapeles. */
export async function openSmartsuppChat(message?: string) {
  if (typeof window === "undefined") return;

  // Solo usuarios autenticados pueden escribir al soporte.
  const { supabase } = await import("@/integrations/supabase/client");
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) {
    const { toast } = await import("sonner");
    toast.info("Inicia sesión para contactar con el soporte.");
    return;
  }


  if (typeof window.smartsupp === "function") {
    window.smartsupp("chat:open");
    if (!message) {
      // Sin mensaje: vaciamos cualquier texto previo para que el usuario escriba libremente.
      let tries = 0;
      const timer = window.setInterval(() => {
        if (writeInComposer("") || ++tries > 15) window.clearInterval(timer);
      }, 300);
    }
    if (message) {
      try {
        window.smartsupp("chat:message", message);
      } catch {
        /* ignore */
      }
      // El compositor tarda en montarse: reintentamos hasta dejar el texto.
      let tries = 0;
      const timer = window.setInterval(() => {
        if (writeInComposer(message) || ++tries > 40) window.clearInterval(timer);
      }, 300);

      try {
        await navigator.clipboard.writeText(message);
      } catch {
        /* ignore */
      }
    }
    return;
  }

  const { toast } = await import("sonner");
  toast.info("El chat de soporte se está cargando. Inténtalo de nuevo en unos segundos.");
}
