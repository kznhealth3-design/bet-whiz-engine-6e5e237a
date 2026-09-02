import { useQuery } from "@tanstack/react-query";
import { Crown } from "lucide-react";
import { getVipPicks } from "@/lib/betting.functions";
import { useApp } from "@/lib/store";
import { groupPicks, VipPickCard, type VipPickRow } from "@/components/vip/vip-pick-card";

/** Pronósticos publicados por el equipo VIP; visibles para todos los usuarios. */
export function VipPicks() {
  const { user } = useApp();

  const { data: picks = [] } = useQuery({
    queryKey: ["vip-picks", user?.id],
    enabled: !!user,
    queryFn: () => getVipPicks(),
    refetchInterval: 60_000,
  });

  if (!user || picks.length === 0) return null;

  const all = groupPicks(picks as unknown as VipPickRow[]);
  const isSettled = (legs: VipPickRow[]) => legs.every((p) => p.result === "ganada");
  const settledAt = (legs: VipPickRow[]) =>
    Math.max(...legs.map((p) => (p.settled_at ? new Date(p.settled_at).getTime() : 0)));
  // En la portada solo se muestra el último pronóstico VIP liquidado.
  const lastSettled = all
    .filter(isSettled)
    .sort((a, b) => settledAt(b) - settledAt(a))
    .slice(0, 1);
  const groups = [...all.filter((legs) => !isSettled(legs)), ...lastSettled];

  if (groups.length === 0) return null;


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
        {groups.map((legs) => (
          <VipPickCard key={legs[0]!.group_id ?? legs[0]!.id} legs={legs} />
        ))}
      </div>
    </section>
  );
}
