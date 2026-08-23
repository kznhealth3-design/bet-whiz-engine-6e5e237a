export type Outcome = { name: string; price: number; point?: number };
export type MarketKey =
  | "h2h"
  | "spreads"
  | "totals"
  | "btts"
  | "draw_no_bet"
  | "double_chance"
  | "h2h_3_way";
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
 * Data provider: API-Football (api-sports.io). One key covers several sports,
 * each on its own host. League keys look like "football:39".
 */
const HOSTS: Record<string, string> = {
  football: "v3.football.api-sports.io",
  basketball: "v1.basketball.api-sports.io",
  "american-football": "v1.american-football.api-sports.io",
  baseball: "v1.baseball.api-sports.io",
  hockey: "v1.hockey.api-sports.io",
  volleyball: "v1.volleyball.api-sports.io",
  handball: "v1.handball.api-sports.io",
  rugby: "v1.rugby.api-sports.io",
};

const TTL = 60 * 60_000;
const cache = new Map<string, { at: number; data: unknown }>();

let apiState: { ok: boolean; message: string; remaining: number | null } = {
  ok: true,
  message: "",
  remaining: null,
};

export function getApiState() {
  return apiState;
}

function key() {
  return process.env["API_FOOTBALL_KEY"] ?? "";
}

function parseKey(sportKey: string): { sport: string; leagueId: string } {
  const [sport, leagueId] = sportKey.split(":");
  return { sport: sport ?? "football", leagueId: leagueId ?? "" };
}

/** Season label expected by each api-sports host. */
export function seasonFor(sport: string): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth() + 1;
  if (["basketball", "hockey", "volleyball", "handball", "rugby"].includes(sport)) {
    const start = m >= 8 ? y : y - 1;
    return `${start}-${start + 1}`;
  }
  if (sport === "football") return String(m >= 7 ? y : y - 1);
  return String(y);
}

/**
 * The free API-Football plan allows ~10 requests per minute, so every call goes
 * through a serial queue that spaces requests out. Long caches do the rest.
 */
const MIN_GAP = 6500;
let queue: Promise<unknown> = Promise.resolve();
let lastAt = 0;
function schedule<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const wait = MIN_GAP - (Date.now() - lastAt);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastAt = Date.now();
    return fn();
  });
  queue = run.catch(() => undefined);
  return run as Promise<T>;
}

async function apiGet<T>(sport: string, path: string): Promise<T[]> {
  const apiKey = key();
  if (!apiKey) {
    apiState = { ok: false, remaining: 0, message: "Falta la clave de la API de datos." };
    return [];
  }
  const host = HOSTS[sport];
  if (!host) return [];
  try {
    const res = await schedule(() =>
      fetch(`https://${host}/${path}`, { headers: { "x-apisports-key": apiKey } }),
    );
    const remaining = res.headers.get("x-ratelimit-requests-remaining");
    if (!res.ok) {
      apiState = {
        ok: false,
        remaining: 0,
        message:
          res.status === 429
            ? "Se alcanzó el límite diario de peticiones del proveedor de datos. Vuelve a intentarlo más tarde."
            : "El proveedor de datos rechazó la petición.",
      };
      return [];
    }
    const json = (await res.json()) as { response?: T[] | unknown; errors?: unknown };
    if (!Array.isArray(json.response)) {
      apiState = {
        ok: false,
        remaining: 0,
        message:
          "El proveedor de datos limitó las peticiones (plan gratuito). Los datos se actualizan cada pocos minutos.",
      };
      return [];
    }
    const errors = json.errors;
    const hasErrors = Array.isArray(errors)
      ? errors.length > 0
      : errors && Object.keys(errors as object).length > 0;
    if (hasErrors) {
      const msg = JSON.stringify(errors);
      apiState = {
        ok: false,
        remaining: 0,
        message: msg.toLowerCase().includes("limit")
          ? "Se alcanzó el límite diario de peticiones del proveedor de datos."
          : "El proveedor de datos devolvió un error con la clave configurada.",
      };
      return [];
    }
    apiState = { ok: true, message: "", remaining: remaining ? Number(remaining) : null };
    return json.response as T[];
  } catch {
    apiState = { ok: false, remaining: null, message: "No se pudo contactar al proveedor de datos." };
    return [];
  }
}

/**
 * Persistent cache. Memory first, then the database, so fixtures and odds that
 * were fetched once stay available across restarts and while the provider's
 * daily quota is exhausted. Fresh data is only fetched when the entry expired,
 * and if that fetch fails we keep serving the stored copy.
 */
async function dbRead(k: string): Promise<{ at: number; data: unknown } | null> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("feed_cache")
      .select("payload, updated_at")
      .eq("key", k)
      .maybeSingle();
    if (!data) return null;
    return { at: new Date(data.updated_at as string).getTime(), data: (data.payload as { v: unknown }).v };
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
    /* cache write is best-effort */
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
  // Fetch failed or quota exhausted: keep showing the last known good data.
  if (stale && hasData(stale.data)) return stale.data as T;
  return data;
}


/* ---------------------------------- odds ---------------------------------- */

type RawValue = { value: string | number; odd: string; handicap?: string | null };
type RawBet = { id?: number; name: string; values?: RawValue[] };
type RawBookmaker = { id?: number; name?: string; bets?: RawBet[] };
type RawOdds = {
  fixture?: { id: number };
  game?: { id: number };
  bookmakers?: RawBookmaker[];
};

function classify(name: string): MarketKey | null {
  const n = name.toLowerCase();
  if (n === "match winner" || n === "home/away" || n === "winner" || n === "3way result")
    return "h2h";
  if (n === "draw no bet") return "draw_no_bet";
  if (n === "both teams score" || n === "both teams to score") return "btts";
  if (n === "double chance") return "double_chance";
  if (n.includes("over/under") && !n.includes("1st") && !n.includes("home") && !n.includes("away"))
    return "totals";
  if (n === "asian handicap" || n === "handicap" || n === "handicap result" || n === "spread")
    return "spreads";
  return null;
}

function outcomesFor(
  market: MarketKey,
  bet: RawBet,
  home: string,
  away: string,
): Outcome[] {
  const out: Outcome[] = [];
  for (const v of bet.values ?? []) {
    const price = Number(v.odd);
    if (!Number.isFinite(price) || price <= 1) continue;
    const raw = String(v.value).trim();
    if (market === "h2h" || market === "draw_no_bet") {
      const name =
        /^home$|^1$/i.test(raw) ? home : /^away$|^2$/i.test(raw) ? away : /^draw$|^x$/i.test(raw) ? "Draw" : raw;
      out.push({ name, price });
    } else if (market === "double_chance") {
      const label = raw
        .replace(/home/i, "1")
        .replace(/draw/i, "X")
        .replace(/away/i, "2")
        .replace(/\s*\/\s*/, "");
      out.push({ name: label, price });
    } else if (market === "btts") {
      out.push({ name: /^yes$/i.test(raw) ? "Yes" : "No", price });
    } else if (market === "totals") {
      const m = raw.match(/^(over|under)\s*([\d.]+)$/i);
      if (!m) continue;
      out.push({ name: m[1]!.toLowerCase() === "over" ? "Over" : "Under", price, point: Number(m[2]) });
    } else if (market === "spreads") {
      const handicap = v.handicap ?? raw.replace(/^(home|away)\s*/i, "");
      const point = Number(handicap);
      if (!Number.isFinite(point)) continue;
      const isHome = /^home|^1\b/i.test(raw);
      out.push({ name: isHome ? home : away, price, point });
    }
  }
  // dedupe by name+point, keep best price
  const map = new Map<string, Outcome>();
  for (const o of out) {
    const k = `${o.name}|${o.point ?? ""}`;
    const prev = map.get(k);
    if (!prev || o.price > prev.price) map.set(k, o);
  }
  return [...map.values()];
}

function marketsFromOdds(row: RawOdds, home: string, away: string) {
  const markets: Partial<Record<MarketKey, Outcome[]>> = {};
  for (const bookmaker of row.bookmakers ?? []) {
    for (const bet of bookmaker.bets ?? []) {
      const mk = classify(bet.name ?? "");
      if (!mk || markets[mk]) continue;
      const outs = outcomesFor(mk, bet, home, away);
      if (outs.length > 0) markets[mk] = outs.slice(0, 8);
    }
  }
  return markets;
}

/* -------------------------------- fixtures -------------------------------- */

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
};

type RawFixture = {
  fixture?: { id: number; date: string; status?: { short?: string } };
  // american-football nests everything under `game`
  game?: {
    id?: number;
    date?: { date?: string; time?: string; timestamp?: number };
    status?: { short?: string };
  };
  id?: number;
  date?: string;
  time?: string;
  status?: { short?: string; long?: string };
  league?: { id?: number; name?: string; country?: string };
  country?: { name?: string };
  teams?: { home?: { name?: string }; away?: { name?: string } };
  goals?: { home?: number | null; away?: number | null };
  scores?: {
    home?: number | { total?: number | null } | null;
    away?: number | { total?: number | null } | null;
  };
};

const FINISHED = new Set(["FT", "AET", "PEN", "AOT", "AH", "Final", "POST_OT"]);
const NOT_STARTED = new Set(["NS", "TBD", "PST", "CANC", "ABD", "SUSP", "AW", "WO"]);

function num(v: unknown): number | null {
  if (typeof v === "number") return v;
  if (v && typeof v === "object" && "total" in (v as object)) {
    const t = (v as { total?: number | null }).total;
    return typeof t === "number" ? t : null;
  }
  return null;
}

function toEvent(raw: RawFixture, sport: string): ScoreEvent {
  const id = String(raw.fixture?.id ?? raw.game?.id ?? raw.id ?? "");
  const status =
    raw.fixture?.status?.short ?? raw.game?.status?.short ?? raw.status?.short ?? "NS";
  const gameDate = raw.game?.date;
  const date =
    raw.fixture?.date ??
    raw.date ??
    (gameDate?.timestamp
      ? new Date(gameDate.timestamp * 1000).toISOString()
      : gameDate?.date
        ? `${gameDate.date}T${gameDate.time ?? "00:00"}:00Z`
        : new Date().toISOString());
  const homeScore = num(raw.goals?.home) ?? num(raw.scores?.home);
  const awayScore = num(raw.goals?.away) ?? num(raw.scores?.away);
  return {
    id: `${sport}:${id}`,
    sportKey: `${sport}:${raw.league?.id ?? ""}`,
    leagueId: String(raw.league?.id ?? ""),
    league: raw.league?.name ?? "",
    home: raw.teams?.home?.name ?? "",
    away: raw.teams?.away?.name ?? "",
    commenceTime: date,
    completed: FINISHED.has(status),
    live: !FINISHED.has(status) && !NOT_STARTED.has(status),
    homeScore,
    awayScore,
  };
}

/**
 * Free API-Football plans only allow date-based queries, so we pull whole days
 * (all leagues at once) and filter locally. Today is always fetched; the next
 * days are only requested when the provider still reports available credit.
 */
function dayList() {
  const days = [new Date().toISOString().slice(0, 10)];
  const remaining = apiState.remaining;
  const hasCredit = apiState.ok && (remaining === null || remaining > 20);
  if (hasCredit) days.push(new Date(Date.now() + 864e5).toISOString().slice(0, 10));
  if (apiState.ok && remaining !== null && remaining > 60)
    days.push(new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10));
  return days;
}

async function sportFixtures(sport: string): Promise<ScoreEvent[]> {
  const day = new Date().toISOString().slice(0, 10);
  // Schedules barely change, so they are cached for hours; in-play data is
  // refreshed separately and much more often.
  const base = await cached(
    `fx:${sport}:${day}`,
    async () => {
      const path = sport === "football" ? "fixtures" : "games";
      const lists: RawFixture[][] = [];
      // Today first so the app always has games even when the quota is tight.
      for (const d of dayList()) {
        lists.push(await apiGet<RawFixture>(sport, `${path}?date=${d}`));
      }
      const map = new Map<string, ScoreEvent>();
      for (const list of lists)
        for (const raw of list) {
          const ev = toEvent(raw, sport);
          if (!ev.home || !ev.away) continue;
          map.set(ev.id, ev);
        }
      return [...map.values()];
    },
    3 * 3600_000,
  );

  const live = await cached(
    `fxlive:${sport}`,
    async () => {
      // Only these hosts expose a "live" filter; the rest re-read today's card.
      const path =
        sport === "football"
          ? "fixtures?live=all"
          : sport === "american-football"
            ? "games?live=all"
            : `games?date=${day}`;
      const rows = await apiGet<RawFixture>(sport, path);
      return rows.map((r) => toEvent(r, sport)).filter((e) => e.home && e.away);
    },
    10 * 60_000,
  );

  const map = new Map(base.map((e) => [e.id, e]));
  // Live rows carry the current score/status and win over the cached schedule.
  for (const e of live) map.set(e.id, e);
  return [...map.values()];
}


function toNormalized(f: ScoreEvent, row: RawOdds | undefined): NormalizedEvent {
  const markets = row ? marketsFromOdds(row, f.home, f.away) : {};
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

/**
 * Attach odds to the events that will actually be shown. Requests are paced for
 * the free plan, so we only wait a few seconds and let the rest stream in on the
 * next poll (results are cached, so nothing is fetched twice).
 */
const oddsReady = new Map<string, RawOdds>();
const oddsInFlight = new Set<string>();
const bulkInFlight = new Set<string>();
/** Page cursor per sport+day so every poll covers new games instead of the same ones. */
const oddsCursor = new Map<string, number>();
const storeLoaded = new Set<string>();
const crawlDone = new Map<string, number>();
let lastGrowAt = 0;

function oddsFixtureId(row: RawOdds): string | null {
  const id = row.fixture?.id ?? row.game?.id;
  return id ? String(id) : null;
}

type OddsStore = { page: number; rows: Record<string, RawOdds> };

function storeKey(sport: string, day: string) {
  return `odds:store:${sport}:${day}`;
}

/** Merge the persisted odds catalogue for a sport/day into memory (once per instance). */
async function loadOddsStore(sport: string, day: string) {
  const k = storeKey(sport, day);
  if (storeLoaded.has(k)) return;
  storeLoaded.add(k);
  const hit = await dbRead(k);
  const store = hit?.data as OddsStore | undefined;
  if (!store) return;
  oddsCursor.set(k, store.page ?? 0);
  for (const [id, row] of Object.entries(store.rows ?? {})) {
    if (!oddsReady.has(id)) oddsReady.set(id, row);
  }
}

async function saveOddsStore(sport: string, day: string) {
  const k = storeKey(sport, day);
  const rows: Record<string, RawOdds> = {};
  for (const [id, row] of oddsReady) if (id.startsWith(`${sport}:`)) rows[id] = row;
  await dbWrite(k, { page: oddsCursor.get(k) ?? 0, rows } satisfies OddsStore);
}

/**
 * `odds?date=` returns the odds of ten games per page. The free plan only allows
 * a handful of calls, so each poll walks a few new pages and everything fetched
 * is stored permanently for the day: coverage keeps growing instead of resetting.
 */
async function growBulkOdds(sport: string, pages = 3) {
  const day = new Date().toISOString().slice(0, 10);
  const k = storeKey(sport, day);
  if (bulkInFlight.has(k)) return;
  bulkInFlight.add(k);
  try {
    await loadOddsStore(sport, day);
    // Whole card already walked today: don't spend quota crawling it again.
    if ((crawlDone.get(k) ?? 0) > Date.now() - 4 * 3600_000) return;
    for (let i = 0; i < pages; i++) {
      const next = (oddsCursor.get(k) ?? 0) + 1;
      const res = await apiGet<RawOdds>(sport, `odds?date=${day}&page=${next}`);
      if (!apiState.ok) break;
      oddsCursor.set(k, res.length === 0 ? 0 : next);
      for (const row of res) {
        const id = oddsFixtureId(row);
        if (id) oddsReady.set(`${sport}:${id}`, row);
      }
      // Persist after every page so progress survives a cold start.
      await saveOddsStore(sport, day);
      if (res.length === 0) {
        crawlDone.set(k, Date.now());
        break;
      }
    }
  } finally {
    bulkInFlight.delete(k);
  }
}

/** Per-game odds. Football uses `fixture=`, the other api-sports hosts use `game=`. */
function requestOdds(sport: string, id: string) {
  const key = `${sport}:${id}`;
  if (oddsReady.has(key) || oddsInFlight.has(key)) return;
  oddsInFlight.add(key);
  const param = sport === "football" ? "fixture" : "game";
  void cached(
    `odds:fx:${key}`,
    async () => {
      const res = await apiGet<RawOdds>(sport, `odds?${param}=${id}`);
      return res[0] ?? null;
    },
    12 * 3600_000,
  )
    .then((row) => {
      if (row) oddsReady.set(key, row);
    })
    .finally(() => oddsInFlight.delete(key));
}

async function enrich(list: ScoreEvent[], cap = 40): Promise<NormalizedEvent[]> {
  const sports = [...new Set(list.map((f) => f.id.split(":")[0]!))].filter(Boolean);
  // Load whatever was already fetched today before deciding what is missing.
  await Promise.all(sports.map((s) => loadOddsStore(s, new Date().toISOString().slice(0, 10))));

  const throttled = Date.now() - lastGrowAt < 45_000;
  if (!throttled && apiState.ok) {
    lastGrowAt = Date.now();
    for (const sport of sports) {
      // Football has a bulk odds feed; the other hosts only answer per game.
      if (sport === "football") {
        const left = apiState.remaining;
        void growBulkOdds(sport, left === null || left > 40 ? 6 : left > 15 ? 3 : 1);
      }
      else
        for (const f of list.filter((e) => e.id.startsWith(`${sport}:`)).slice(0, 6)) {
          const id = f.id.split(":")[1];
          if (id) requestOdds(sport, id);
        }
    }
  }

  // Respond fast: whatever the queue has not delivered arrives on the next poll.
  const deadline = Date.now() + 3500;
  while (Date.now() < deadline && (oddsInFlight.size > 0 || bulkInFlight.size > 0)) {
    await new Promise((r) => setTimeout(r, 250));
  }

  const events = list.slice(0, Math.max(cap, list.length)).map((f) => toNormalized(f, oddsReady.get(f.id)));
  // Games with odds first so the user always sees bettable events at the top.
  return events.sort((a, b) => {
    if (!!a.marketCount !== !!b.marketCount) return b.marketCount ? 1 : -1;
    return +new Date(a.commenceTime) - +new Date(b.commenceTime);
  });
}

function upcoming(fixtures: ScoreEvent[]) {
  const now = Date.now();
  return fixtures
    .filter((f) => !f.completed && +new Date(f.commenceTime) > now - 4 * 3600_000)
    .sort((a, b) => +new Date(a.commenceTime) - +new Date(b.commenceTime));
}

export async function fetchOdds(sportKey: string, limit = 40): Promise<NormalizedEvent[]> {
  const { sport, leagueId } = parseKey(sportKey);
  const fixtures = await sportFixtures(sport);
  // Empty league id = "all games of this sport".
  const scoped = leagueId ? fixtures.filter((f) => f.leagueId === leagueId) : fixtures;
  const list = upcoming(scoped).slice(0, limit);
  return enrich(list);
}

export async function fetchOddsMulti(sportKeys: string[], limit = 60): Promise<NormalizedEvent[]> {
  const leagues = new Set(sportKeys);
  const sports = [...new Set(sportKeys.map((k) => parseKey(k).sport))];
  const all = (await Promise.all(sports.map((s) => sportFixtures(s)))).flat();
  const featured = upcoming(all.filter((f) => leagues.has(f.sportKey)));
  const rest = upcoming(all.filter((f) => !leagues.has(f.sportKey)));
  // Featured leagues first; top up with the rest of the sport when they are out of season.
  const list = [...featured, ...rest].slice(0, limit);
  return enrich(list);
}

export async function fetchScoresRaw(sportKey: string): Promise<ScoreEvent[]> {
  return sportFixtures(parseKey(sportKey).sport);
}

/** Live (in-play) games only. */
export async function fetchScores(sportKey: string) {
  const { sport } = parseKey(sportKey);
  const all = await sportFixtures(sport);
  return all
    .filter((e) => e.live)
    .slice(0, 30)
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

/** Leagues currently configured for the app. */
export async function fetchSportsCatalog() {
  return [] as Array<{ key: string; title: string; group: string }>;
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

/** Current live/finished state + score for specific event ids ("sport:fixtureId"). */
export async function fetchEventStates(eventIds: string[]): Promise<EventState[]> {
  const ids = [...new Set(eventIds.filter(Boolean))];
  if (ids.length === 0) return [];
  const sports = [...new Set(ids.map((i) => i.split(":")[0] ?? "football"))];
  const all = (await Promise.all(sports.map((s) => sportFixtures(s)))).flat();
  const map = new Map(all.map((e) => [e.id, e]));
  const out: EventState[] = [];
  for (const id of ids) {
    const e = map.get(id);
    if (!e) continue;
    out.push({
      id: e.id,
      live: e.live,
      completed: e.completed,
      homeScore: e.homeScore,
      awayScore: e.awayScore,
      commenceTime: e.commenceTime,
      home: e.home,
      away: e.away,
    });
  }
  return out;
}

/**
 * Batched final-score lookup used by the automatic settlement job.
 * API-Football accepts up to 20 fixture ids per call (`fixtures?ids=1-2-3`),
 * so a whole settlement round usually costs a single request instead of one
 * request per bet. Non-football hosts have no batch filter, so those fall back
 * to the already-cached day card (zero extra requests).
 */
export async function fetchFixturesByIds(eventIds: string[]): Promise<ScoreEvent[]> {
  const ids = [...new Set(eventIds.filter(Boolean))];
  if (ids.length === 0) return [];

  const bySport = new Map<string, string[]>();
  for (const full of ids) {
    const [sport, raw] = full.split(":");
    if (!sport || !raw) continue;
    const list = bySport.get(sport) ?? [];
    list.push(raw);
    bySport.set(sport, list);
  }

  const out: ScoreEvent[] = [];
  for (const [sport, rawIds] of bySport) {
    if (sport !== "football") {
      const all = await sportFixtures(sport);
      const wanted = new Set(rawIds.map((r) => `${sport}:${r}`));
      out.push(...all.filter((e) => wanted.has(e.id)));
      continue;
    }
    for (let i = 0; i < rawIds.length; i += 20) {
      const chunk = rawIds.slice(i, i + 20);
      const rows = await apiGet<RawFixture>(sport, `fixtures?ids=${chunk.join("-")}`);
      if (!apiState.ok) break;
      out.push(...rows.map((r) => toEvent(r, sport)).filter((e) => e.home && e.away));
    }
  }
  return out;
}
