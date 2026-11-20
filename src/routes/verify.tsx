import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Loader2, MailCheck } from "lucide-react";
import { Logo } from "@/components/vip/logo";
import { useApp } from "@/lib/store";
import { sendVerificationCode, verifyEmailCode } from "@/lib/auth.functions";

export const Route = createFileRoute("/verify")({
  ssr: false,
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Verifica tu correo | APUESTAVIP" },
      {
        name: "description",
        content: "Introduce el código de 6 dígitos que enviamos a tu correo para activar tu cuenta.",
      },
      { property: "og:title", content: "Verifica tu correo | APUESTAVIP" },
      { property: "og:description", content: "Confirma tu cuenta APUESTAVIP en un paso." },
    ],
  }),
  component: VerifyPage,
});

function VerifyPage() {
  const { user, authReady, emailVerified, refresh } = useApp();
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (!authReady) return;
    if (!user) void navigate({ to: "/auth", search: { redirect: "/verify" }, replace: true });
    else if (emailVerified) void navigate({ to: "/", replace: true });
  }, [authReady, user, emailVerified, navigate]);

  useEffect(() => {
    if (!user || sent) return;
    setSent(true);
    void sendVerificationCode().catch(() => undefined);
  }, [user, sent]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await verifyEmailCode({ data: { code } });
      refresh();
      toast.success("Correo verificado. ¡Bienvenido!");
      void navigate({ to: "/" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo verificar");
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    try {
      await sendVerificationCode();
      toast.success("Te enviamos un código nuevo");
    } catch {
      toast.error("No se pudo enviar el código");
    }
  }

  return (
    <div className="px-4 pb-10 pt-8">
      <div className="flex justify-center">
        <Logo />
      </div>
      <div className="surface-card mx-auto mt-6 max-w-sm rounded-xl p-5 text-center">
        <MailCheck className="mx-auto size-9 text-gold" />
        <h1 className="mt-3 font-display text-lg font-bold">VERIFICA TU CORREO</h1>
        <p className="mt-1 text-xs text-muted-foreground">
          Enviamos un código de 6 dígitos a <b>{user?.email}</b>. Caduca en 20 minutos.
        </p>
        <form onSubmit={submit} className="mt-4 space-y-3">
          <input
            inputMode="numeric"
            autoFocus
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            placeholder="000000"
            className="w-full rounded-md border border-border bg-elevated px-3 py-3 text-center font-display text-2xl tracking-[0.5em] outline-none focus:border-gold"
          />
          <button
            disabled={busy || code.length !== 6}
            className="gold-gradient flex w-full items-center justify-center gap-2 rounded-lg py-3 font-display text-sm font-bold text-primary-foreground disabled:opacity-60"
          >
            {busy && <Loader2 className="size-4 animate-spin" />} CONFIRMAR
          </button>
        </form>
        <button onClick={resend} className="mt-3 text-[11px] text-gold underline">
          Reenviar código
        </button>
      </div>
    </div>
  );
}
