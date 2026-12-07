import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Check, Clock3, Lock, Shield, Trophy, X } from "lucide-react";
import { getDailyVipPreviews } from "@/lib/vip-daily.functions";
import { useApp } from "@/lib/store";
import {
  confirmationRemaining,
  vipPreviewStage,
  type VipDailyPreview,
  type VipPreviewStage,
} from "@/lib/vip-daily";
import { fmtPickDate } from "./vip-pick-card";
import { cn } from "@/lib/utils";

function PreviewTicket({
  preview,
  stage,
  onActivateMembership,
  activating,
}: {
  preview: VipDailyPreview;
  stage: VipPreviewStage;
  onActivateMembership: () => void;
  activating: boolean;
}) {
  const revealed = preview.status === "settled";
  const won = revealed && preview.legs.every((leg) => leg.result === "ganada");
  const lockText =
    stage === "insurance"
      ? "Activa el seguro de apuestas para ver el pronóstico"
      : "Activa tu membresía VIP para ver el pronóstico";

  return (
    <article className="overflow-hidden rounded-xl border border-gold/50 bg-card">
      <div
        className={cn(
          "flex items-center justify-between gap-3 px-3 py-2",
          revealed ? (won ? "bg-success text-success-foreground" : "bg-live text-primary-foreground") : "bg-gold/10 text-gold",
        )}
      >
        <p className="font-display text-xs font-bold">
          {revealed ? "RESULTADO DE LA COMBINADA VIP" : "COMBINADA VIP DE HOY · 3 PARTIDOS"}
        </p>
        {revealed && (
          <span className="flex items-center gap-1 text-[10px] font-bold uppercase">
            {won ? <Check className="size-3.5" /> : <X className="size-3.5" />}
            {won ? "Ganada" : "Perdida"}
          </span>
        )}
      </div>

      <div className="space-y-2 p-3">
        {preview.legs.map((leg) => (
          <div key={leg.eventId} className="rounded-lg border border-border bg-elevated/50 p-2.5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] text-muted-foreground">
                  {leg.league} · {fmtPickDate(leg.commenceTime)}
                </p>
                <p className="mt-0.5 text-sm font-semibold">{leg.match}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">{leg.market}</p>
              </div>
              {revealed && (
                <span className="shrink-0 font-display text-sm font-bold text-gold">
                  {leg.odds.toFixed(2)}
                </span>
              )}
            </div>
            {revealed ? (
              <div className="mt-2 flex items-center justify-between gap-3 border-t border-border pt-2">
                <p className="text-xs font-semibold text-foreground">{leg.pick}</p>
                <span
                  className={cn(
                    "flex items-center gap-1 text-[10px] font-bold uppercase",
                    leg.result === "ganada" ? "text-success" : "text-live",
                  )}
                >
                  {leg.result === "ganada" ? <Check className="size-3" /> : <X className="size-3" />}
                  {leg.scoreSummary ?? "—"} · {leg.result ?? "Pendiente"}
                </span>
              </div>
            ) : (
              <p className="mt-2 flex items-center gap-1.5 rounded-md border border-gold/30 bg-gold/5 px-2 py-1.5 text-[11px] text-gold">
                <Lock className="size-3 shrink-0" /> {lockText}
              </p>
            )}
          </div>
        ))}

        <div className="flex items-center justify-between border-y border-border py-2.5">
          <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
            Cuota total publicada
          </span>
          <span className="font-display text-xl font-black text-gold">{preview.totalOdds.toFixed(2)}</span>
        </div>

        {!revealed && stage === "membership" && (
          <div className="space-y-2 rounded-lg border border-gold/40 bg-gold/10 p-3">
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Activa tu membresía para ver las selecciones del boleto y ser aceptado en el grupo VIP de Telegram.
            </p>
            <button
              type="button"
              disabled={activating}
              onClick={onActivateMembership}
              className="gold-gradient flex h-10 w-full items-center justify-center gap-2 rounded-lg font-display text-xs font-bold text-primary-foreground disabled:opacity-60"
            >
              <Trophy className="size-4" /> {activating ? "ACTIVANDO…" : "ACTIVAR MEMBRESÍA VIP"}
            </button>
          </div>
        )}

        {!revealed && stage === "insurance" && (
          <div className="space-y-2 rounded-lg border border-gold/40 bg-gold/10 p-3">
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Activa el seguro de apuestas para ver los pronósticos y acceder de nuevo al grupo VIP de Telegram para ver la apuesta.
            </p>
            <Link
              to="/insurance"
              className="gold-gradient flex h-10 w-full items-center justify-center gap-2 rounded-lg font-display text-xs font-bold text-primary-foreground"
            >
              <Shield className="size-4" /> ACTIVAR SEGURO DE APUESTAS
            </Link>
          </div>
        )}
      </div>
    </article>
  );
}

function ConfirmationCard({ stage, activatedAt }: { stage: VipPreviewStage; activatedAt: string | null }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const insurance = stage === "insurance-confirming";
  return (
    <div className="mb-3 flex items-center gap-3 rounded-xl border border-gold/50 bg-gold/10 p-3">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-gold/15">
        <Clock3 className="size-5 animate-pulse text-gold" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-display text-sm font-bold text-gold">
          {insurance ? "CONFIRMANDO SEGURO DE APUESTAS" : "CONFIRMANDO ACTIVACIÓN VIP"}
        </p>
        <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
          Esta confirmación se completa 12 horas después de la activación.
        </p>
      </div>
      <span className="font-display text-sm font-bold tabular-nums text-gold">
        {confirmationRemaining(activatedAt, now)}
      </span>
    </div>
  );
}

export function DailyVipPreview({
  onActivateMembership,
  activating,
}: {
  onActivateMembership: () => void;
  activating: boolean;
}) {
  const {
    user,
    membershipActive,
    membershipActivatedAt,
    insuranceActive,
    insuranceActivatedAt,
  } = useApp();
  const { data, isLoading, isError } = useQuery({
    queryKey: ["daily-vip-preview", user?.id],
    enabled: !!user,
    queryFn: () => getDailyVipPreviews(),
    refetchInterval: 120_000,
  });

  if (!user) return null;
  const stage = vipPreviewStage({
    membershipActive,
    membershipActivatedAt,
    insuranceActive,
    insuranceActivatedAt,
  });
  if (stage === "complete") return null;

  const confirming = stage === "membership-confirming" || stage === "insurance-confirming";
  return (
    <section className="mt-5 px-3" aria-label="Combinada VIP diaria">
      <div className="mb-2 flex items-center gap-2">
        <Trophy className="size-4 text-gold" />
        <h2 className="font-display text-sm font-bold">APUESTA VIP DIARIA</h2>
      </div>
      <p className="mb-2 text-[11px] text-muted-foreground">
        Tres partidos reales con inicio desde las 22:00 UTC y cuota combinada mínima de 75.00.
      </p>

      {stage === "membership-confirming" && (
        <ConfirmationCard stage={stage} activatedAt={membershipActivatedAt} />
      )}
      {stage === "insurance-confirming" && (
        <ConfirmationCard stage={stage} activatedAt={insuranceActivatedAt} />
      )}

      {isLoading && <p className="rounded-xl border border-border bg-card p-4 text-center text-xs text-muted-foreground">Preparando la combinada de hoy…</p>}
      {isError && <p className="rounded-xl border border-border bg-card p-4 text-center text-xs text-muted-foreground">No pudimos cargar la combinada diaria. Inténtalo de nuevo en unos minutos.</p>}
      {!isLoading && !data?.current && !data?.previous && (
        <p className="rounded-xl border border-border bg-card p-4 text-center text-xs text-muted-foreground">
          Estamos preparando tres partidos que cumplan el horario y la cuota mínima. No se publicarán cuotas inventadas.
        </p>
      )}
      {stage === "insurance" && !data?.current && (
        <div className="mt-3 space-y-2 rounded-xl border border-gold/40 bg-gold/10 p-3">
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            Activa el seguro de apuestas para ver los próximos pronósticos y acceder de nuevo al grupo VIP de Telegram.
          </p>
          <Link
            to="/insurance"
            className="gold-gradient flex h-10 w-full items-center justify-center gap-2 rounded-lg font-display text-xs font-bold text-primary-foreground"
          >
            <Shield className="size-4" /> ACTIVAR SEGURO DE APUESTAS
          </Link>
        </div>
      )}
      <div className="space-y-3">
        {data?.previous && (
          <PreviewTicket preview={data.previous} stage={stage} onActivateMembership={onActivateMembership} activating={activating} />
        )}
        {!confirming && data?.current && (
          <PreviewTicket preview={data.current} stage={stage} onActivateMembership={onActivateMembership} activating={activating} />
        )}
      </div>
    </section>
  );
}
