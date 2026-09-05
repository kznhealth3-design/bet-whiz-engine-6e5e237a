import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, BadgeCheck, Check, Crown, Lock, Send, Sparkles, Trophy } from "lucide-react";
import { toast } from "sonner";
import { activateMembership } from "@/lib/betting.functions";
import { BOLIVIA_PLAN_PRICES, isBolivia, MEMBERSHIP_PLANS, TELEGRAM_VIP_URL, type PlanKey } from "@/lib/vip";
import { InsufficientFundsDialog } from "@/components/vip/insufficient-funds-dialog";
import { useApp } from "@/lib/store";
import { money } from "@/lib/sports";
import { useFx } from "@/lib/fx";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/membership")({
  head: () => ({
    meta: [
      { title: "Activa tu membresía VIP | VIPBET" },
      {
        name: "description",
        content:
          "Activa tu membresía VIPBET por $100 y accede a los pronósticos VIP, el grupo privado de Telegram y beneficios exclusivos durante 30 días.",
      },
      { property: "og:title", content: "Membresía VIP | VIPBET" },
      {
        property: "og:description",
        content: "Sin membresía activa no recibes los pronósticos VIP ni el acceso al grupo privado.",
      },
    ],
  }),
  component: MembershipPage,
});

const REASONS = [
  {
    Icon: Trophy,
    title: "Pronósticos VIP diarios",
    text: "De 3 a 6 selecciones analizadas por nuestro equipo, con cuota, stake sugerido y hora de envío.",
  },
  {
    Icon: Send,
    title: "Grupo privado de Telegram",
    text: "El acceso al canal VIP se valida contra tu membresía. Sin activarla, tu solicitud es rechazada.",
  },
  {
    Icon: Sparkles,
    title: "Cuotas mejoradas y cashout",
    text: "Boost en eventos seleccionados y cashout instantáneo sin comisión para miembros activos.",
  },
  {
    Icon: BadgeCheck,
    title: "Retiros prioritarios",
    text: "Tus retiros se procesan en menos de 2 horas frente a las 24-48 h de una cuenta estándar.",
  },
];

function MembershipPage() {
  const { membershipActive, membershipExpiresAt, balance, refresh, user, plan, country } = useApp();
  const [busy, setBusy] = useState(false);
  const [noFunds, setNoFunds] = useState(false);
  const [selected, setSelected] = useState<PlanKey>(plan.key);
  const navigate = useNavigate();
  const chosen = MEMBERSHIP_PLANS.find((p) => p.key === selected) ?? MEMBERSHIP_PLANS[0]!;
  const { toLocal } = useFx();
  /** Precio del plan en la moneda de la cuenta. Bolivia: precios fijos en Bs. */
  const priceOf = (planKey: PlanKey, usd: number) =>
    isBolivia(country) ? BOLIVIA_PLAN_PRICES[planKey] : toLocal(usd);

  useEffect(() => setSelected(plan.key), [plan.key]);

  const activate = async () => {
    if (!user) {
      void navigate({ to: "/auth", search: { redirect: "/membership" } });
      return;
    }
    if (balance < priceOf(chosen.key, chosen.price)) {
      setNoFunds(true);
      return;
    }
    setBusy(true);
    try {
      await activateMembership({ data: { plan: selected } });
      refresh();
      toast.success("¡Membresía VIP activada!");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "No se pudo activar la membresía";
      if (/saldo|insuficien|funds/i.test(msg)) setNoFunds(true);
      else toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pb-6">
      <div className="relative overflow-hidden">
        <div className="gold-gradient absolute -right-16 -top-20 size-56 rounded-full opacity-25 blur-3xl" />
        <div className="relative px-3 pt-3">
          <Link
            to="/"
            className="inline-flex items-center gap-1 text-xs text-muted-foreground"
            aria-label="Volver al inicio"
          >
            <ArrowLeft className="size-4" /> Volver
          </Link>

          <div className="surface-card mt-3 rounded-2xl border border-gold/60 p-5 text-center">
            <span className="gold-gradient mx-auto flex size-16 items-center justify-center rounded-full text-primary-foreground">
              <Crown className="size-9" />
            </span>
            <h1 className="mt-3 font-display text-2xl font-bold tracking-wide">
              MEMBRESÍA <span className="text-gold">VIP</span>
            </h1>
            <p className="mt-1 text-xs text-muted-foreground">
              Acceso completo a los pronósticos y beneficios exclusivos de VIPBET.
            </p>
            <p className="mt-4 font-display text-4xl font-bold text-gold">
              {money(priceOf(chosen.key, chosen.price))}
              <span className="ml-1 font-sans text-xs font-normal text-muted-foreground">
                / {chosen.days} días · {chosen.label}
              </span>
            </p>
            <span
              className={
                membershipActive
                  ? "mt-3 inline-block rounded-full bg-success px-3 py-1 text-[11px] font-bold text-success-foreground"
                  : "mt-3 inline-block rounded-full bg-live/20 px-3 py-1 text-[11px] font-bold text-live"
              }
            >
              {membershipActive ? "MEMBRESÍA ACTIVA" : "MEMBRESÍA PENDIENTE"}
            </span>
            {membershipActive && membershipExpiresAt && (
              <p className="mt-2 text-[11px] text-muted-foreground">
                Vence el {new Date(membershipExpiresAt).toLocaleDateString("es-ES")}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="mx-3 mt-4 rounded-2xl border border-live/40 bg-live/10 p-4">
        <p className="flex items-center gap-2 font-display text-sm font-bold text-live">
          <Lock className="size-4" /> SIN MEMBRESÍA ACTIVA NO RECIBES
        </p>
        <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
          <li>• Los pronósticos VIP diarios enviados por nuestros analistas.</li>
          <li>• La entrada al grupo privado de Telegram (acceso denegado).</li>
          <li>• Las cuotas mejoradas, el cashout sin comisión ni los retiros prioritarios.</li>
        </ul>
      </div>

      <h2 className="mt-5 px-3 font-display text-sm font-bold">¿POR QUÉ ACTIVARLA?</h2>
      <div className="mx-3 mt-2 space-y-2">
        {REASONS.map(({ Icon, title, text }) => (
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

      <h2 className="mt-5 px-3 font-display text-sm font-bold">ELIGE TU PLAN</h2>
      <div className="mx-3 mt-2 space-y-2">
        {MEMBERSHIP_PLANS.map((p) => (
          <button
            type="button"
            key={p.key}
            onClick={() => setSelected(p.key)}
            disabled={membershipActive}
            className={
              "flex w-full items-center gap-3 rounded-xl border p-3 text-left " +
              (selected === p.key ? "border-gold bg-gold/10" : "border-border bg-elevated")
            }
          >
            <span
              className={
                "size-4 shrink-0 rounded-full border " +
                (selected === p.key ? "border-gold bg-gold" : "border-muted-foreground")
              }
            />
            <span className="min-w-0 flex-1">
              <span className="block font-display text-sm font-bold">
                {p.label} · {p.days} días
              </span>
              <span className="block text-[11px] text-muted-foreground">{p.tagline}</span>
            </span>
            <span className="font-display text-sm font-bold text-gold">{money(priceOf(p.key, p.price))}</span>
          </button>
        ))}
      </div>

      <div className="surface-card mx-3 mt-4 rounded-xl p-4">
        <p className="font-display text-sm font-bold">Incluye</p>
        <ul className="mt-2 space-y-2 text-xs">
          {[
            `Pronósticos VIP ilimitados durante ${chosen.days} días`,
            "Acceso al canal privado de Telegram",
            "Cuotas mejoradas en eventos seleccionados",
            "Cashout instantáneo sin comisión",
            "Atención personalizada 24/7",
          ].map((b) => (
            <li key={b} className="flex items-center gap-2">
              <Check className="size-4 shrink-0 text-gold" /> {b}
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-6 px-3">
        {membershipActive ? (
          <a
            href={TELEGRAM_VIP_URL}
            target="_blank"
            rel="noreferrer"
            className="gold-gradient flex h-12 w-full items-center justify-center gap-2 rounded-xl font-display text-sm font-bold tracking-wide text-primary-foreground"
          >
            <Send className="size-4" /> ENTRAR AL GRUPO VIP DE TELEGRAM
          </a>
        ) : (
          <Button
            onClick={() => void activate()}
            disabled={busy}
            className="gold-gradient h-12 w-full font-display text-sm font-bold tracking-wide text-primary-foreground"
          >
            {busy ? "ACTIVANDO…" : `ACTIVAR ${chosen.label.toUpperCase()} · ${money(priceOf(chosen.key, chosen.price))}`}
          </Button>
        )}
        <p className="mt-2 text-center text-[10px] text-muted-foreground">
          Se descuenta de tu saldo disponible ({money(balance)}). Puedes recargar en Billetera.
        </p>
      </div>

      <InsufficientFundsDialog
        open={noFunds}
        onOpenChange={setNoFunds}
        concept={`la membresía ${chosen.label}`}
        price={priceOf(chosen.key, chosen.price)}
        balance={balance}
      />
    </div>
  );
}
