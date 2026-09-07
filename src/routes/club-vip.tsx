import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Crown, History, Send } from "lucide-react";
import { TELEGRAM_VIP_URL } from "@/lib/vip";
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

  // El historial se agrupa por día de publicación: todos los pronósticos
  // enviados el mismo día quedan bajo la misma fecha.
  const dayKey = (legs: VipPickRow[]) => {
    const raw = legs[0]!.created_at ?? legs[0]!.commence_time ?? null;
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

      <div className="px-3">
        <a
          href={TELEGRAM_VIP_URL}
          target="_blank"
          rel="noreferrer"
          className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-gold/40 bg-gold/10 py-3 font-display text-sm font-bold text-gold transition-colors hover:bg-gold/20"
        >
          <Send className="size-4" />
          UNIRME AL GRUPO VIP DE TELEGRAM
        </a>
      </div>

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
                {historyByDay[day]!.map((legs) => (
                  <VipPickCard key={legs[0]!.group_id ?? legs[0]!.id} legs={legs} />
                ))}
              </div>
            ))
          )}
        </div>

      </section>
    </main>
  );
}
