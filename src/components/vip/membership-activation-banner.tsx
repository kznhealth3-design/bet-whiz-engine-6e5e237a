import { Link } from "@tanstack/react-router";
import { Crown } from "lucide-react";
import { useApp } from "@/lib/store";
import { useFx } from "@/lib/fx";
import { money } from "@/lib/sports";
import { planPriceLocal } from "@/lib/vip";

export function MembershipActivationBanner({
  onActivate,
  busy,
}: {
  onActivate?: () => void;
  busy?: boolean;
}) {
  const { user, membershipActive, plan, country } = useApp();
  const { toLocal } = useFx();

  if (!user || membershipActive) return null;

  const price = money(planPriceLocal(plan.key, plan.price, country, toLocal));
  const cta = (
    <span className="flex items-center gap-1.5">
      <Crown className="size-3.5" />
      PAGAR AHORA · {price}
    </span>
  );

  return (
    <div className="mx-3 mt-3 overflow-hidden rounded-xl border border-live/60 bg-live/10 shadow-lg shadow-live/10">
      <div className="flex items-start gap-3 p-3">
        <span className="relative flex size-10 shrink-0 items-center justify-center rounded-full bg-live/20">
          <Crown className="size-5 text-live" />
          <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-live ring-2 ring-background live-dot" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-sm font-bold text-live">
            ACTIVA TU MEMBRESÍA VIP
          </p>
          <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
            Sin pago no recibes los pronósticos VIP ni el acceso al grupo privado
            de Telegram. Activa ahora para comenzar a ganar.
          </p>
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-live/20 bg-live/5 px-3 py-2.5">
        <p className="text-xs text-muted-foreground">
          <span className="font-display text-sm font-bold text-gold">{price}</span>
          {" "}/ {plan.days} días · {plan.label}
        </p>
        {onActivate ? (
          <button
            type="button"
            disabled={busy}
            onClick={onActivate}
            className="gold-gradient inline-flex h-9 items-center justify-center rounded-lg px-3 font-display text-xs font-bold tracking-wide text-primary-foreground disabled:opacity-60"
          >
            {busy ? "ACTIVANDO…" : cta}
          </button>
        ) : (
          <Link
            to="/membership"
            className="gold-gradient inline-flex h-9 items-center justify-center rounded-lg px-3 font-display text-xs font-bold tracking-wide text-primary-foreground"
          >
            {cta}
          </Link>
        )}
      </div>
    </div>
  );
}
