import { useState, useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { SPORTS, type Sport } from "@/lib/sports";
import { getOddsMulti } from "@/lib/odds.functions";
import { oddsQueryKey } from "@/lib/fixture-selection";
import { EventCard } from "@/components/vip/event-card";
import { EventSearch } from "@/components/vip/event-search";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/sports")({
  head: () => ({
    meta: [
      { title: "Deportes y ligas | VIPBET" },
      {
        name: "description",
        content:
          "Explora fútbol, baloncesto, tenis, eSports y boxeo con miles de mercados y cuotas premium.",
      },
      { property: "og:title", content: "Deportes | VIPBET" },
      { property: "og:description", content: "Miles de mercados en las ligas más importantes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SportsPage,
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

function SportsPage() {
  const [sport, setSport] = useState<Sport>(SPORTS[0]!);
  const [league, setLeague] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const keys = sport.leagues.map((l) => l.key);

  const { data: events = [], isLoading } = useQuery({
    queryKey: oddsQueryKey(keys, 500),
    queryFn: () => getOddsMulti({ data: { sportKeys: keys, limit: 500 } }),
    staleTime: 90_000,
    refetchInterval: 90_000,
  });

  const counts = new Map<string, number>();
  for (const e of events) counts.set(e.sportKey, (counts.get(e.sportKey) ?? 0) + 1);
  const list = useMemo(() => {
    const base = league ? events.filter((e) => e.sportKey === league) : events;
    return base.filter((e) => matchesQuery(e, query));
  }, [events, league, query]);

  return (
    <div className="px-3 pb-4 pt-3">
      <h1 className="font-display text-lg font-bold">DEPORTES</h1>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {SPORTS.map((s) => (
          <button
            key={s.key}
            onClick={() => {
              setSport(s);
              setLeague(null);
              setQuery("");
            }}
            className={cn(
              "surface-card flex flex-col items-center gap-2 rounded-xl py-4 text-xs",
              sport.key === s.key && "border-gold/70 text-gold",
            )}
          >
            <span className="text-2xl">{s.icon}</span>
            {s.label}
          </button>
        ))}
      </div>

      <EventSearch
        value={query}
        onChange={setQuery}
        placeholder={`Buscar en ${sport.label}...`}
        className="mt-3"
      />

      <h2 className="mt-5 font-display text-sm font-bold">LIGAS DE {sport.label.toUpperCase()}</h2>
      <Select
        value={league ?? "all"}
        onValueChange={(v) => setLeague(v === "all" ? null : v)}
      >
        <SelectTrigger className="mt-2 w-full border-border bg-elevated text-sm">
          <SelectValue placeholder="Todas las ligas" />
        </SelectTrigger>
        <SelectContent className="max-h-80">
          <SelectItem value="all" className="text-sm">
            Todas las ligas ({events.length})
          </SelectItem>
          {sport.leagues.map((l) => (
            <SelectItem key={l.key} value={l.key} className="text-sm">
              {l.label} ({counts.get(l.key) ?? 0})
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <h2 className="mt-5 font-display text-sm font-bold">MERCADOS DISPONIBLES</h2>
      <div className="surface-card mt-2 overflow-hidden rounded-xl">
        {isLoading && (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">Cargando eventos…</p>
        )}
        {!isLoading && list.length === 0 && (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">
            No hay eventos disponibles en esta selección.
          </p>
        )}
        {list.map((e) => (
          <EventCard key={e.id} e={e} />
        ))}
      </div>
    </div>
  );
}
