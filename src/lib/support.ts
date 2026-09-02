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
export function openSmartsuppChat(message?: string) {
  if (typeof window === "undefined") return;

  const api = () => (typeof window.smartsupp === "function" ? window.smartsupp : null);

  /** Intenta escribir el texto en el compositor del widget (varias APIs + DOM). */
  const prefill = (): boolean => {
    const sp = api();
    if (!sp || !message) return false;
    for (const cmd of ["chat:setInputText", "chat:inputText", "chat:setText", "chat:input"]) {
      try {
        sp(cmd, message);
      } catch {
        /* ignore */
      }
    }
    // Algunos temas del widget se renderizan en el mismo documento.
    try {
      const box = document.querySelector<HTMLTextAreaElement | HTMLInputElement>(
        "#smartsupp-widget-container textarea, #chat-application textarea, textarea[data-testid='chatInput']",
      );
      if (box && !box.value) {
        const proto =
          box instanceof HTMLTextAreaElement
            ? window.HTMLTextAreaElement.prototype
            : window.HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(box, message);
        box.dispatchEvent(new Event("input", { bubbles: true }));
        box.focus();
        return true;
      }
    } catch {
      /* ignore */
    }
    return false;
  };

  const open = (): boolean => {
    const sp = api();
    if (!sp) return false;
    sp("chat:open");
    if (message) {
      prefill();
      for (const delay of [200, 600, 1200, 2000]) setTimeout(prefill, delay);
      // Red de seguridad: si el widget no permite prellenar, dejamos el mensaje
      // en la conversación para que el soporte lo reciba igualmente.
      setTimeout(() => {
        const box = document.querySelector<HTMLTextAreaElement>(
          "#smartsupp-widget-container textarea, #chat-application textarea, textarea[data-testid='chatInput']",
        );
        if (box?.value) return;
        try {
          api()?.("chat:message", message);
        } catch {
          /* ignore */
        }
      }, 2600);
    }
    return true;
  };

  if (open()) return;

  let tries = 0;
  const timer = setInterval(() => {
    if (open() || ++tries > 40) clearInterval(timer);
  }, 200);
}
