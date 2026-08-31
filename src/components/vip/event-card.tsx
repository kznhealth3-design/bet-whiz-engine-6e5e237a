import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { OddsButton } from "./odds-button";
import { TeamLogo } from "./team-logo";
import type { NormalizedEvent, Outcome } from "@/lib/odds.server";
import type { Selection } from "@/lib/store";
import { cn } from "@/lib/utils";

const MARKET_LABEL: Record<string, string> = {
  h2h: "Ganador del partido",
  h2h_3_way: "Ganador (1X2)",
  totals: "Total de goles/puntos",
  spreads: "Hándicap",
  btts: "Ambos anotan",
  draw_no_bet: "Empate no válida",
  double_chance: "Doble oportunidad",
};

function pickLabel(marketKey: string, o: Outcome, e: NormalizedEvent) {
  if (marketKey === "h2h" || marketKey === "h2h_3_way" || marketKey === "draw_no_bet") {
    if (o.name === e.home) return "1";
    if (o.name === e.away) return "2";
    return "X";
  }
  if (marketKey === "totals") return `${o.name === "Over" ? "Más" : "Menos"} ${o.point ?? ""}`;
  if (marketKey === "spreads")
    return `${o.name === e.home ? "1" : "2"} ${o.point && o.point > 0 ? "+" : ""}${o.point ?? ""}`;
  if (marketKey === "btts") return o.name === "Yes" ? "Sí" : "No";
  return o.name;
}

/** Show odds in the familiar 1 · X · 2 order. */
function orderOutcomes(outcomes: Outcome[], e: NormalizedEvent) {
  const rank = (o: Outcome) => (o.name === e.home ? 0 : o.name === e.away ? 2 : 1);
  return [...outcomes].sort((a, b) => rank(a) - rank(b));
}

export function EventCard({
  e,
  score,
  live = false,
}: {
  e: NormalizedEvent;
  score?: { homeScore: number; awayScore: number; clock?: string | null } | undefined;
  live?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const entries = Object.entries(e.markets) as [string, Outcome[]][];
  const main = entries.find(([k]) => k === "h2h") ?? entries[0];
  const extra = entries.filter(([k]) => k !== main?.[0]);

  const makeSel = (marketKey: string, o: Outcome): Selection => ({
    id: `${e.id}-${marketKey}-${o.name}-${o.point ?? ""}`,
    eventId: e.id,
    sportKey: e.sportKey,
    match: `${e.home} vs ${e.away}`,
    league: e.league,
    market: MARKET_LABEL[marketKey] ?? marketKey,
    marketKey,
    pick: o.name,
    point: o.point ?? null,
    odds: o.price,
    commenceTime: e.commenceTime,
  });

  return (
    <div className="border-b border-border/70 px-3 py-3 last:border-b-0">
      <p className="mb-2 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
        {e.league} <span className="text-border">•</span>{" "}
        {live ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-live px-2 py-0.5 text-[10px] font-bold text-white">
            <span className="live-dot size-1 rounded-full bg-white" />
            EN VIVO
            {score?.clock ? ` ${score.clock}` : ""}
          </span>
        ) : (
          new Date(e.commenceTime).toLocaleString("es", {
            day: "2-digit",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          })
        )}
      </p>
      <div className="flex items-center gap-3">
        <Link
          to="/event/$id"
          params={{ id: e.id }}
          className="min-w-0 flex-1 text-left active:opacity-70"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-1.5">
              <TeamLogo src={e.homeLogo} name={e.home} />
              <span className="truncate text-sm font-medium">{e.home}</span>
            </span>
            {score && <span className="text-sm font-bold text-gold">{score.homeScore}</span>}
          </div>
          <div className="mt-1 flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-1.5">
              <TeamLogo src={e.awayLogo} name={e.away} />
              <span className="truncate text-sm font-medium">{e.away}</span>
            </span>
            {score && <span className="text-sm font-bold">{score.awayScore}</span>}
          </div>
          <span className="mt-1 block text-[10px] text-gold">Ver todos los mercados →</span>
        </Link>

        <div className="flex w-[52%] shrink-0 gap-1.5">
          {main ? (
            orderOutcomes(main[1], e)
              .slice(0, 3)
              .map((o) => (
                <OddsButton
                  key={o.name}
                  label={pickLabel(main[0], o, e)}
                  selection={makeSel(main[0], o)}
                />
              ))
          ) : (
            <span className="flex h-11 flex-1 items-center justify-center rounded-md border border-dashed border-border bg-elevated text-[10px] text-muted-foreground">
              Cuotas próximamente
            </span>
          )}
        </div>

      </div>

      {extra.length > 0 && (
        <button
          onClick={() => setOpen((v) => !v)}
          className="mt-2 flex items-center gap-1 text-[11px] text-gold"
        >
          {open ? "Ocultar mercados" : `+${extra.length} mercados`}
          <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} />
        </button>
      )}

      {open &&
        extra.map(([k, outcomes]) => (
          <div key={k} className="mt-2">
            <p className="mb-1 text-[10px] uppercase tracking-wide text-muted-foreground">
              {MARKET_LABEL[k] ?? k}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {outcomes.slice(0, 6).map((o) => (
                <OddsButton
                  key={`${o.name}-${o.point ?? ""}`}
                  label={pickLabel(k, o, e)}
                  selection={makeSel(k, o)}
                  className="min-w-[30%] flex-none"
                />
              ))}
            </div>
          </div>
        ))}
    </div>
  );
}
