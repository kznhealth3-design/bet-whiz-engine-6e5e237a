import { useState, useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Globe } from "lucide-react";
import { getOddsMulti, getLiveScoresMulti } from "@/lib/odds.functions";
import { SPORTS } from "@/lib/sports";
import { EventCard } from "@/components/vip/event-card";
import { ApiBanner } from "@/components/vip/api-banner";
import { EventSearch } from "@/components/vip/event-search";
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

function matchesQuery(e: { home: string; away: string; league: string }, q: string) {
  const term = q.trim().toLowerCase();
  if (!term) return true;
  return (
    e.home.toLowerCase().includes(term) ||
    e.away.toLowerCase().includes(term) ||
    e.league.toLowerCase().includes(term)
  );
}

function LivePage() {
  const [sport, setSport] = useState(SPORTS[0]!);
  const [query, setQuery] = useState("");
  const keys = sport.leagues.map((l) => l.key);

  const { data: events = [], isLoading } = useQuery({
    queryKey: ["odds", keys],
    queryFn: () => getOddsMulti({ data: { sportKeys: keys, limit: 60 } }),
    staleTime: 45_000,
    refetchInterval: 45_000,
  });

  const { data: scores = [] } = useQuery({
    queryKey: ["scores", keys],
    queryFn: () => getLiveScoresMulti({ data: { sportKeys: keys } }),
    refetchInterval: 90_000,
  });

  const scoreMap = new Map(scores.map((s) => [s.id, s]));
  const liveEvents = useMemo(
    () => events.filter((e) => scoreMap.has(e.id) && matchesQuery(e, query)),
    [events, scores, query],
  );
  const upcoming = useMemo(
    () => events.filter((e) => !scoreMap.has(e.id) && matchesQuery(e, query)),
    [events, scores, query],
  );

  return (
    <div className="pb-4">
      <div className="hide-scrollbar flex gap-2 overflow-x-auto px-3 py-3">
        {SPORTS.map((s) => (
          <button
            key={s.key}
            onClick={() => {
              setSport(s);
              setQuery("");
            }}
            className={cn(
              "shrink-0 rounded-full border border-border px-3.5 py-1.5 text-xs font-medium",
              sport.key === s.key
                ? "gold-gradient text-primary-foreground"
                : "text-muted-foreground",
            )}
          >
            {s.icon} {s.label}
          </button>
        ))}
      </div>

      <div className="px-3 pb-3">
        <EventSearch
          value={query}
          onChange={setQuery}
          placeholder={`Buscar en ${sport.label}...`}
        />
        <Link
          to="/marcadores"
          className="mt-2 flex items-center justify-center gap-2 rounded-lg border border-border py-2 text-[11px] font-bold uppercase tracking-wide text-gold"
        >
          <Globe className="size-3.5" /> Ver todos los partidos y cuotas del mundo
        </Link>
      </div>


      <ApiBanner show={!isLoading && events.length === 0} />

      <section className="surface-card mx-3 overflow-hidden rounded-xl">
        <div className="flex items-center gap-2 border-b border-border px-3 py-3">
          <span className="live-dot size-2 rounded-full bg-live" />
          <h1 className="font-display text-sm font-bold">
            EN VIVO AHORA · <span className="text-gold">{sport.label}</span>
          </h1>
        </div>
        {isLoading && (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">Cargando cuotas…</p>
        )}
        {!isLoading && liveEvents.length === 0 && (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">
            No hay partidos en juego ahora mismo en {sport.label}.
          </p>
        )}
        {liveEvents.map((e) => {
          const sc = scoreMap.get(e.id);
          return (
            <EventCard
              key={e.id}
              e={e}
              live
              score={sc ? { homeScore: sc.homeScore, awayScore: sc.awayScore } : undefined}
            />
          );
        })}
      </section>

      <section className="surface-card mx-3 mt-3 overflow-hidden rounded-xl">
        <div className="border-b border-border px-3 py-3">
          <h2 className="font-display text-sm font-bold">
            PRÓXIMOS EVENTOS · <span className="text-gold">{upcoming.length}</span>
          </h2>
        </div>
        {!isLoading && upcoming.length === 0 && (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">
            No hay eventos programados para {sport.label}.
          </p>
        )}
        {upcoming.map((e) => (
          <EventCard key={e.id} e={e} />
        ))}
      </section>
    </div>
  );
}
