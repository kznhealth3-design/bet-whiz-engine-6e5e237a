import { toast } from "sonner";

export const SMARTSUPP_KEY = "7b932a8bed2f50759e55f57706dfc4a98b5e13e4";

declare global {
  interface Window {
    smartsupp?: (...args: unknown[]) => void;
    smartsuppKey?: string;
  }
}

export function openSmartsuppChat() {
  if (typeof window === "undefined") return;

  if (typeof window.smartsupp === "function") {
    window.smartsupp("chat:open");
    return;
  }

  toast.info("El chat de soporte se está cargando. Inténtalo de nuevo en unos segundos.");
}

export const SMARTSUPP_LOADER_SCRIPT = `
var _smartsupp = _smartsupp || {};
_smartsupp.key = '${SMARTSUPP_KEY}';
window.smartsupp || (function (d) {
  var s, c, o = smartsupp = function () { o._.push(arguments); }; o._ = [];
  s = d.getElementsByTagName('script')[0]; c = d.createElement('script');
  c.type = 'text/javascript'; c.charset = 'utf-8'; c.async = true;
  c.src = 'https://www.smartsuppchat.com/loader.js?'; s.parentNode.insertBefore(c, s);
})(document);
`;
