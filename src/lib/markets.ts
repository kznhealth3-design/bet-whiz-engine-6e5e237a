import type { NormalizedEvent, Outcome } from "@/lib/odds.server";

export const MARKET_LABEL: Record<string, string> = {
  h2h: "Ganador del partido",
  h2h_3_way: "Ganador (1X2)",
  totals: "Total de goles/puntos",
  spreads: "Hándicap",
  btts: "Ambos anotan",
  draw_no_bet: "Empate no válida",
  double_chance: "Doble oportunidad",
};

/** Etiqueta corta y visible del pronóstico (revela la selección). */
export function outcomeLabel(marketKey: string, o: Outcome, e: { home: string; away: string }) {
  if (marketKey === "h2h" || marketKey === "h2h_3_way" || marketKey === "draw_no_bet") {
    if (o.name === e.home) return "1 · Local";
    if (o.name === e.away) return "2 · Visitante";
    return "X · Empate";
  }
  if (marketKey === "totals") return `${o.name === "Over" ? "Más de" : "Menos de"} ${o.point ?? ""}`;
  if (marketKey === "spreads")
    return `${o.name} ${o.point && o.point > 0 ? "+" : ""}${o.point ?? ""}`;
  if (marketKey === "btts") return o.name === "Yes" ? "Sí" : "No";
  return o.name;
}

export const marketName = (key: string, fallback?: string) =>
  MARKET_LABEL[key] ?? fallback ?? key;

export const orderOutcomes = (outcomes: Outcome[], e: NormalizedEvent) => {
  const rank = (o: Outcome) => (o.name === e.home ? 0 : o.name === e.away ? 2 : 1);
  return [...outcomes].sort((a, b) => rank(a) - rank(b));
};

/** Prefijo usado para marcar selecciones VIP cuyo pronóstico permanece oculto. */
export const VIP_MARKET_PREFIX = "VIP · ";
export const isVipMarket = (market?: string | null) =>
  Boolean(market?.startsWith(VIP_MARKET_PREFIX));
