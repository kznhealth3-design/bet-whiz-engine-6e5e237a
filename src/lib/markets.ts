import type { NormalizedEvent, Outcome } from "@/lib/odds.server";

export const MARKET_LABEL: Record<string, string> = {
  h2h: "Ganador del partido",
  h2h_3_way: "Ganador (1X2)",
  totals: "Total de goles/puntos",
  spreads: "Hándicap",
  btts: "Ambos anotan",
  draw_no_bet: "Empate no válida",
  double_chance: "Doble oportunidad",
  totals_alt: "Más/Menos alternativos",
  odd_even: "Total par o impar",
  correct_score: "Marcador exacto",
  team_total_home: "Total del local",
  team_total_away: "Total del visitante",
  clean_sheet_home: "Local sin recibir gol",
  clean_sheet_away: "Visitante sin recibir gol",
  winning_margin: "Margen de victoria",
  result_btts: "Resultado y ambos anotan",
  dc_btts: "Doble oportunidad y ambos anotan",
  result_totals: "Resultado y total de goles",
  total_goals_band: "Rango de goles",
  win_to_nil: "Gana sin recibir gol",
};

/** Etiqueta corta y visible del pronóstico (revela la selección). */
export function outcomeLabel(marketKey: string, o: Outcome, e: { home: string; away: string }) {
  if (marketKey === "h2h" || marketKey === "h2h_3_way" || marketKey === "draw_no_bet") {
    if (o.name === e.home) return "1 · Local";
    if (o.name === e.away) return "2 · Visitante";
    return "X · Empate";
  }
  if (marketKey === "odd_even") return o.name === "Odd" ? "Impar" : "Par";
  if (marketKey === "correct_score") return o.name;
  if (marketKey === "clean_sheet_home" || marketKey === "clean_sheet_away")
    return o.name === "Yes" ? "Sí" : "No";
  if (marketKey === "winning_margin") return o.name === "Draw" ? "Empate" : o.name;
  if (marketKey === "totals" || marketKey === "totals_alt" || marketKey.startsWith("team_total"))
    return `${o.name === "Over" ? "Más de" : "Menos de"} ${o.point ?? ""}`;
  if (marketKey === "spreads")
    return `${o.name} ${o.point && o.point > 0 ? "+" : ""}${o.point ?? ""}`;
  if (marketKey === "btts") return o.name === "Yes" ? "Sí" : "No";
  if (marketKey === "result_btts" || marketKey === "dc_btts")
    return o.name.replace("Yes", "Sí").replace("No", "No");
  if (marketKey === "result_totals")
    return o.name
      .replace("Over", `Más de ${o.point ?? ""}`)
      .replace("Under", `Menos de ${o.point ?? ""}`);
  if (marketKey === "total_goals_band") return o.name;
  if (marketKey === "win_to_nil") return o.name;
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
