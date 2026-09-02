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
  deposit: (amount: string) =>
    `Hola, quiero depositar ${amount} en mi cuenta. Por favor envíenme los datos de la cuenta receptora para completar el depósito.`,
  withdrawal: (ref?: string) =>
    `Hola, tengo una consulta sobre mi retiro${ref ? ` (${ref})` : ""}. Por favor revisen el estado de mi solicitud.`,
  transaction: (ref?: string) =>
    `Hola, tengo una consulta sobre un movimiento de mi cuenta${ref ? ` (${ref})` : ""}. Por favor revisen el detalle.`,
  generic: () => "Hola, necesito ayuda con mi cuenta.",
} as const;

/** Abre el chat de soporte y deja el mensaje enviado automáticamente. */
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

  // Enviar el mensaje en nombre del visitante. La sesión de chat tarda un
  // instante en quedar lista tras abrir el widget, así que reintentamos
  // varias veces hasta que el mensaje quede cargado en el chat.
  const send = () => {
    try {
      sp("chat:message", message);
    } catch {
      /* ignore */
    }
  };
  send();
  for (const delay of [800, 1600, 2600, 4000, 6000]) {
    setTimeout(send, delay);
  }

  // Copia de seguridad: el texto también queda en el portapapeles.
  try {
    await navigator.clipboard.writeText(message);
  } catch {
    /* ignore */
  }
}
