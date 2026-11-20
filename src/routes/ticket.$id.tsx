import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Clock, Share2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { getBet, settleMyBets } from "@/lib/betting.functions";
import { money } from "@/lib/sports";
import { compactScore } from "@/lib/score";
import { isVipMarket } from "@/lib/markets";
import { useEventStates } from "@/lib/use-event-states";
import { LegBadge, PendingPayoutNote } from "@/components/vip/bet-ticket";

import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/ticket/$id")({
  ssr: false,
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Boleto de apuesta | VIPBET" },
      {
        name: "description",
        content:
          "Comprobante de tu apuesta VIPBET: selecciones, cuota total, ganancia potencial y estado del boleto.",
      },
      { property: "og:title", content: "Boleto de apuesta | VIPBET" },
      { property: "og:description", content: "Consulta el estado y resultado de tu boleto." },
    ],
  }),
  component: TicketPage,
});

const STATUS_UI = {
  abierta: { label: "EN JUEGO", Icon: Clock, cls: "text-pending" },
  pre: { label: "POR INICIAR", Icon: Clock, cls: "text-sky" },
  ganada: { label: "GANADA", Icon: CheckCircle2, cls: "text-success" },
  perdida: { label: "PERDIDA", Icon: XCircle, cls: "text-live" },
  anulada: { label: "ANULADA", Icon: XCircle, cls: "text-muted-foreground" },
} as const;

function hasKickedOff(selections: { commence_time?: string | null }[]) {
  const now = Date.now();
  return selections.some((s) => s.commence_time && new Date(s.commence_time).getTime() <= now);
}

function TicketPage() {
  const { id } = Route.useParams();
  const { user, refresh } = useApp();
  const { data: bet, isLoading, refetch } = useQuery({
    queryKey: ["bet", id],
    enabled: !!user,
    queryFn: () => getBet({ data: { id } }),
  });
  const states = useEventStates(
    bet?.status === "abierta"
      ? (bet.bet_selections ?? []).map((s: { event_id?: string | null }) => s.event_id)
      : [],
  );
  const anyLive = (bet?.bet_selections ?? []).some(
    (s: { event_id?: string | null }) => s.event_id && states.get(s.event_id)?.live,
  );

  if (!user)
    return (
      <div className="px-4 py-16 text-center text-sm text-muted-foreground">
        Inicia sesión para ver este boleto.{" "}
        <Link to="/auth" search={{ redirect: "/bets" }} className="text-gold">
          Entrar
        </Link>
      </div>
    );

  if (isLoading) return <p className="px-4 py-16 text-center text-sm">Cargando boleto…</p>;
  if (!bet) return <p className="px-4 py-16 text-center text-sm">Boleto no encontrado.</p>;

  const effectiveStatus =
    bet.status === "abierta" && !hasKickedOff(bet.bet_selections) && !anyLive
      ? "pre"
      : bet.status;
  const st = STATUS_UI[effectiveStatus as keyof typeof STATUS_UI] ?? STATUS_UI.abierta;
  const topBorder = effectiveStatus === "pre" ? "border-sky/50" : "border-gold/50";

  return (
    <div className="px-3 pb-6 pt-4">
      <div className={cn("surface-card rounded-xl border p-4 text-center", topBorder)}>
        {effectiveStatus === "ganada" || effectiveStatus === "perdida" ? (
          <LegBadge result={effectiveStatus} className="mx-auto size-10 [&>svg]:size-6" />
        ) : (
          <st.Icon className={cn("mx-auto size-10", st.cls)} />
        )}

        <p className={cn("mt-2 font-display text-lg font-bold", anyLive && bet.status === "abierta" ? "text-live" : st.cls)}>
          {anyLive && bet.status === "abierta" ? "EN VIVO" : st.label}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Boleto {bet.code} ·{" "}
          {new Date(bet.created_at).toLocaleString("es", {
            day: "2-digit",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          })}
        </p>
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <Cell label="Monto" value={money(Number(bet.stake))} />
          <Cell
            label="Cuota"
            value={
              bet.status === "abierta" && bet.bet_selections.some((s) => isVipMarket(s.market))
                ? "Oculta"
                : Number(bet.total_odds).toFixed(2)
            }
          />
          <Cell
            label={bet.status === "ganada" ? "Pagado" : "Potencial"}
            value={
              bet.status === "perdida"
                ? ""
                : bet.status === "abierta" && bet.bet_selections.some((s) => isVipMarket(s.market))
                  ? "—"
                  : money(Number(bet.status === "ganada" ? bet.payout : bet.potential))
            }
            colorClass={
              bet.status === "ganada"
                ? "text-success"
                : bet.status === "perdida"
                  ? ""
                  : "text-foreground"
            }
          />
        </div>
        {Number((bet as { pending_payout?: number }).pending_payout ?? 0) > 0 && (
          <PendingPayoutNote amount={Number((bet as { pending_payout?: number }).pending_payout)} />
        )}
      </div>

      <h2 className="mt-4 font-display text-sm font-bold">
        SELECCIONES ({bet.bet_selections.length}) ·{" "}
        <span className="text-gold uppercase">{bet.bet_type}</span>
      </h2>
      <div className="surface-card mt-2 divide-y divide-border rounded-xl">
        {bet.bet_selections.map((s) => {
          const masked = isVipMarket(s.market) && (s.result === "abierta" || s.result === "anulada");
          const live = s.event_id ? states.get(s.event_id) : undefined;
          const liveScore =
            live && (live.live || live.completed) && live.homeScore !== null
              ? `${live.homeScore}:${live.awayScore ?? 0}`
              : null;
          return (
          <div key={s.id} className="px-3 py-3">
            <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              {live?.live && <span className="live-dot size-1.5 rounded-full bg-live" />}
              {s.league}
              {live?.live ? " · EN VIVO" : ""}
            </p>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{s.match_name}</p>
                <p className="text-xs text-gold">
                  {s.market}
                  {masked ? "" : `: ${s.pick}${s.point !== null ? ` ${s.point}` : ""}`}
                </p>
                {(liveScore ?? compactScore(s.score_summary)) && (
                  <p
                    className={cn(
                      "text-[11px]",
                      live?.live ? "font-bold text-live" : "text-muted-foreground",
                    )}
                  >
                    {liveScore ?? compactScore(s.score_summary)}
                  </p>
                )}
              </div>
              <div className="flex flex-col items-end gap-1">
                <p className="text-sm font-bold text-gold">
                  {masked ? "—" : Number(s.odds).toFixed(2)}
                </p>
                <LegBadge result={s.result} />
              </div>

            </div>
          </div>
          );
        })}
      </div>

      <div className="mt-4 flex gap-2">
        <button
          onClick={async () => {
            const r = await settleMyBets();
            refresh();
            void refetch();
            toast.success(
              r.settled > 0 ? `${r.settled} boleto(s) liquidados` : "Sin resultados nuevos todavía",
            );
          }}
          className="flex-1 rounded-lg border border-border py-3 text-xs font-bold"
        >
          ACTUALIZAR RESULTADO
        </button>
        <button
          onClick={() => {
            void navigator.clipboard?.writeText(window.location.href);
            toast.success("Enlace del boleto copiado");
          }}
          className="flex items-center justify-center gap-2 rounded-lg border border-border px-4 text-xs font-bold"
        >
          <Share2 className="size-4" />
        </button>
      </div>
      <Link
        to="/bets"
        className="gold-gradient mt-2 block rounded-lg py-3 text-center font-display text-sm font-bold text-primary-foreground"
      >
        VER MIS APUESTAS
      </Link>
    </div>
  );
}

function Cell({
  label,
  value,
  colorClass,
}: {
  label: string;
  value: string;
  colorClass?: string;
}) {
  return (
    <div className="rounded-lg bg-elevated p-2">
      <p className="text-[10px] text-muted-foreground">{label}</p>
      <p className={cn("mt-0.5 truncate text-sm font-bold", colorClass)}>{value}</p>
    </div>
  );
}
