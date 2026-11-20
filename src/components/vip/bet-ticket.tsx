import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Minus, Plus, Printer, Share2, CheckCircle2, XCircle, Clock, Check, X } from "lucide-react";
import { toast } from "sonner";
import { money } from "@/lib/sports";
import { compactScore } from "@/lib/score";
import { isVipMarket } from "@/lib/markets";
import { useEventStates } from "@/lib/use-event-states";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

type Selection = {
  id: string;
  event_id?: string | null;
  league: string | null;
  match_name: string;
  market: string;
  pick: string;
  point: number | null;
  odds: number | string;
  result: string;
  score_summary?: string | null;
  commence_time?: string | null;
};

export type TicketBet = {
  id: string;
  code: string;
  created_at: string;
  status: string;
  bet_type: string;
  stake: number | string;
  total_odds: number | string;
  potential: number | string;
  payout: number | string;
  pending_payout?: number | string | null;
  bet_selections: Selection[];
};

export const STATUS_UI: Record<
  string,
  { label: string; bar: string; text: string; Icon: typeof Clock }
> = {
  abierta: {
    label: "EN JUEGO",
    bar: "bg-pending text-background",
    text: "text-pending",
    Icon: Clock,
  },
  pre: {
    label: "POR INICIAR",
    bar: "bg-sky text-sky-foreground",
    text: "text-sky",
    Icon: Clock,
  },
  ganada: {
    label: "GANADO",
    bar: "bg-success text-success-foreground",
    text: "text-success",
    Icon: CheckCircle2,
  },
  perdida: { label: "PERDIDO", bar: "bg-live text-white", text: "text-live", Icon: XCircle },
  cashout: {
    label: "CASH OUT",
    bar: "bg-cashout text-white",
    text: "text-cashout",
    Icon: CheckCircle2,
  },
  anulada: {
    label: "ANULADO",
    bar: "bg-muted text-muted-foreground",
    text: "text-muted-foreground",
    Icon: XCircle,
  },
};

const dt = (iso: string) =>
  new Date(iso).toLocaleString("es", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

function hasKickedOff(selections: Selection[]) {
  const now = Date.now();
  return selections.some((s) => s.commence_time && new Date(s.commence_time).getTime() <= now);
}

/** Filled circular badge: green check for won legs, red cross for lost legs. */
export function LegBadge({ result, className }: { result: string; className?: string }) {
  if (result === "ganada" || result === "cashout") {
    return (
      <span
        className={cn(
          "inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-success",
          className,
        )}
      >
        <Check className="size-3.5 stroke-[3] text-success-foreground" />
      </span>
    );
  }
  if (result === "perdida") {
    return (
      <span
        className={cn(
          "inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-live",
          className,
        )}
      >
        <X className="size-3.5 stroke-[3] text-white" />
      </span>
    );
  }
  const Icon = STATUS_UI[result]?.Icon ?? Clock;
  return <Icon className={cn("size-4 text-muted-foreground", className)} />;
}


export function BetTicket({ bet, defaultOpen = false }: { bet: TicketBet; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const states = useEventStates(
    bet.status === "abierta" ? bet.bet_selections.map((s) => s.event_id) : [],
  );
  const anyLive = bet.bet_selections.some((s) => s.event_id && states.get(s.event_id)?.live);
  const kicked = hasKickedOff(bet.bet_selections) || anyLive;
  const effectiveStatus = bet.status === "abierta" && !kicked ? "pre" : bet.status;
  const st = STATUS_UI[effectiveStatus] ?? STATUS_UI['abierta']!;
  const isMulti = bet.bet_selections.length > 1;

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <Button
        variant="ghost"
        size="sm"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cn("flex h-8 w-full items-center justify-between rounded-none px-3 py-1.5 hover:opacity-90", st.bar)}
      >
        <span className="flex items-center gap-1.5 font-display text-xs font-bold">
          {open ? <Minus className="size-4" /> : <Plus className="size-4" />}
          {isMulti ? "Múltiple" : "Simple"}
        </span>
        {anyLive && bet.status === "abierta" ? (
          <span className="flex items-center gap-1 rounded-full bg-live px-1.5 py-0.5 text-[10px] font-bold text-white">
            <span className="live-dot size-1.5 rounded-full bg-white" />
            EN VIVO
          </span>
        ) : (
          <span className="flex items-center gap-1 text-[10px] font-bold">{st.label}</span>
        )}
      </Button>

      {open && (
        <div className="animate-fade-in">
          <div className="space-y-1.5 bg-card p-1.5">
            {bet.bet_selections.map((s) => {
              const masked = isVipMarket(s.market) && (s.result === "abierta" || s.result === "anulada");
              const leg = STATUS_UI[s.result] ?? STATUS_UI['abierta']!;
              const live = s.event_id ? states.get(s.event_id) : undefined;
              const liveScore =
                live && (live.live || live.completed) && live.homeScore !== null
                  ? `${live.homeScore}:${live.awayScore ?? 0}`
                  : null;
              return (
                <div key={s.id} className="rounded-lg bg-elevated p-3">
                  <div className="flex items-start justify-between gap-3">
                    <p className={cn("flex items-center gap-1.5 font-semibold", leg.text)}>
                      {masked ? s.market : `${s.pick}${s.point !== null ? ` ${s.point}` : ""}`}
                      <LegBadge result={s.result} />
                    </p>

                    <span className="text-base font-bold">
                      {masked ? "—" : Number(s.odds).toFixed(2)}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">{s.market}</p>
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-semibold">{s.match_name}</p>
                    <span
                      className={cn(
                        "whitespace-nowrap text-sm font-bold",
                        live?.live && "text-live",
                      )}
                    >
                      {liveScore ?? compactScore(s.score_summary) ?? "-:-"}
                    </span>
                  </div>
                  <p className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                    {s.league}
                    {live?.live ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-live px-1.5 py-0.5 text-[10px] font-bold text-white">
                        <span className="live-dot size-1 rounded-full bg-white" />
                        EN VIVO
                        {live.clock ? ` ${live.clock}` : ""}
                      </span>
                    ) : s.commence_time ? (
                      <span>· {dt(s.commence_time)}</span>
                    ) : null}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="space-y-1 border-t border-border px-4 py-3 text-sm">
            <Row
              label="Cuota total"
              value={
                bet.status === "abierta" &&
                bet.bet_selections.some((s) => isVipMarket(s.market))
                  ? "Oculta"
                  : Number(bet.total_odds).toFixed(2)
              }
            />
            <Row label="Valor total" value={money(Number(bet.stake))} />
            <Row
              label={bet.status === "ganada" ? "Pagado" : "Ganancia potencial"}
              value={
                bet.status === "perdida"
                  ? ""
                  : bet.status === "abierta" &&
                      bet.bet_selections.some((s) => isVipMarket(s.market))
                    ? "Oculta"
                    : money(Number(bet.status === "ganada" ? bet.payout : bet.potential))
              }
              accent={
                bet.status === "ganada"
                  ? "text-success"
                  : bet.status === "perdida"
                    ? ""
                    : "text-foreground"
              }
            />
            {Number(bet.pending_payout ?? 0) > 0 && (
              <PendingPayoutNote amount={Number(bet.pending_payout)} />
            )}
          </div>



          <div className="flex items-center justify-between border-t border-border px-4 py-2.5 text-[11px] text-muted-foreground">
            <span>
              {dt(bet.created_at)} · ID: {bet.code}
            </span>
            <span className="flex items-center gap-3">
              <button
                aria-label="Compartir boleto"
                onClick={() => {
                  void navigator.clipboard?.writeText(
                    `${window.location.origin}/ticket/${bet.id}`,
                  );
                  toast.success("Enlace del boleto copiado");
                }}
              >
                <Share2 className="size-4" />
              </button>
              <Link to="/ticket/$id" params={{ id: bet.id }} aria-label="Ver boleto completo">
                <Printer className="size-4" />
              </Link>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

function Row({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className={cn("font-bold", accent)}>{value}</span>
    </div>
  );
}

/** Ganancia retenida porque el saldo alcanzó el máximo (equivalente a 500,000 USD). */
export function PendingPayoutNote({ amount }: { amount: number }) {
  return (
    <div className="mt-2 rounded-md border border-pending/50 bg-pending/10 px-3 py-2 text-[11px] text-pending">
      <p className="font-bold">Pago pendiente: {money(amount)}</p>
      <p className="mt-0.5 text-muted-foreground">
        Tu saldo alcanzó el máximo permitido (equivalente a 500,000 USD). Realiza un retiro y el
        pago pendiente se acreditará automáticamente a tu saldo.
      </p>
    </div>
  );
}
