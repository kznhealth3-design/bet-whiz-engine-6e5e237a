import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { getOdds } from "@/lib/odds.functions";
import { SPORTS } from "@/lib/sports";
import { DEMO_LIVE } from "@/lib/demo-data";
import { LiveRow } from "@/components/vip/match-rows";
import { OddsButton } from "@/components/vip/odds-button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/live")({
  head: () => ({
    meta: [
      { title: "En Vivo | VIPBET apuestas en directo" },
      {
        name: "description",
        content:
          "Sigue los partidos en directo y apuesta con cuotas actualizadas al segundo en VIPBET.",
      },
      { property: "og:title", content: "Apuestas en vivo | VIPBET" },
      {
        property: "og:description",
        content: "Marcadores en directo y cuotas en tiempo real de las mejores ligas.",
      },
    ],
  }),
  component: LivePage,
});

function LivePage() {
  const [sport, setSport] = useState(SPORTS[0]!);
  const { data, isLoading } = useQuery({
    queryKey: ["odds", sport.oddsKey],
    queryFn: () => getOdds({ data: { sportKey: sport.oddsKey, limit: 15 } }),
    staleTime: 60_000,
  });

  return (
    <div className="pb-4">
      <div className="hide-scrollbar flex gap-2 overflow-x-auto px-3 py-3">
        {SPORTS.map((s) => (
          <button
            key={s.key}
            onClick={() => setSport(s)}
            className={cn(
              "shrink-0 rounded-full border border-border px-3.5 py-1.5 text-xs font-medium",
              sport.key === s.key ? "gold-gradient text-primary-foreground" : "text-muted-foreground",
            )}
          >
            {s.icon} {s.label}
          </button>
        ))}
      </div>

      <section className="surface-card mx-3 overflow-hidden rounded-xl">
        <div className="flex items-center gap-2 border-b border-border px-3 py-3">
          <span className="live-dot size-2 rounded-full bg-live" />
          <h1 className="font-display text-sm font-bold">EN VIVO AHORA</h1>
        </div>
        {DEMO_LIVE.map((m) => (
          <LiveRow key={m.id} m={m} />
        ))}
      </section>

      <section className="surface-card mx-3 mt-3 overflow-hidden rounded-xl">
        <div className="border-b border-border px-3 py-3">
          <h2 className="font-display text-sm font-bold">
            MERCADOS REALES · <span className="text-gold">{sport.label}</span>
          </h2>
        </div>
        {isLoading && (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">Cargando cuotas…</p>
        )}
        {!isLoading && (data?.length ?? 0) === 0 && (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">
            No hay eventos disponibles ahora mismo para {sport.label}.
          </p>
        )}
        {data?.map((e) => (
          <div key={e.id} className="border-b border-border/70 px-3 py-3 last:border-b-0">
            <p className="mb-2 text-[11px] text-muted-foreground">
              {e.league} <span className="px-1 text-border">•</span>{" "}
              {new Date(e.commenceTime).toLocaleString("es", {
                day: "2-digit",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{e.home}</p>
                <p className="truncate text-sm font-medium">{e.away}</p>
              </div>
              <div className="flex w-[52%] shrink-0 gap-1.5">
                {(e.markets.h2h ?? []).slice(0, 3).map((o, i) => (
                  <OddsButton
                    key={o.name}
                    label={o.name === e.home ? "1" : o.name === e.away ? "2" : "X"}
                    selection={{
                      id: `${e.id}-${i}`,
                      eventId: e.id,
                      match: `${e.home} vs ${e.away}`,
                      league: e.league,
                      market: "Ganador",
                      pick: o.name,
                      odds: o.price,
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
