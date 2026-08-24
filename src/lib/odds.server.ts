export type Outcome = { name: string; price: number; point?: number };
export type MarketKey =
  | "h2h"
  | "spreads"
  | "totals"
  | "totals_alt"
  | "btts"
  | "draw_no_bet"
  | "double_chance"
  | "h2h_3_way"
  | "odd_even"
  | "correct_score"
  | "team_total_home"
  | "team_total_away"
  | "clean_sheet_home"
  | "clean_sheet_away"
  | "winning_margin";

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

/**
 * Data provider: ESPN's public scoreboard feed. It needs no API key and has no
 * daily quota, and every scoreboard response already carries fixtures, live
 * scores and the sportsbook odds for each game, so one request per league and
 * day is enough to power the whole app.
 *
 * League keys look like "soccer:esp.1"; event ids look like
 * "soccer:esp.1:401879318" so any event can be re-fetched later for settlement.
 */
const BASE = "https://site.api.espn.com/apis/site/v2/sports";

const TTL = 10 * 60_000;
const LIVE_TTL = 60_000;
const cache = new Map<string, { at: number; data: unknown }>();

let apiState: { ok: boolean; message: string; remaining: number | null } = {
  ok: true,
  message: "",
  remaining: null,
};

export function getApiState() {
  return apiState;
}

function parseKey(sportKey: string): { sport: string; leagueId: string } {
  const [sport, leagueId] = sportKey.split(":");
  return { sport: sport ?? "soccer", leagueId: leagueId ?? "" };
}

/** Kept for compatibility with older callers. */
export function seasonFor(_sport: string): string {
  return String(new Date().getUTCFullYear());
}

/* -------------------------------- catalogue ------------------------------- */

/** Every league the app polls, grouped by ESPN sport path. */
export const PROVIDER_LEAGUES: Record<string, string[]> = {
  soccer: [
    "eng.1","eng.2","eng.3","eng.4","eng.fa","eng.league_cup","esp.1","esp.2","esp.copa_del_rey",
    "ita.1","ita.2","ita.coppa_italia","ger.1","ger.2","ger.dfb_pokal","fra.1","fra.2",
    "fra.coupe_de_france","por.1","ned.1","ned.2","bel.1","tur.1","gre.1","sco.1","sco.2","aut.1",
    "swe.1","den.1","nor.1","rus.1","chn.1","jpn.1","ksa.1","ind.1","aus.1","rsa.1",
    "usa.1","usa.open","usa.usl.1","mex.1","mex.2","arg.1","arg.2","arg.copa","bra.1","bra.2",
    "bra.copa_do_brazil","chi.1","col.1","col.copa","per.1","par.1","ecu.1","ven.1","bol.1",
    "uru.1","uru.2","crc.1","gua.1","hon.1","slv.1",
    "uefa.champions","uefa.europa","uefa.europa.conf","uefa.super_cup","uefa.nations","uefa.euro",
    "conmebol.libertadores","conmebol.sudamericana","conmebol.recopa","conmebol.america",
    "concacaf.champions_cup","concacaf.gold","concacaf.nations.league","concacaf.leagues.cup",
    "concacaf.central.american.cup","afc.champions","afc.asian.cup","caf.champions","caf.nations",
    "fifa.world","fifa.cwc","fifa.friendly","club.friendly",
  ],
  basketball: ["nba","wnba","nbb","acb","euroleague","lba","nbl","mens-college-basketball","fiba-americas"],
  football: ["nfl","college-football","cfl","ufl"],
  baseball: ["mlb","caribbean-series","mexican-winter-league","venezuelan-winter-league","dominican-winter-league","puerto-rican-winter-league","world-baseball-classic"],
  hockey: ["nhl","mens-college-hockey"],
};

export async function fetchSportsCatalog() {
  return [] as Array<{ key: string; title: string; group: string }>;
}

/* ---------------------------------- cache --------------------------------- */

async function dbRead(k: string): Promise<{ at: number; data: unknown } | null> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("feed_cache")
      .select("payload, updated_at")
      .eq("key", k)
      .maybeSingle();
    if (!data) return null;
    return {
      at: new Date(data.updated_at as string).getTime(),
      data: (data.payload as { v: unknown }).v,
    };
  } catch {
    return null;
  }
}

async function dbWrite(k: string, data: unknown) {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("feed_cache")
      .upsert({ key: k, payload: { v: data } as never, updated_at: new Date().toISOString() });
  } catch {
    /* best effort */
  }
}

function hasData(d: unknown) {
  return Array.isArray(d) ? d.length > 0 : Boolean(d);
}

async function cached<T>(k: string, fn: () => Promise<T>, ttl = TTL): Promise<T> {
  const hit = cache.get(k);
  if (hit && Date.now() - hit.at < ttl) return hit.data as T;

  let stale: { at: number; data: unknown } | null = hit ?? null;
  if (!stale) {
    stale = await dbRead(k);
    if (stale && hasData(stale.data)) {
      cache.set(k, stale);
      if (Date.now() - stale.at < ttl) return stale.data as T;
    }
  }

  const data = await fn();
  if (hasData(data)) {
    cache.set(k, { at: Date.now(), data });
    void dbWrite(k, data);
    return data;
  }
  if (stale && hasData(stale.data)) return stale.data as T;
  return data;
}

/* --------------------------------- fetching -------------------------------- */

export type ScoreEvent = {
  id: string;
  sportKey: string;
  leagueId: string;
  league: string;
  home: string;
  away: string;
  commenceTime: string;
  completed: boolean;
  live: boolean;
  homeScore: number | null;
  awayScore: number | null;
  markets?: Partial<Record<MarketKey, Outcome[]>>;
};

type EspnCompetitor = {
  homeAway?: string;
  score?: string | number;
  team?: { displayName?: string; shortDisplayName?: string; name?: string };
};
type EspnOddsSide = { open?: { odds?: string; line?: string }; close?: { odds?: string; line?: string } };
type EspnOdds = {
  overUnder?: number;
  moneyline?: { home?: EspnOddsSide; away?: EspnOddsSide; draw?: EspnOddsSide };
  pointSpread?: { home?: EspnOddsSide; away?: EspnOddsSide };
  total?: { over?: EspnOddsSide; under?: EspnOddsSide };
  homeTeamOdds?: { moneyLine?: number };
  awayTeamOdds?: { moneyLine?: number };
  drawOdds?: { moneyLine?: number };
  spread?: number;
};
type EspnEvent = {
  id?: string;
  date?: string;
  competitions?: Array<{
    date?: string;
    status?: { type?: { state?: string; completed?: boolean } };
    competitors?: EspnCompetitor[];
    odds?: EspnOdds[];
  }>;
};

/** American odds -> decimal odds. */
function toDecimal(v: unknown): number | null {
  const n = typeof v === "number" ? v : Number(String(v ?? "").replace(/[^\d+-.]/g, ""));
  if (!Number.isFinite(n) || n === 0) return null;
  const dec = n > 0 ? 1 + n / 100 : 1 + 100 / Math.abs(n);
  return Math.round(dec * 100) / 100;
}

function lineValue(v: unknown): number | null {
  const n = Number(String(v ?? "").replace(/[ou+]/gi, ""));
  return Number.isFinite(n) ? n : null;
}

function best(side: EspnOddsSide | undefined) {
  return side?.close?.odds ?? side?.open?.odds;
}

function fair(...prices: number[]): number | null {
  const inv = prices.reduce((a, p) => a + 1 / p, 0);
  if (!inv) return null;
  const d = 1 / inv;
  return d > 1.01 ? Math.round(d * 100) / 100 : null;
}

function marketsFrom(odds: EspnOdds | undefined, home: string, away: string) {
  const markets: Partial<Record<MarketKey, Outcome[]>> = {};
  if (!odds) return markets;

  const h = toDecimal(best(odds.moneyline?.home)) ?? toDecimal(odds.homeTeamOdds?.moneyLine);
  const a = toDecimal(best(odds.moneyline?.away)) ?? toDecimal(odds.awayTeamOdds?.moneyLine);
  const d = toDecimal(best(odds.moneyline?.draw)) ?? toDecimal(odds.drawOdds?.moneyLine);

  const h2h: Outcome[] = [];
  if (h) h2h.push({ name: home, price: h });
  if (d) h2h.push({ name: "Draw", price: d });
  if (a) h2h.push({ name: away, price: a });
  if (h2h.length >= 2) markets.h2h = h2h;

  if (h && a && d) {
    const dc: Outcome[] = [];
    const p1x = fair(h, d);
    const p12 = fair(h, a);
    const px2 = fair(d, a);
    if (p1x) dc.push({ name: "1X", price: p1x });
    if (p12) dc.push({ name: "12", price: p12 });
    if (px2) dc.push({ name: "X2", price: px2 });
    if (dc.length === 3) markets.double_chance = dc;

    const ph = 1 / h;
    const pa = 1 / a;
    const dnbH = Math.round(((ph + pa) / ph) * 100) / 100;
    const dnbA = Math.round(((ph + pa) / pa) * 100) / 100;
    if (dnbH > 1.01 && dnbA > 1.01)
      markets.draw_no_bet = [
        { name: home, price: dnbH },
        { name: away, price: dnbA },
      ];
  }

  const spreadHome = lineValue(odds.pointSpread?.home?.close?.line ?? odds.pointSpread?.home?.open?.line);
  const spreadAway = lineValue(odds.pointSpread?.away?.close?.line ?? odds.pointSpread?.away?.open?.line);
  const spH = toDecimal(best(odds.pointSpread?.home));
  const spA = toDecimal(best(odds.pointSpread?.away));
  if (spreadHome !== null && spreadAway !== null && spH && spA) {
    markets.spreads = [
      { name: home, price: spH, point: spreadHome },
      { name: away, price: spA, point: spreadAway },
    ];
  }

  const total =
    lineValue(odds.total?.over?.close?.line ?? odds.total?.over?.open?.line) ?? odds.overUnder ?? null;
  const over = toDecimal(best(odds.total?.over));
  const under = toDecimal(best(odds.total?.under));
  if (total !== null && over && under) {
    markets.totals = [
      { name: "Over", price: over, point: total },
      { name: "Under", price: under, point: total },
    ];
  }

  return markets;
}

function teamName(c: EspnCompetitor | undefined) {
  return c?.team?.displayName ?? c?.team?.shortDisplayName ?? c?.team?.name ?? "";
}

function score(c: EspnCompetitor | undefined): number | null {
  if (!c || c.score === undefined || c.score === null || c.score === "") return null;
  const n = Number(c.score);
  return Number.isFinite(n) ? n : null;
}

function toEvent(raw: EspnEvent, sport: string, league: string, leagueName: string): ScoreEvent | null {
  const comp = raw.competitions?.[0];
  const id = raw.id;
  if (!comp || !id) return null;
  const competitors = comp.competitors ?? [];
  const homeC = competitors.find((c) => c.homeAway === "home") ?? competitors[0];
  const awayC = competitors.find((c) => c.homeAway === "away") ?? competitors[1];
  const home = teamName(homeC);
  const away = teamName(awayC);
  if (!home || !away) return null;
  const state = comp.status?.type?.state ?? "pre";
  const completed = Boolean(comp.status?.type?.completed) || state === "post";
  return {
    id: `${sport}:${league}:${id}`,
    sportKey: `${sport}:${league}`,
    leagueId: league,
    league: leagueName,
    home,
    away,
    commenceTime: comp.date ?? raw.date ?? new Date().toISOString(),
    completed,
    live: state === "in",
    homeScore: score(homeC),
    awayScore: score(awayC),
    markets: marketsFrom(comp.odds?.[0], home, away),
  };
}

function ymd(offsetDays = 0) {
  return new Date(Date.now() + offsetDays * 864e5).toISOString().slice(0, 10).replace(/-/g, "");
}

async function getJson(url: string): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch(url, {
      headers: { accept: "application/json", "user-agent": "Mozilla/5.0" },
    });
    if (!res.ok) return null;
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** All events of one league for the next few days, odds included. */
async function leagueEvents(sport: string, league: string): Promise<ScoreEvent[]> {
  return cached(
    `espn:${sport}:${league}:${ymd()}`,
    async () => {
      const url = `${BASE}/${sport}/${league}/scoreboard?dates=${ymd()}-${ymd(4)}&limit=200`;
      const json = await getJson(url);
      if (!json) {
        apiState = { ok: false, remaining: null, message: "No se pudo contactar al proveedor de datos." };
        return [];
      }
      apiState = { ok: true, remaining: null, message: "" };
      const leagueName =
        ((json["leagues"] as Array<{ name?: string; abbreviation?: string }> | undefined)?.[0]?.name) ??
        league;
      const events = (json["events"] as EspnEvent[] | undefined) ?? [];
      return events
        .map((e) => toEvent(e, sport, league, leagueName))
        .filter((e): e is ScoreEvent => e !== null);
    },
    TTL,
  );
}

/** Same league but only in-play data, refreshed much more often. */
async function leagueLive(sport: string, league: string): Promise<ScoreEvent[]> {
  return cached(
    `espnlive:${sport}:${league}`,
    async () => {
      const json = await getJson(`${BASE}/${sport}/${league}/scoreboard?dates=${ymd()}`);
      if (!json) return [];
      const leagueName =
        ((json["leagues"] as Array<{ name?: string }> | undefined)?.[0]?.name) ?? league;
      const events = (json["events"] as EspnEvent[] | undefined) ?? [];
      return events
        .map((e) => toEvent(e, sport, league, leagueName))
        .filter((e): e is ScoreEvent => e !== null);
    },
    LIVE_TTL,
  );
}

/** Run promises with a small concurrency cap so a poll never stalls. */
async function pool<T>(items: string[], fn: (i: string) => Promise<T[]>, size = 8): Promise<T[]> {
  const out: T[] = [];
  let i = 0;
  const workers = Array.from({ length: Math.min(size, items.length) }, async () => {
    while (i < items.length) {
      const item = items[i++]!;
      try {
        out.push(...(await fn(item)));
      } catch {
        /* skip league */
      }
    }
  });
  await Promise.all(workers);
  return out;
}

async function sportFixtures(sport: string, leagues?: string[]): Promise<ScoreEvent[]> {
  const list = leagues ?? PROVIDER_LEAGUES[sport] ?? [];
  const base = await pool(list, (l) => leagueEvents(sport, l));
  const map = new Map(base.map((e) => [e.id, e]));
  // Refresh in-play games of the leagues that currently have one.
  const liveLeagues = [...new Set(base.filter((e) => e.live).map((e) => e.leagueId))];
  if (liveLeagues.length > 0) {
    for (const e of await pool(liveLeagues, (l) => leagueLive(sport, l))) map.set(e.id, e);
  }
  return [...map.values()];
}

function toNormalized(f: ScoreEvent): NormalizedEvent {
  const markets = f.markets ?? {};
  return {
    id: f.id,
    sportKey: f.sportKey,
    sportTitle: f.league,
    league: f.league,
    home: f.home,
    away: f.away,
    commenceTime: f.commenceTime,
    markets,
    marketCount: Object.keys(markets).length,
  };
}

function upcoming(fixtures: ScoreEvent[]) {
  const now = Date.now();
  return fixtures
    .filter((f) => !f.completed && +new Date(f.commenceTime) > now - 4 * 3600_000)
    .sort((a, b) => +new Date(a.commenceTime) - +new Date(b.commenceTime));
}

function order(list: ScoreEvent[]): NormalizedEvent[] {
  return list.map(toNormalized).sort((a, b) => {
    if (!!a.marketCount !== !!b.marketCount) return b.marketCount ? 1 : -1;
    return +new Date(a.commenceTime) - +new Date(b.commenceTime);
  });
}

/* ---------------------------------- public --------------------------------- */

export async function fetchOdds(sportKey: string, limit = 40): Promise<NormalizedEvent[]> {
  const { sport, leagueId } = parseKey(sportKey);
  const fixtures = await sportFixtures(sport, leagueId ? [leagueId] : undefined);
  return order(upcoming(fixtures).slice(0, limit));
}

export async function fetchOddsMulti(sportKeys: string[], limit = 60): Promise<NormalizedEvent[]> {
  const wanted = new Set(sportKeys);
  const bySport = new Map<string, string[]>();
  for (const k of sportKeys) {
    const { sport, leagueId } = parseKey(k);
    if (!leagueId) {
      bySport.set(sport, PROVIDER_LEAGUES[sport] ?? []);
      continue;
    }
    const cur = bySport.get(sport);
    if (cur && cur.length > 0 && cur === PROVIDER_LEAGUES[sport]) continue;
    bySport.set(sport, [...new Set([...(cur ?? []), leagueId])]);
  }
  const all = (
    await Promise.all([...bySport].map(([sport, leagues]) => sportFixtures(sport, leagues)))
  ).flat();
  const featured = upcoming(all.filter((f) => wanted.has(f.sportKey)));
  const rest = upcoming(all.filter((f) => !wanted.has(f.sportKey)));
  return order([...featured, ...rest].slice(0, limit));
}

export async function fetchScoresRaw(sportKey: string): Promise<ScoreEvent[]> {
  const { sport, leagueId } = parseKey(sportKey);
  return sportFixtures(sport, leagueId ? [leagueId] : undefined);
}

/**
 * Fetch specific events directly by id ("sport:league:id"). Works for games of
 * any date, so it is the source used to grade bets placed days ago.
 */
export async function fetchEventResults(eventIds: string[], ttl = 30 * 60_000): Promise<ScoreEvent[]> {
  const ids = [...new Set(eventIds.filter(Boolean))];
  const out: ScoreEvent[] = [];
  await pool(
    ids,
    async (eventId) => {
      const [sport, league, rawId] = eventId.split(":");
      if (!sport || !league || !rawId) return [];
      const ev = await cached(
        `espnres:${eventId}`,
        async () => {
          const json = await getJson(`${BASE}/${sport}/${league}/scoreboard?event=${rawId}`);
          const events = (json?.["events"] as EspnEvent[] | undefined) ?? [];
          const leagueName =
            ((json?.["leagues"] as Array<{ name?: string }> | undefined)?.[0]?.name) ?? league;
          const match = events.find((e) => e.id === rawId) ?? events[0];
          return match ? toEvent(match, sport, league, leagueName) : null;
        },
        ttl,
      );
      if (ev) out.push(ev);
      return [];
    },
    6,
  );
  return out;
}

/** Live (in-play) games only. */
export async function fetchScores(sportKey: string) {
  const { sport, leagueId } = parseKey(sportKey);
  const all = await sportFixtures(sport, leagueId ? [leagueId] : undefined);
  return all
    .filter((e) => e.live)
    .slice(0, 40)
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
  const sports = [...new Set(sportKeys.map((k) => parseKey(k).sport))];
  const lists = await Promise.all(sports.map((s) => fetchScores(s)));
  const map = new Map<string, (typeof lists)[number][number]>();
  for (const l of lists) for (const e of l) map.set(e.id, e);
  return [...map.values()];
}

export type EventState = {
  id: string;
  live: boolean;
  completed: boolean;
  homeScore: number | null;
  awayScore: number | null;
  commenceTime: string;
  home: string;
  away: string;
};

/** Current live/finished state + score for specific event ids. */
export async function fetchEventStates(eventIds: string[]): Promise<EventState[]> {
  const ids = [...new Set(eventIds.filter(Boolean))];
  if (ids.length === 0) return [];
  const events = await fetchEventResults(ids, 60_000);
  return events.map((e) => ({
    id: e.id,
    live: e.live,
    completed: e.completed,
    homeScore: e.homeScore,
    awayScore: e.awayScore,
    commenceTime: e.commenceTime,
    home: e.home,
    away: e.away,
  }));
}
