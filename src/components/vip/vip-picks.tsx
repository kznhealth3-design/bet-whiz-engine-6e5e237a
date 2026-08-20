import { useQuery } from "@tanstack/react-query";
import { Crown, Plus } from "lucide-react";
import { getVipPicks } from "@/lib/betting.functions";
import { useApp } from "@/lib/store";
import { useFx } from "@/lib/fx";
import { money } from "@/lib/sports";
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

/** Pronósticos publicados por el equipo VIP para cuentas en mantenimiento. */
export function VipPicks() {
  const { user, vipMaintenance, toggle, isPicked } = useApp();
  const { toLocal } = useFx();

  const { data: picks = [] } = useQuery({
    queryKey: ["vip-picks", user?.id],
    enabled: !!user && vipMaintenance,
    queryFn: () => getVipPicks(),
    refetchInterval: 60_000,
  });

  if (!user || !vipMaintenance || picks.length === 0) return null;

  return (
    <section className="mt-3">
      <div className="flex items-center gap-2 px-3">
        <Crown className="size-4 text-gold" />
        <h2 className="font-display text-sm font-bold">PRONÓSTICOS VIP DE HOY</h2>
      </div>
      <p className="px-3 pt-1 text-[11px] text-muted-foreground">
        Analizados por soporte. Debes apostarlos en la plataforma respetando el monto mínimo.
      </p>
      <div className="mt-2 space-y-2 px-3">
        {picks.map((p) => {
          const minUsd = Number(p.min_stake_usd);
          const id = `vip-${p.id}`;
          const picked = isPicked(id);
          return (
            <div key={p.id} className="surface-card rounded-xl border border-gold/40 p-3">
              <p className="text-[11px] text-muted-foreground">
                {p.league || "VIP"} · {fmt(p.commence_time)}
              </p>
              <p className="mt-0.5 text-sm font-semibold">{p.match_name}</p>
              <p className="mt-1 text-xs text-gold">
                {p.market}: {p.pick}
              </p>
              {p.note && <p className="mt-1 text-[11px] text-muted-foreground">{p.note}</p>}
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
                  onClick={() =>
                    toggle({
                      id,
                      eventId: p.event_id ?? id,
                      sportKey: p.sport_key,
                      match: p.match_name,
                      league: p.league || "VIP",
                      market: p.market,
                      marketKey: `vip-${p.market_key}`,
                      pick: p.pick,
                      point: p.point === null ? null : Number(p.point),
                      odds: Number(p.odds),
                      commenceTime: p.commence_time,
                      minStakeUsd: minUsd,
                    })
                  }
                  className={cn(
                    "flex items-center gap-1 rounded-lg px-3 py-2 font-display text-xs font-bold",
                    picked
                      ? "border border-gold text-gold"
                      : "gold-gradient text-primary-foreground",
                  )}
                >
                  <Plus className="size-3.5" /> {Number(p.odds).toFixed(2)}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
