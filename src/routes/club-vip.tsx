import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Crown, History } from "lucide-react";
import { getVipHistory, getVipPicks } from "@/lib/betting.functions";
import { useApp } from "@/lib/store";
import { groupPicks, VipPickCard, type VipPickRow } from "@/components/vip/vip-pick-card";

export const Route = createFileRoute("/club-vip")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Club VIP | Pronósticos e historial APUESTAVIP" },
      {
        name: "description",
        content:
          "Pronósticos VIP activos y el historial completo de resultados del Club VIP de APUESTAVIP.",
      },
      { property: "og:title", content: "Club VIP | APUESTAVIP" },
      { property: "og:description", content: "Pronósticos VIP activos e historial de resultados." },
    ],
  }),
  component: ClubVipPage,
});

function ClubVipPage() {
  const { user } = useApp();

  const { data: active = [] } = useQuery({
    queryKey: ["vip-picks", user?.id],
    enabled: !!user,
    queryFn: () => getVipPicks(),
    refetchInterval: 60_000,
  });

  const { data: history = [] } = useQuery({
    queryKey: ["vip-history", user?.id],
    enabled: !!user,
    queryFn: () => getVipHistory(),
    refetchInterval: 60_000,
  });

  const activeGroups = groupPicks(
    (active as unknown as VipPickRow[]).filter((p) => p.result !== "ganada" && !p.settled_at),
  );
  const historyGroups = groupPicks(history as unknown as VipPickRow[]);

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
              <VipPickCard key={legs[0]!.group_id ?? legs[0]!.id} legs={legs} />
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
          Todos los pronósticos liquidados, con resultado y cuota real.
        </p>
        <div className="mt-2 space-y-2 px-3">
          {historyGroups.length === 0 ? (
            <p className="rounded-xl border border-border bg-card p-4 text-center text-xs text-muted-foreground">
              Aún no hay pronósticos liquidados.
            </p>
          ) : (
            historyGroups.map((legs) => (
              <VipPickCard key={legs[0]!.group_id ?? legs[0]!.id} legs={legs} />
            ))
          )}
        </div>
      </section>
    </main>
  );
}
