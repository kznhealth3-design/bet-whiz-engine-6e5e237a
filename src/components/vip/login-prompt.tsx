import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useRouterState } from "@tanstack/react-router";
import { X } from "lucide-react";
import { Logo } from "./logo";
import { useApp } from "@/lib/store";

const KEY = "apuestavip-login-prompt-dismissed";

/** Al entrar a la app se ofrece iniciar sesión, registrarse o explorar como invitado. */
export function LoginPrompt() {
  const { user, authReady } = useApp();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!authReady || user) return;
    if (pathname.startsWith("/auth") || pathname.startsWith("/verify")) return;
    if (sessionStorage.getItem(KEY) === "1") return;
    setOpen(true);
  }, [authReady, user, pathname]);

  if (!open || user) return null;

  function close() {
    sessionStorage.setItem(KEY, "1");
    setOpen(false);
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-4 sm:items-center">
      <div className="surface-card w-full max-w-sm rounded-2xl border border-gold/40 p-5">
        <div className="flex items-start justify-between">
          <Logo />
          <button aria-label="Cerrar" onClick={close} className="p-1 text-muted-foreground">
            <X className="size-4" />
          </button>
        </div>
        <h2 className="mt-4 font-display text-lg font-bold">ACCEDE A TU CUENTA</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Inicia sesión para apostar, depositar y recibir los pronósticos VIP. También puedes
          explorar la app sin cuenta.
        </p>
        <div className="mt-4 space-y-2">
          <Link
            to="/auth"
            search={{ redirect: pathname }}
            onClick={close}
            className="gold-gradient block rounded-lg py-3 text-center font-display text-sm font-bold text-primary-foreground"
          >
            INICIAR SESIÓN
          </Link>
          <Link
            to="/auth"
            search={{ redirect: pathname }}
            onClick={close}
            className="block rounded-lg border border-gold/60 py-3 text-center font-display text-sm font-bold text-gold"
          >
            CREAR CUENTA
          </Link>
          <button
            onClick={close}
            className="w-full rounded-lg border border-border py-3 text-sm text-muted-foreground"
          >
            Explorar sin iniciar sesión
          </button>
        </div>
      </div>
    </div>
  );
}
