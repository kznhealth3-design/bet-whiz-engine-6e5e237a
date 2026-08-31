import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { getEvent } from "@/lib/odds.functions";
import { OddsButton } from "@/components/vip/odds-button";
import { TeamLogo } from "@/components/vip/team-logo";
import { marketName, outcomeLabel, orderOutcomes } from "@/lib/markets";
import type { Outcome, NormalizedEvent } from "@/lib/odds.server";
import type { Selection } from "@/lib/store";

export const Route = createFileRoute("/event/$id")({
  head: () => ({
    meta: [
      { title: "Mercados y cuotas del partido | APUESTAVIP" },
      {
        name: "description",
        content:
          "Todos los mercados disponibles del partido: 1X2, hándicap, más/menos, marcador exacto y mucho más.",
      },
      { property: "og:title", content: "Mercados del partido | APUESTAVIP" },
      {
        property: "og:description",
        content: "Consulta todas las cuotas y mercados del partido y arma tu boleto.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: EventPage,
});

function EventPage() {
  const { id } = Route.useParams();
  const { data: ev, isLoading } = useQuery({
    queryKey: ["event", id],
    queryFn: () => getEvent({ data: { eventId: id } }),
    staleTime: 8_000,
    refetchInterval: (query) => query.state.data?.live ? 15_000 : 60_000,
    refetchIntervalInBackground: true,
  });

  if (isLoading)
    return <p className="px-4 py-16 text-center text-sm text-muted-foreground">Cargando mercados…</p>;

  if (!ev)
    return (
      <div className="px-4 py-16 text-center">
        <p className="text-sm text-muted-foreground">No encontramos este partido.</p>
        <Link to="/sports" className="mt-3 inline-block text-sm font-bold text-gold">
          Ver deportes
        </Link>
      </div>
    );

  const entries = Object.entries(ev.markets ?? {}) as [string, Outcome[]][];
  const asEvent = { home: ev.home, away: ev.away } as NormalizedEvent;

  const makeSel = (marketKey: string, o: Outcome): Selection => ({
    id: `${ev.id}-${marketKey}-${o.name}-${o.point ?? ""}`,
    eventId: ev.id,
    sportKey: ev.sportKey,
    match: `${ev.home} vs ${ev.away}`,
    league: ev.league,
    market: marketName(marketKey),
    marketKey,
    pick: o.name,
    point: o.point ?? null,
    odds: o.price,
    commenceTime: ev.commenceTime,
  });

  return (
    <div className="px-3 pb-6 pt-3">
      <button
        onClick={() => window.history.back()}
        className="mb-3 flex items-center gap-1.5 text-xs text-muted-foreground"
      >
        <ArrowLeft className="size-4" /> Volver
      </button>

      <div className="surface-card rounded-xl p-4">
        <p className="flex items-center gap-2 text-[11px] text-muted-foreground">
          {ev.live && <span className="live-dot size-1.5 rounded-full bg-live" />}
          {ev.league} <span className="text-border">•</span>{" "}
          {ev.live
            ? "EN VIVO"
            : new Date(ev.commenceTime).toLocaleString("es", {
                day: "2-digit",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
              })}
        </p>
        <h1 className="mt-2 flex flex-wrap items-center gap-2 font-display text-base font-bold leading-tight">
          <TeamLogo src={ev.homeLogo} name={ev.home} className="size-6" />
          {ev.home} <span className="text-muted-foreground">vs</span> {ev.away}
          <TeamLogo src={ev.awayLogo} name={ev.away} className="size-6" />
        </h1>
        {(ev.live || ev.completed) && (
          <p className="mt-1 font-display text-2xl font-bold text-gold">
            {ev.homeScore ?? 0} - {ev.awayScore ?? 0}
          </p>
        )}
        <p className="mt-1 text-[11px] text-muted-foreground">
          {entries.length} mercado(s) disponible(s)
        </p>
      </div>

      {entries.length === 0 && (
        <p className="surface-card mt-3 rounded-xl px-3 py-8 text-center text-sm text-muted-foreground">
          Todavía no hay cuotas publicadas para este partido.
        </p>
      )}

      <div className="mt-3 space-y-3">
        {entries.map(([key, outcomes]) => (
          <section key={key} className="surface-card rounded-xl p-3">
            <h2 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              {marketName(key)}
            </h2>
            <div className="grid grid-cols-3 gap-1.5">
              {orderOutcomes(outcomes, asEvent).map((o) => (
                <OddsButton
                  key={`${o.name}-${o.point ?? ""}`}
                  label={outcomeLabel(key, o, ev)}
                  selection={makeSel(key, o)}
                  className="flex-none"
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
