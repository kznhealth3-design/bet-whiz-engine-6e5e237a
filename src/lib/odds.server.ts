export type Outcome = { name: string; price: number; point?: number };
export type MarketKey = "h2h" | "spreads" | "totals" | "btts" | "draw_no_bet" | "h2h_3_way";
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
const MARKETS = "h2h,spreads,totals";
const FALLBACK_MARKETS = "h2h";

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
      const key = market.key as MarketKey;
      if (!["h2h", "spreads", "totals", "btts", "draw_no_bet", "h2h_3_way"].includes(key)) continue;
      marketCount += 1;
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
    marketCount: Object.keys(markets).length,
  };
}

function key() {
  return process.env["ODDS_API_KEY"] ?? "";
}

export async function fetchOdds(sportKey: string, limit = 40): Promise<NormalizedEvent[]> {
  const apiKey = key();
  if (!apiKey) return [];
  const build = (markets: string) =>
    `${BASE}/sports/${sportKey}/odds/?apiKey=${apiKey}&regions=eu,uk,us&markets=${markets}&oddsFormat=decimal&dateFormat=iso`;
  let res = await fetch(build(MARKETS));
  // Some sports (tennis, boxing, esports) only support head-to-head markets.
  if (!res.ok) res = await fetch(build(FALLBACK_MARKETS));
  if (!res.ok) return [];
  const data = (await res.json()) as RawEvent[];
  return data
    .slice(0, limit)
    .map(normalize)
    .filter((e) => Object.keys(e.markets).length > 0);
}

/** Fetch several leagues at once so the feed is never nearly empty. */
export async function fetchOddsMulti(sportKeys: string[], limit = 60): Promise<NormalizedEvent[]> {
  const lists = await Promise.all(sportKeys.map((k) => fetchOdds(k, limit)));
  return lists
    .flat()
    .sort((a, b) => +new Date(a.commenceTime) - +new Date(b.commenceTime))
    .slice(0, limit);
}

export type ScoreEvent = {
  id: string;
  sportKey: string;
  league: string;
  home: string;
  away: string;
  commenceTime: string;
  completed: boolean;
  homeScore: number | null;
  awayScore: number | null;
};

type RawScore = {
  id: string;
  sport_key: string;
  sport_title: string;
  home_team: string;
  away_team: string;
  commence_time: string;
  completed: boolean;
  scores?: Array<{ name: string; score: string }> | null;
};

function toScore(e: RawScore): ScoreEvent {
  const find = (n: string) => {
    const s = e.scores?.find((x) => x.name === n)?.score;
    return s === undefined || s === null ? null : Number(s);
  };
  return {
    id: e.id,
    sportKey: e.sport_key,
    league: e.sport_title,
    home: e.home_team,
    away: e.away_team,
    commenceTime: e.commence_time,
    completed: e.completed,
    homeScore: find(e.home_team),
    awayScore: find(e.away_team),
  };
}

export async function fetchScoresRaw(sportKey: string, daysFrom = 3): Promise<ScoreEvent[]> {
  const apiKey = key();
  if (!apiKey) return [];
  const res = await fetch(
    `${BASE}/sports/${sportKey}/scores/?apiKey=${apiKey}&daysFrom=${daysFrom}&dateFormat=iso`,
  );
  if (!res.ok) return [];
  const data = (await res.json()) as RawScore[];
  return data.map(toScore);
}

/** Live (in-play) games only: started, not completed, with a score. */
export async function fetchScores(sportKey: string) {
  const all = await fetchScoresRaw(sportKey, 1);
  return all
    .filter((e) => !e.completed && e.homeScore !== null && +new Date(e.commenceTime) <= Date.now())
    .slice(0, 20)
    .map((e) => ({
      id: e.id,
      league: e.league,
      home: e.home,
      away: e.away,
      commenceTime: e.commenceTime,
      homeScore: e.homeScore ?? 0,
      awayScore: e.awayScore ?? 0,
    }));
}

export async function fetchScoresMulti(sportKeys: string[]) {
  const lists = await Promise.all(sportKeys.map((k) => fetchScores(k)));
  return lists.flat();
}

/** All sports/leagues currently offered by the odds provider. */
export async function fetchSportsCatalog() {
  const apiKey = key();
  if (!apiKey) return [];
  const res = await fetch(`${BASE}/sports/?apiKey=${apiKey}&all=false`);
  if (!res.ok) return [];
  return (await res.json()) as Array<{
    key: string;
    group: string;
    title: string;
    description: string;
    active: boolean;
    has_outrights: boolean;
  }>;
}
