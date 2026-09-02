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

  const prefill = () => {
    const sp = window.smartsupp;
    if (typeof sp !== "function") return false;
    try {
      sp("chat:setInputText", message);
    } catch {
      /* ignore */
    }
    try {
      const box = document.querySelector<HTMLTextAreaElement>(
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
      /* ignore */
    }
    return true;
  };

  // Abrimos el chat de inmediato, sin bloquear la interfaz.
  const open = () => {
    const sp = window.smartsupp;
    if (typeof sp !== "function") return false;
    sp("chat:open");
    if (message) {
      prefill();
      for (const delay of [300, 900, 1800]) setTimeout(prefill, delay);
    }
    return true;
  };

  if (open()) return;

  // El widget aún está cargando: reintentamos en segundo plano.
  let tries = 0;
  const timer = setInterval(() => {
    if (open() || ++tries > 30) clearInterval(timer);
  }, 200);
}
