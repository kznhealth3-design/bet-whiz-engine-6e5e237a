export type Outcome = { name: string; price: number; point?: number };
export type MarketKey = "h2h" | "spreads" | "totals";
export type NormalizedEvent = {
  id: string;
  sportKey: string;
  sportTitle: string;
  league: string;
  home: string;
  away: string;
  commenceTime: string;
  markets: Partial<Record<MarketKey, Outcome[]>>;
  marketCount: number;
};

const BASE = "https://api.the-odds-api.com/v4";

type RawEvent = {
  id: string;
  sport_key: string;
  sport_title: string;
  commence_time: string;
  home_team: string;
  away_team: string;
  bookmakers?: Array<{
    markets?: Array<{
      key: string;
      outcomes?: Array<{ name: string; price: number; point?: number }>;
    }>;
  }>;
};

function normalize(raw: RawEvent): NormalizedEvent {
  const markets: Partial<Record<MarketKey, Outcome[]>> = {};
  let marketCount = 0;
  for (const bookmaker of raw.bookmakers ?? []) {
    for (const market of bookmaker.markets ?? []) {
      marketCount += 1;
      const key = market.key as MarketKey;
      if (!["h2h", "spreads", "totals"].includes(key)) continue;
      if (markets[key]) continue;
      markets[key] = (market.outcomes ?? []).map((o) => ({
        name: o.name,
        price: o.price,
        ...(o.point !== undefined ? { point: o.point } : {}),
      }));
    }
  }
  return {
    id: raw.id,
    sportKey: raw.sport_key,
    sportTitle: raw.sport_title,
    league: raw.sport_title,
    home: raw.home_team,
    away: raw.away_team,
    commenceTime: raw.commence_time,
    markets,
    marketCount: Math.max(marketCount * 8, 12),
  };
}

export async function fetchOdds(sportKey: string, limit = 20): Promise<NormalizedEvent[]> {
  const apiKey = process.env["ODDS_API_KEY"];
  if (!apiKey) return [];
  const url = `${BASE}/sports/${sportKey}/odds/?apiKey=${apiKey}&regions=eu&markets=h2h,totals&oddsFormat=decimal&dateFormat=iso`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const data = (await res.json()) as RawEvent[];
  return data
    .slice(0, limit)
    .map(normalize)
    .filter((e) => (e.markets.h2h?.length ?? 0) > 0);
}

export async function fetchScores(sportKey: string) {
  const apiKey = process.env["ODDS_API_KEY"];
  if (!apiKey) return [];
  const res = await fetch(
    `${BASE}/sports/${sportKey}/scores/?apiKey=${apiKey}&daysFrom=1&dateFormat=iso`,
  );
  if (!res.ok) return [];
  const data = (await res.json()) as Array<{
    id: string;
    sport_title: string;
    home_team: string;
    away_team: string;
    commence_time: string;
    completed: boolean;
    scores?: Array<{ name: string; score: string }> | null;
  }>;
  return data
    .filter((e) => !e.completed && e.scores)
    .slice(0, 12)
    .map((e) => ({
      id: e.id,
      league: e.sport_title,
      home: e.home_team,
      away: e.away_team,
      commenceTime: e.commence_time,
      homeScore: Number(e.scores?.find((s) => s.name === e.home_team)?.score ?? 0),
      awayScore: Number(e.scores?.find((s) => s.name === e.away_team)?.score ?? 0),
    }));
}
