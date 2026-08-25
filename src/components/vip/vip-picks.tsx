import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Crown, Lock, Plus } from "lucide-react";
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

type Pick = Awaited<ReturnType<typeof getVipPicks>>[number];

/** Pronósticos publicados por el equipo VIP para cuentas en mantenimiento. */
export function VipPicks() {
  const { user, membershipActive, toggle, isPicked } = useApp();
  const { toLocal } = useFx();
  const navigate = useNavigate();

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
        Analizados por soporte. Por seguridad, la selección y la cuota permanecen ocultas: agrégalo
        al boleto y apuéstalo respetando el monto mínimo. Solo las cuentas con membresía activa
        pueden jugarlos, y no se pueden pagar con el bono.
      </p>
      <div className="mt-2 space-y-2 px-3">
        {groups.map((legs) => {
          const head = legs[0]!;
          const groupId = (head as { group_id?: string }).group_id ?? head.id;
          const minUsd = Number(head.min_stake_usd);
          const ids = legs.map((l) => `vip-${l.id}`);
          const picked = ids.every((id) => isPicked(id));
          return (
            <div key={groupId} className="surface-card rounded-xl border border-gold/40 p-3">
              <p className="text-[11px] font-bold text-gold">
                {legs.length > 1 ? `COMBINADA DE ${legs.length}` : "APUESTA SIMPLE"}
              </p>
              <div className="mt-1.5 space-y-2">
                {legs.map((p) => (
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
                ))}
              </div>
              {head.note && (
                <p className="mt-2 text-[11px] text-muted-foreground">{head.note}</p>
              )}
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
                  onClick={() => {
                    if (!membershipActive) {
                      toast.error("Membresía no activada", {
                        description:
                          "Para apostar los pronósticos VIP necesitas activar tu membresía.",
                        action: {
                          label: "Activar",
                          onClick: () => void navigate({ to: "/membership" }),
                        },
                      });
                      return;
                    }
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
                        commenceTime: p.commence_time,
                        minStakeUsd: minUsd,
                        hidden: true,
                      }),
                    );
                  }}
                  className={cn(
                    "flex items-center gap-1 rounded-lg px-3 py-2 font-display text-xs font-bold",
                    !membershipActive
                      ? "border border-gold/60 text-gold"
                      : picked
                        ? "border border-gold text-gold"
                        : "gold-gradient text-primary-foreground",
                  )}
                >
                  {!membershipActive ? (
                    <>
                      <Lock className="size-3.5" /> AGREGAR AL BOLETO
                    </>
                  ) : (
                    <>
                      <Plus className="size-3.5" /> {picked ? "EN EL BOLETO" : "AGREGAR AL BOLETO"}
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
