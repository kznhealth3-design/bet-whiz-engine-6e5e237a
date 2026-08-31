import { useQuery } from "@tanstack/react-query";
import { Check, Crown, Lock, Plus } from "lucide-react";
import { getVipPicks } from "@/lib/betting.functions";
import { useApp } from "@/lib/store";
import { useFx } from "@/lib/fx";
import { money } from "@/lib/sports";
import { VIP_MARKET_PREFIX } from "@/lib/markets";
import { cn } from "@/lib/utils";

const fmt = (v?: string | null) =>
  v
    ? new Date(v).toLocaleString("es", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Por confirmar";

/** El partido ya comenzó (y lleva menos de ~3 horas): se muestra EN VIVO. */
const isLive = (v?: string | null) => {
  if (!v) return false;
  const elapsed = Date.now() - new Date(v).getTime();
  return elapsed >= 0 && elapsed < 3 * 3600_000;
};

/** El partido ya comenzó: el pronóstico se cierra y no se puede apostar. */
const hasEnded = (v?: string | null) =>
  Boolean(v && Date.now() - new Date(v).getTime() >= 3.5 * 3600_000);

type Pick = Awaited<ReturnType<typeof getVipPicks>>[number];

/** Pronósticos publicados por el equipo VIP; visibles para todos los usuarios. */
export function VipPicks() {
  const { user, toggle, isPicked } = useApp();
  const { toLocal } = useFx();

  const { data: picks = [] } = useQuery({
    queryKey: ["vip-picks", user?.id],
    enabled: !!user,
    queryFn: () => getVipPicks(),
    refetchInterval: 60_000,
  });

  if (!user || picks.length === 0) return null;

  const groups = Object.values(
    picks.reduce<Record<string, Pick[]>>((acc, p) => {
      const g = (p as { group_id?: string }).group_id ?? p.id;
      (acc[g] ??= []).push(p);
      return acc;
    }, {}),
  );

  return (
    <section className="mt-3">
      <div className="flex items-center gap-2 px-3">
        <Crown className="size-4 text-gold" />
        <h2 className="font-display text-sm font-bold">PRONÓSTICOS VIP DE HOY</h2>
      </div>
      <p className="px-3 pt-1 text-[11px] text-muted-foreground">
        Debes tener una membresía activa para poder apostar los pronósticos VIP.
      </p>
      <div className="mt-2 space-y-2 px-3">
        {groups.map((legs) => {
          const head = legs[0]!;
          const groupId = (head as { group_id?: string }).group_id ?? head.id;
          const minUsd = Number(head.min_stake_usd);
          const ids = legs.map((l) => `vip-${l.id}`);
          const picked = ids.every((id) => isPicked(id));
          const settled = legs.every((p) => p.result === "ganada");
          const closed = !settled && legs.some((p) => hasEnded(p.commence_time));
          return (
            <div key={groupId} className="surface-card rounded-xl border border-gold/40 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold text-gold">
                  {legs.length > 1 ? `COMBINADA DE ${legs.length}` : "APUESTA SIMPLE"}
                </p>
                {settled ? (
                  <span className="flex items-center gap-1 rounded bg-success px-1.5 py-0.5 text-[9px] font-bold uppercase text-success-foreground">
                    <Check className="size-3 stroke-[3]" /> Ganado
                  </span>
                ) : (
                  legs.some((p) => isLive(p.commence_time)) && (
                    <span className="rounded bg-destructive px-1.5 py-0.5 text-[9px] font-bold uppercase text-destructive-foreground">
                      En vivo
                    </span>
                  )
                )}
              </div>
              <div className="mt-1.5 space-y-2">
                {legs.map((p) =>
                  settled ? (
                    <div key={p.id} className="rounded-lg bg-elevated p-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <p className="flex items-center gap-1.5 text-sm font-semibold text-success">
                          {p.resolved_pick ?? p.pick}
                          {p.resolved_point !== null ? ` ${p.resolved_point}` : ""}
                          <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-success">
                            <Check className="size-3.5 stroke-[3] text-success-foreground" />
                          </span>
                        </p>
                        <span className="text-base font-bold">
                          {Number(p.resolved_odds ?? p.odds).toFixed(2)}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">{p.market}</p>
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-sm font-semibold">{p.match_name}</p>
                        <span className="whitespace-nowrap text-sm font-bold">
                          {p.score_summary ?? "-:-"}
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {p.league || "VIP"} · {fmt(p.commence_time)}
                      </p>
                    </div>
                  ) : (
                    <div key={p.id}>
                      <p className="text-[11px] text-muted-foreground">
                        {p.league || "VIP"} · {fmt(p.commence_time)}
                      </p>
                      <p className="text-sm font-semibold">{p.match_name}</p>
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                        <Lock className="size-3 text-gold" />
                        Tipo de apuesta: <span className="text-foreground">{p.market}</span>
                      </p>
                    </div>
                  ),
                )}
              </div>
              {head.note && <p className="mt-2 text-[11px] text-muted-foreground">{head.note}</p>}
              {settled ? (
                <div className="mt-2 flex items-center justify-between gap-2 border-t border-border pt-2">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Resultado final
                  </p>
                  <p className="flex items-center gap-1 font-display text-sm font-bold text-success">
                    <Check className="size-4 stroke-[3]" /> GANADO
                  </p>
                </div>
              ) : (
                <div className="mt-2 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      Monto mínimo
                    </p>
                    <p className="font-display text-sm font-bold text-gold">
                      {money(toLocal(minUsd))}{" "}
                      <span className="text-[10px] text-muted-foreground">({minUsd} USD)</span>
                    </p>
                  </div>
                  <button
                    disabled={closed}
                    onClick={() =>
                      legs.forEach((p) =>
                        toggle({
                          id: `vip-${p.id}`,
                          eventId: p.event_id ?? p.id,
                          sportKey: p.sport_key,
                          match: p.match_name,
                          league: p.league || "VIP",
                          market: `${VIP_MARKET_PREFIX}${p.market}`,
                          marketKey: `vip-${p.market_key}`,
                          pick: p.pick,
                          point: p.point === null ? null : Number(p.point),
                          odds: Number(p.odds),
                          marketOutcomes: Array.isArray(p.market_outcomes)
                            ? (p.market_outcomes as Array<{
                                name: string;
                                price: number;
                                point?: number | null;
                              }>)
                            : undefined,
                          commenceTime: p.commence_time,
                          minStakeUsd: minUsd,
                          hidden: true,
                        }),
                      )
                    }
                    className={cn(
                      "flex items-center gap-1 rounded-lg px-3 py-2 font-display text-xs font-bold",
                      closed
                        ? "border border-border text-muted-foreground opacity-60"
                        : picked
                          ? "border border-gold text-gold"
                          : "gold-gradient text-primary-foreground",
                    )}
                  >
                    {closed ? (
                      "FINALIZADO"
                    ) : (
                      <>
                        <Plus className="size-3.5" />{" "}
                        {picked ? "EN EL BOLETO" : "AGREGAR AL BOLETO"}
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
