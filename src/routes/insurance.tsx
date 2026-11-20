import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  Check,
  Clock,
  RefreshCcw,
  Shield,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { activateInsurance } from "@/lib/betting.functions";
import { INSURANCE_PRICE } from "@/lib/vip";
import { InsufficientFundsDialog } from "@/components/vip/insufficient-funds-dialog";
import { useApp } from "@/lib/store";
import { money } from "@/lib/sports";
import { useFx } from "@/lib/fx";
import { INSURANCE_MAX_REFUND } from "@/lib/vip";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/insurance")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Seguro de apuestas VIPBET — protege tus boletos 1 año" },
      {
        name: "description",
        content:
          "Con el seguro de apuestas de VIPBET recuperas el stake de tu primer boleto perdido cada semana durante 12 meses. $250 al año.",
      },
      { property: "og:title", content: "Seguro de apuestas | VIPBET" },
      {
        property: "og:description",
        content: "Protege tus boletos: reembolso semanal del stake perdido durante 1 año por $250.",
      },
    ],
  }),
  component: InsurancePage,
});

const COVERAGE = (maxRefund: string) => [
  {
    Icon: RefreshCcw,
    title: "Reembolso siempre que pierdas",
    text: `Cada vez que pierdas un boleto te devolvemos el stake, con una cobertura de hasta ${maxRefund}.`,
  },
  {
    Icon: TrendingUp,
    title: "Combinadas protegidas",
    text: "Simples o combinadas: cualquier boleto perdido entra en la cobertura, sin límite de veces.",
  },
  {
    Icon: Clock,
    title: "Pago en 24 horas",
    text: "El reembolso entra directo a tu saldo, sin rollover ni requisitos de reapuesta.",
  },
  {
    Icon: ShieldCheck,
    title: "Cobertura de 12 meses",
    text: "Un solo pago anual. La cobertura arranca de inmediato y no se renueva automáticamente.",
  },
];

function InsurancePage() {
  const { insuranceActive, insuranceExpiresAt, balance, refresh, user } = useApp();
  const [busy, setBusy] = useState(false);
  const [noFunds, setNoFunds] = useState(false);
  const navigate = useNavigate();
  const { toLocal } = useFx();
  const price = toLocal(INSURANCE_PRICE);
  const maxRefund = money(toLocal(INSURANCE_MAX_REFUND));

  const activate = async () => {
    if (!user) {
      void navigate({ to: "/auth", search: { redirect: "/insurance" } });
      return;
    }
    if (balance < price) {
      setNoFunds(true);
      return;
    }
    setBusy(true);
    try {
      await activateInsurance();
      refresh();
      toast.success("¡Seguro de apuestas activado por 1 año!");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "No se pudo activar el seguro";
      if (/saldo|insuficien|funds/i.test(msg)) setNoFunds(true);
      else toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pb-6">
      <div className="relative overflow-hidden px-3 pt-3">
        <div className="gold-gradient absolute -left-16 -top-24 size-56 rounded-full opacity-20 blur-3xl" />
        <Link to="/" className="relative inline-flex items-center gap-1 text-xs text-muted-foreground">
          <ArrowLeft className="size-4" /> Volver
        </Link>

        <div className="surface-card relative mt-3 overflow-hidden rounded-2xl border border-gold/60 p-5">
          <div className="flex items-center gap-3">
            <span className="gold-gradient flex size-14 shrink-0 items-center justify-center rounded-2xl text-primary-foreground">
              <Shield className="size-8" />
            </span>
            <div className="min-w-0">
              <h1 className="font-display text-xl font-bold leading-tight">
                SEGURO DE <span className="text-gold">APUESTAS</span>
              </h1>
              <p className="text-xs text-muted-foreground">
                Te devolvemos el stake siempre que pierdas, hasta {maxRefund} al año.
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-end justify-between border-t border-border pt-4">
            <div>
              <p className="font-display text-3xl font-bold text-gold">{money(price)}</p>
              <p className="text-[11px] text-muted-foreground">pago único · 1 año de cobertura</p>
            </div>
            <span
              className={
                insuranceActive
                  ? "rounded-full bg-success px-3 py-1 text-[11px] font-bold text-success-foreground"
                  : "rounded-full bg-orange-500 px-3 py-1 text-[11px] font-bold text-white"
              }
            >
              {insuranceActive ? "ACTIVO" : "INACTIVO"}
            </span>
          </div>
          {insuranceActive && insuranceExpiresAt && (
            <p className="mt-2 text-[11px] text-muted-foreground">
              Cobertura vigente hasta el {new Date(insuranceExpiresAt).toLocaleDateString("es-ES")}
            </p>
          )}
        </div>
      </div>

      <h2 className="mt-5 px-3 font-display text-sm font-bold">QUÉ CUBRE</h2>
      <div className="mx-3 mt-2 space-y-2">
        {COVERAGE(maxRefund).map(({ Icon, title, text }) => (
          <div key={title} className="surface-card flex gap-3 rounded-xl p-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-elevated">
              <Icon className="size-5 text-gold" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold">{title}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{text}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="surface-card mx-3 mt-4 rounded-xl p-4">
        <p className="font-display text-sm font-bold">Cómo funciona</p>
        <ol className="mt-2 space-y-2 text-xs text-muted-foreground">
          <li>
            <span className="font-bold text-gold">1.</span> Activas el seguro con un pago único de{" "}
            {money(price)} descontado de tu saldo.
          </li>
          <li>
            <span className="font-bold text-gold">2.</span> Apuestas con normalidad; cada boleto
            elegible queda cubierto automáticamente.
          </li>
          <li>
            <span className="font-bold text-gold">3.</span> Cada vez que pierdas, el reembolso se
            acredita a tu saldo en menos de 24 horas, hasta {maxRefund} al año.
          </li>
        </ol>
        <p className="mt-3 border-t border-border pt-3 text-[10px] text-muted-foreground">
          Condiciones: reembolso ilimitado en número de boletos con un tope acumulado de {maxRefund}
          durante el año de cobertura; no aplica a apuestas liquidadas como anuladas ni a cashout
          anticipado.
        </p>
      </div>

      <div className="mx-3 mt-4 space-y-2">
        {["Sin rollover", "Sin renovación automática", "Cancelable en cualquier momento"].map((t) => (
          <p key={t} className="flex items-center gap-2 text-xs">
            <Check className="size-4 text-gold" /> {t}
          </p>
        ))}
      </div>

      <div className="mt-6 px-3">
        <Button
          onClick={() => void activate()}
          disabled={busy || insuranceActive}
          className="gold-gradient h-12 w-full font-display text-sm font-bold tracking-wide text-primary-foreground disabled:opacity-70"
        >
          {insuranceActive
            ? "SEGURO ACTIVO"
            : busy
              ? "ACTIVANDO…"
              : `ACTIVAR SEGURO · ${money(price)} / AÑO`}
        </Button>
        <p className="mt-2 text-center text-[10px] text-muted-foreground">
          Se descuenta de tu saldo disponible ({money(balance)}).
        </p>
      </div>

      <InsufficientFundsDialog
        open={noFunds}
        onOpenChange={setNoFunds}
        concept="el seguro de apuestas"
        price={price}
        balance={balance}
      />
    </div>
  );
}
