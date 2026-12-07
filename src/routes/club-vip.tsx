import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, ChevronRight, Crown, History } from "lucide-react";
import { toast } from "sonner";
import { TELEGRAM_VIP_URL } from "@/lib/vip";
import { activateMembership, getVipHistory, getVipPicks } from "@/lib/betting.functions";
import { useApp } from "@/lib/store";
import { groupPicks, VipPickCard, type VipPickRow } from "@/components/vip/vip-pick-card";
import { MembershipActivationBanner } from "@/components/vip/membership-activation-banner";
import { MembershipCard } from "@/components/vip/membership-card";
import { InsufficientFundsDialog } from "@/components/vip/insufficient-funds-dialog";
import { planPriceLocal } from "@/lib/vip";
import { useFx } from "@/lib/fx";
import { recentVipHistory } from "@/lib/vip-history";
import { DailyVipPreview } from "@/components/vip/daily-vip-preview";

export const Route = createFileRoute("/club-vip")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Club VIP | Pronósticos e historial APUESTAVIP" },
      {
        name: "description",
        content:
          "Pronósticos VIP activos y resultados de los últimos 30 días del Club VIP de APUESTAVIP.",
      },
      { property: "og:title", content: "Club VIP | APUESTAVIP" },
      { property: "og:description", content: "Pronósticos VIP activos e historial de resultados." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ClubVipPage,
});

function ClubVipPage() {
  const { user, membershipActive, vipMaintenance, balance, country, plan, refresh } = useApp();
  const { toLocal } = useFx();
  const navigate = useNavigate();
  const [activating, setActivating] = useState(false);
  const [noFunds, setNoFunds] = useState(false);
  const activationPrice = planPriceLocal(plan.key, plan.price, country, toLocal);

  const activate = async () => {
    if (!user) {
      void navigate({ to: "/auth", search: { redirect: "/club-vip" } });
      return;
    }
    if (balance < activationPrice) {
      setNoFunds(true);
      return;
    }
    setActivating(true);
    try {
      await activateMembership({ data: { plan: plan.key } });
      refresh();
      toast.success("¡Membresía VIP activada!");
    } catch (error) {
      const message = error instanceof Error ? error.message : "No se pudo activar la membresía";
      if (/saldo|insuficien|funds/i.test(message)) setNoFunds(true);
      else toast.error(message);
    } finally {
      setActivating(false);
    }
  };

  const { data: active = [] } = useQuery({
    queryKey: ["vip-picks", user?.id],
    enabled: !!user,
    queryFn: () => getVipPicks(),
    refetchInterval: 120_000,
  });

  const { data: history = [] } = useQuery({
    queryKey: ["vip-history", user?.id],
    enabled: !!user,
    queryFn: () => getVipHistory(),
    refetchInterval: 120_000,
  });

  const activeGroups = groupPicks(
    (active as unknown as VipPickRow[]).filter((p) => p.result !== "ganada" && !p.settled_at),
  );
  const historyGroups = recentVipHistory(groupPicks(history as unknown as VipPickRow[]));

  // El historial se agrupa por día de publicación: todos los pronósticos
  // enviados el mismo día quedan bajo la misma fecha.
  const dayKey = (legs: VipPickRow[]) => {
    const raw = legs[0]?.created_at ?? legs[0]?.commence_time ?? null;
    const d = raw ? new Date(raw) : null;
    return d && !Number.isNaN(d.getTime()) ? d.toISOString().slice(0, 10) : "sin-fecha";
  };
  const historyByDay = historyGroups.reduce<Record<string, VipPickRow[][]>>((acc, legs) => {
    const key = dayKey(legs);
    (acc[key] ??= []).push(legs);
    return acc;
  }, {});
  const historyDays = Object.keys(historyByDay).sort((a, b) => b.localeCompare(a));
  const dayLabel = (key: string) =>
    key === "sin-fecha"
      ? "SIN FECHA"
      : new Date(`${key}T12:00:00`)
          .toLocaleDateString("es", { day: "2-digit", month: "long", year: "numeric" })
          .toUpperCase();


  return (
    <main className="app-shell min-h-dvh px-0 pb-24 pt-4">
      <header className="flex items-center gap-3 px-3">
        <Link
          to="/"
          aria-label="Volver"
          className="flex size-9 items-center justify-center rounded-full border border-border bg-card"
        >
          <ArrowLeft className="size-4" />
        </Link>
        <div className="flex items-center gap-2">
          <Crown className="size-5 text-gold" />
          <h1 className="font-display text-lg font-bold">CLUB VIP</h1>
        </div>
      </header>

      {user && (
        <div className="px-3">
          <MembershipCard />
          {!membershipActive && <MembershipActivationBanner onActivate={() => void activate()} busy={activating} />}
          {vipMaintenance && (
            <div className="mt-3 w-full overflow-hidden rounded-xl border border-live/60 bg-live/10 shadow-lg shadow-live/10">
              <div className="flex items-start gap-3 p-3">
                <span className="relative flex size-10 shrink-0 items-center justify-center rounded-full bg-live/20">
                  <AlertTriangle className="size-5 text-live" />
                  <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-live ring-2 ring-background live-dot" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-sm font-bold text-live">VIP EN MANTENIMIENTO</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                    Tu acceso VIP está en revisión. Toca para ver el estado de tu cuenta y los pasos a seguir.
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-live/20 bg-live/5 px-3 py-2.5">
                <p className="text-xs text-muted-foreground">Estado de tu acceso VIP</p>
                <Link
                  to="/vip-maintenance"
                  className="gold-gradient inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-3 font-display text-xs font-bold tracking-wide text-primary-foreground"
                >
                  VER ESTADO
                  <ChevronRight className="size-3.5" />
                </Link>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="px-3">
        {user ? (
        <div className="relative mt-4">
          {/* Animated gold aura */}
          <div className="absolute -inset-1 rounded-2xl bg-linear-to-r from-gold-deep via-gold to-gold-deep blur-md opacity-70 animate-pulse" />

          <a
            href={TELEGRAM_VIP_URL}
            target="_blank"
            rel="noreferrer"
            className="dark relative flex items-center justify-between overflow-hidden rounded-xl border border-gold/50 bg-card px-5 py-5 transition-transform active:scale-95"
          >
            {/* Shimmer beam */}
            <div className="absolute inset-0">
              <div className="absolute inset-0 -translate-x-full bg-linear-to-r from-transparent via-white/10 to-transparent skew-x-12 animate-shimmer-gold" />
            </div>

            <div className="z-10 flex items-center gap-4">
              {/* Telegram icon with glow */}
              <div className="relative">
                <div className="absolute inset-0 rounded-full bg-telegram blur-lg opacity-40 animate-pulse" />
                <div className="relative flex size-11 items-center justify-center rounded-full bg-telegram shadow-lg">
                  <svg
                    className="size-6 text-white"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69.01-.03.01-.14-.07-.2-.08-.06-.19-.04-.27-.02-.12.02-1.96 1.25-5.54 3.69-.52.36-1 .53-1.42.52-.47-.01-1.37-.26-2.03-.48-.82-.27-1.47-.42-1.42-.88.03-.24.35-.49.96-.75 3.78-1.65 6.31-2.74 7.58-3.27 3.61-1.51 4.35-1.77 4.84-1.78.11 0 .35.03.5.16.13.1.17.24.18.34.02.06.02.18.01.26z" />
                  </svg>
                </div>
              </div>

              {/* Text content */}
              <div className="flex flex-col">
                <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-gold">
                  Acceso Exclusivo
                </span>
                <span className="font-display text-lg font-black uppercase leading-tight text-foreground">
                  Únete al VIP de{" "}
                  <span className="gold-text">Telegram</span>
                </span>
              </div>
            </div>

            {/* Action arrow */}
            <div className="z-10 rounded-lg border border-gold/30 bg-gold/10 p-2">
              <svg
                className="size-5 text-gold"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M9 5l7 7-7 7" />
              </svg>
            </div>
          </a>

          {/* Live floating badge */}
          <div className="absolute -top-2.5 -right-2 z-20 rounded-full border border-destructive-foreground/30 bg-destructive px-3 py-1 text-[10px] font-black uppercase text-destructive-foreground shadow-xl animate-bounce">
            En Vivo
          </div>
        </div>
        ) : (
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Link
            to="/auth"
            search={{ redirect: "/club-vip" }}
            className="relative flex items-center justify-center overflow-hidden rounded-xl border border-gold/50 bg-linear-to-r from-gold-deep via-gold to-gold-deep px-5 py-4 font-display text-sm font-black uppercase text-black shadow-lg transition-transform active:scale-95"
          >
            Iniciar sesión
          </Link>
          <Link
            to="/auth"
            search={{ redirect: "/club-vip" }}
            className="flex items-center justify-center rounded-xl border border-gold/50 bg-card px-5 py-4 font-display text-sm font-black uppercase text-gold transition-transform active:scale-95"
          >
            Registrarse
          </Link>
        </div>
        )}
      </div>

      <DailyVipPreview onActivateMembership={() => void activate()} activating={activating} />

      <section className="mt-4">
        <h2 className="px-3 font-display text-sm font-bold">PRONÓSTICOS VIP ACTIVOS</h2>
        <p className="px-3 pt-1 text-[11px] text-muted-foreground">
          Visibles para todos; necesitas membresía activa para apostarlos.
        </p>
        <div className="mt-2 space-y-2 px-3">
          {activeGroups.length === 0 ? (
            <p className="rounded-xl border border-border bg-card p-4 text-center text-xs text-muted-foreground">
              No hay pronósticos activos ahora mismo.
            </p>
          ) : (
            activeGroups.map((legs) => (
              <VipPickCard key={legs[0]?.group_id ?? legs[0]?.id} legs={legs} />
            ))
          )}
        </div>
      </section>

      <section className="mt-6">
        <div className="flex items-center gap-2 px-3">
          <History className="size-4 text-gold" />
          <h2 className="font-display text-sm font-bold">HISTORIAL VIP</h2>
        </div>
        <p className="px-3 pt-1 text-[11px] text-muted-foreground">
          Últimos 30 días, con resultado y cuota real.
        </p>
        <div className="mt-2 space-y-5 px-3">
          {historyDays.length === 0 ? (
            <p className="rounded-xl border border-border bg-card p-4 text-center text-xs text-muted-foreground">
              Aún no hay pronósticos liquidados.
            </p>
          ) : (
            historyDays.map((day) => (
              <div key={day} className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="h-px flex-1 bg-border" />
                  <span className="font-display text-[11px] font-bold tracking-wide text-gold">
                    {dayLabel(day)}
                  </span>
                  <span className="h-px flex-1 bg-border" />
                </div>
                {historyByDay[day]?.map((legs) => (
                  <VipPickCard key={legs[0]?.group_id ?? legs[0]?.id} legs={legs} history />
                ))}
              </div>
            ))
          )}
        </div>

      </section>
      <InsufficientFundsDialog
        open={noFunds}
        onOpenChange={setNoFunds}
        concept={`la membresía ${plan.label}`}
        price={activationPrice}
        balance={balance}
      />
    </main>
  );
}
