declare global {
  interface Window {
    smartsupp?: (...args: unknown[]) => void;
    smartsuppKey?: string;
  }
}

export async function openSmartsuppChat() {
  if (typeof window === "undefined") return;

  if (typeof window.smartsupp === "function") {
    window.smartsupp("chat:open");
    return;
  }

  const { toast } = await import("sonner");
  toast.info("El chat de soporte se está cargando. Inténtalo de nuevo en unos segundos.");
}
