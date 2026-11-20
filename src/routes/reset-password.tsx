import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/vip/logo";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Restablecer contraseña | APUESTAVIP" },
      {
        name: "description",
        content: "Crea una contraseña nueva para tu cuenta APUESTAVIP desde el enlace de tu correo.",
      },
      { property: "og:title", content: "Restablecer contraseña | APUESTAVIP" },
      { property: "og:description", content: "Recupera el acceso a tu cuenta APUESTAVIP." },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setReady(!!data.session));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      toast.success("Contraseña actualizada");
      void navigate({ to: "/" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo actualizar");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="px-4 pb-10 pt-8">
      <div className="flex justify-center">
        <Logo />
      </div>
      <div className="surface-card mx-auto mt-6 max-w-sm rounded-xl p-5">
        <h1 className="font-display text-lg font-bold">NUEVA CONTRASEÑA</h1>
        {!ready ? (
          <p className="mt-2 text-xs text-muted-foreground">
            Abre el enlace que te enviamos por correo para poder cambiar tu contraseña.
          </p>
        ) : (
          <form onSubmit={submit} className="mt-3 space-y-3">
            <label className="block">
              <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                Contraseña nueva
              </span>
              <div className="relative mt-1">
                <input
                  type={show ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="••••••••"
                  className="w-full rounded-md border border-border bg-elevated px-3 py-2.5 pr-10 text-sm outline-none focus:border-gold"
                />
                <button
                  type="button"
                  aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}
                  onClick={() => setShow((s) => !s)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground"
                >
                  {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </label>
            <button
              disabled={busy}
              className="gold-gradient flex w-full items-center justify-center gap-2 rounded-lg py-3 font-display text-sm font-bold text-primary-foreground disabled:opacity-60"
            >
              {busy && <Loader2 className="size-4 animate-spin" />} GUARDAR
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
