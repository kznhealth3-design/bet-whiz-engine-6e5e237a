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
  | "winning_margin"
  | "result_btts"
  | "dc_btts"
  | "result_totals"
  | "total_goals_band"
  | "win_to_nil"
  | "win_to_nil";

export type NormalizedEvent = {
  id: string;
  sportKey: string;
  sportTitle: string;
  league: string;
  home: string;
  away: string;
  homeLogo: string | null;
  awayLogo: string | null;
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
const LIVE_TTL = 12_000;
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
    "afc.asian.cup","afc.champions","afc.champions_qual","afc.cup","afc.cup_qual","afc.cupq",
    "afc.saff.championship","afc.w.asian.cup","aff.championship","arg.1","arg.2","arg.3",
    "arg.copa","arg.copa_de_la_superliga","arg.supercopa","arg.supercopa.internacional","arg.trofeo_de_la_campeones","aus.1",
    "aus.w.1","aut.1","bel.1","bel.promotion.relegation","bol.1","bol.copa",
    "bol.ply.rel","bra.1","bra.2","bra.camp.carioca","bra.camp.gaucho","bra.camp.mineiro",
    "bra.camp.paulista","bra.copa_do_brazil","bra.supercopa_do_brazil","caf.champions","caf.championship","caf.confed",
    "caf.cosafa","caf.nations","caf.nations_qual","caf.w.nations","campeones.cup","can.w.nsl",
    "chi.1","chi.1.promotion.relegation","chi.copa_chi","chi.super_cup","chn.1","chn.1.promotion.relegation",
    "club.friendly","col.1","col.copa","col.superliga","concacaf.central.american.cup","concacaf.champions",
    "concacaf.champions_cup","concacaf.confederations_playoff","concacaf.gold","concacaf.gold_qual","concacaf.leagues.cup","concacaf.nations.league",
    "concacaf.u23","concacaf.w.champions_cup","concacaf.w.gold","concacaf.womens.championship","conmebol.america","conmebol.america.femenina",
    "conmebol.libertadores","conmebol.recopa","conmebol.sudamericana","crc.1","den.1","ecu.1",
    "eng.1","eng.2","eng.3","eng.4","eng.5","eng.charity",
    "eng.fa","eng.fa_qual","eng.league_cup","eng.trophy","eng.w.1","eng.w.fa",
    "eng.w.league_cup","eng.w.promotion.relegation","esp.1","esp.2","esp.copa_de_la_reina","esp.copa_del_rey",
    "esp.joan_gamper","esp.super_cup","esp.w.1","fifa.concacaf.olympicsq","fifa.conmebol.olympicsq","fifa.cwc",
    "fifa.friendly","fifa.friendly.w","fifa.friendly_u21","fifa.intercontinental.cup","fifa.intercontinental_cup","fifa.olympics",
    "fifa.shebelieves","fifa.w.champions_cup","fifa.w.concacaf.olympicsq","fifa.w.olympics","fifa.wcq.ply","fifa.world",
    "fifa.world.u17","fifa.world.u20","fifa.worldq.afc","fifa.worldq.caf","fifa.worldq.concacaf","fifa.worldq.conmebol",
    "fifa.worldq.ofc","fifa.worldq.uefa","fifa.wwc","fifa.wwcq.ply","fifa.wworld.u17","fifa.wworldq.uefa",
    "fra.1","fra.1.promotion.relegation","fra.2","fra.coupe_de_france","fra.super_cup","fra.w.1",
    "friendly.emirates_cup","ger.1","ger.2","ger.2.promotion.relegation","ger.dfb_pokal","ger.playoff.relegation",
    "ger.super_cup","global.arnold.clark_cup","global.club_challenge","global.finalissima","global.gulf_cup","global.pinatar_cup",
    "global.u20.intercontinental_cup","global.w.finalissima","gre.1","gua.1","hon.1","ind.1",
    "ita.1","ita.2","ita.coppa_italia","ita.super_cup","jpn.1","jpn.world_challenge",
    "ksa.1","ksa.kings.cup","mex.1","mex.2","mex.campeon","ned.1",
    "ned.2","ned.3.promotion.relegation","ned.cup","ned.playoff.relegation","ned.supercup","ned.w.1",
    "ned.w.knvb_cup","nonfifa","nor.1","nor.1.promotion.relegation","par.1","par.1.supercopa",
    "per.1","por.1","por.1.promotion.relegation","por.taca.portugal","rsa.1","rus.1",
    "rus.1.promotion.relegation","sco.1","sco.1.promotion.relegation","sco.2","sco.2.promotion.relegation","sco.challenge",
    "sco.cis","sco.tennents","sco.tennents_qual","slv.1","swe.1","swe.1.promotion.relegation",
    "tur.1","uefa.champions","uefa.champions_qual","uefa.euro","uefa.euro.u19","uefa.euro_u21",
    "uefa.euro_u21_qual","uefa.europa","uefa.europa.conf","uefa.europa.conf_qual","uefa.europa_qual","uefa.euroq",
    "uefa.nations","uefa.super_cup","uefa.w.europa","uefa.w.nations","uefa.wchampions","uefa.wchampions_qual",
    "uefa.weuro","uru.1","uru.2","usa.1","usa.ncaa.m.1","usa.ncaa.w.1",
    "usa.nwsl","usa.nwsl.cup","usa.open","usa.usl.1","usa.usl.l1","usa.usl.l1.cup",
    "usa.w.usl.1","ven.1",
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

/**
 * Claves ya consultadas en la base de datos (existan o no), para no repetir
 * una consulta por liga en cada arranque en frío.
 */
const dbChecked = new Set<string>();

/**
 * Trae en UNA sola consulta la caché guardada de muchas ligas a la vez.
 * Sin esto, un arranque en frío hacía ~230 consultas sueltas antes de poder
 * pintar nada, que es lo que hacía que los partidos tardaran en aparecer.
 */
async function warmCache(keys: string[]) {
  const missing = keys.filter((k) => !cache.has(k) && !dbChecked.has(k));
  if (missing.length === 0) return;
  for (const k of missing) dbChecked.add(k);
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    for (let i = 0; i < missing.length; i += 200) {
      const chunk = missing.slice(i, i + 200);
      const { data } = await supabaseAdmin
        .from("feed_cache")
        .select("key, payload, updated_at")
        .in("key", chunk);
      for (const row of data ?? []) {
        const value = (row.payload as { v: unknown } | null)?.v;
        if (!hasData(value)) continue;
        cache.set(row.key as string, {
          at: new Date(row.updated_at as string).getTime(),
          data: value,
        });
      }
    }
  } catch {
    /* best effort: si falla, cada clave cae a su lectura individual */
  }
}


/** Peticiones en curso, para no disparar la misma llamada dos veces. */
const inFlight = new Map<string, Promise<unknown>>();
/** Máxima antigüedad aceptable al servir datos mientras se refrescan. */
const MAX_STALE = 30 * 60_000;

function refresh<T>(k: string, fn: () => Promise<T>): Promise<T> {
  const running = inFlight.get(k) as Promise<T> | undefined;
  if (running) return running;
  const job = (async () => {
    try {
      const data = await fn();
      if (hasData(data)) {
        cache.set(k, { at: Date.now(), data });
        void dbWrite(k, data);
      }
      return data;
    } finally {
      inFlight.delete(k);
    }
  })();
  inFlight.set(k, job);
  return job;
}

async function cached<T>(k: string, fn: () => Promise<T>, ttl = TTL): Promise<T> {
  const hit = cache.get(k);
  if (hit && Date.now() - hit.at < ttl) return hit.data as T;

  let stale: { at: number; data: unknown } | null = hit ?? null;
  if (!stale && !dbChecked.has(k)) {
    dbChecked.add(k);
    stale = await dbRead(k);
    if (stale && hasData(stale.data)) {
      cache.set(k, stale);
      if (Date.now() - stale.at < ttl) return stale.data as T;
    }
  }

  // Stale-while-revalidate: devolver de inmediato lo último conocido y
  // refrescar en segundo plano, para que la portada nunca quede "cargando".
  if (stale && hasData(stale.data) && Date.now() - stale.at < MAX_STALE) {
    void refresh(k, fn).catch(() => undefined);
    return stale.data as T;
  }

  const data = await refresh(k, fn);
  if (hasData(data)) return data;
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
  homeLogo: string | null;
  awayLogo: string | null;
  commenceTime: string;
  completed: boolean;
  live: boolean;
  homeScore: number | null;
  awayScore: number | null;
  clock: string | null;
  statusDetail: string | null;
  markets?: Partial<Record<MarketKey, Outcome[]>>;
};

type EspnCompetitor = {
  homeAway?: string;
  score?: string | number;
  linescores?: Array<{ value?: number; displayValue?: string }>;
  team?: {
    displayName?: string;
    shortDisplayName?: string;
    name?: string;
    logo?: string;
    logos?: Array<{ href?: string }>;
  };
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
    status?: {
      displayClock?: string;
      period?: number;
      type?: { state?: string; completed?: boolean; shortDetail?: string; detail?: string };
    };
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

function marketsFrom(odds: EspnOdds | undefined, home: string, away: string, sport: string) {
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

  derived(markets, sport, home, away, total, h, a, d);
  return markets;
}

/* --------------------- mercados derivados (modelo propio) -------------------- */

const MARGIN = 0.94;
const priceOf = (p: number): number | null => {
  if (!Number.isFinite(p) || p <= 0.001 || p >= 0.999) return null;
  const dec = Math.round(((1 / p) * MARGIN) * 100) / 100;
  return dec > 1.02 && dec < 80 ? dec : null;
};

function poisson(lambda: number, k: number) {
  let f = 1;
  for (let i = 2; i <= k; i++) f *= i;
  return (Math.exp(-lambda) * Math.pow(lambda, k)) / f;
}

/**
 * A partir del moneyline y la línea de totales estimamos los goles esperados de
 * cada equipo y derivamos mercados adicionales (Poisson). Se liquidan con el
 * marcador final real del proveedor.
 */
function derived(
  markets: Partial<Record<MarketKey, Outcome[]>>,
  sport: string,
  home: string,
  away: string,
  total: number | null,
  hOdds: number | null,
  aOdds: number | null,
  dOdds: number | null,
) {
  if (!hOdds || !aOdds) return;
  const soccer = sport === "soccer";
  const line = total ?? (soccer ? 2.6 : null);
  if (line === null || line <= 0) return;

  const inv = 1 / hOdds + 1 / aOdds + (dOdds ? 1 / dOdds : 0);
  const ph = 1 / hOdds / inv;
  const pa = 1 / aOdds / inv;
  const share = Math.min(0.72, Math.max(0.28, 0.5 + 0.45 * (ph - pa)));
  const lh = line * share;
  const la = line * (1 - share);

  const MAXG = soccer ? 8 : Math.min(60, Math.ceil(line));
  const hp = Array.from({ length: MAXG + 1 }, (_, k) => poisson(lh, k));
  const ap = Array.from({ length: MAXG + 1 }, (_, k) => poisson(la, k));

  const joint: Array<{ h: number; a: number; p: number }> = [];
  for (let i = 0; i <= MAXG; i++)
    for (let j = 0; j <= MAXG; j++) joint.push({ h: i, a: j, p: hp[i]! * ap[j]! });

  const sum = (f: (h: number, a: number) => boolean) =>
    joint.reduce((acc, c) => acc + (f(c.h, c.a) ? c.p : 0), 0);

  const push = (key: MarketKey, outs: Array<Outcome | null>) => {
    const clean = outs.filter((o): o is Outcome => o !== null);
    if (clean.length >= 2) markets[key] = clean;
  };
  const out = (name: string, p: number, point?: number): Outcome | null => {
    const price = priceOf(p);
    if (!price) return null;
    return point === undefined ? { name, price } : { name, price, point };
  };

  // Más / menos alternativos
  const altLines = soccer
    ? [0.5, 1.5, 2.5, 3.5, 4.5, 5.5].filter((l) => l !== total)
    : [line - 6, line - 3, line + 3, line + 6].map((l) => Math.round(l * 2) / 2);
  const alt: Outcome[] = [];
  for (const l of altLines) {
    if (l <= 0) continue;
    const over = sum((h, a) => h + a > l);
    const o = out("Over", over, l);
    const u = out("Under", 1 - over, l);
    if (o && u) alt.push(o, u);
  }
  if (alt.length >= 2) markets.totals_alt = alt.slice(0, 12);

  // Par / impar
  push("odd_even", [
    out("Odd", sum((h, a) => (h + a) % 2 === 1)),
    out("Even", sum((h, a) => (h + a) % 2 === 0)),
  ]);

  // Totales por equipo
  const teamLines = soccer ? [0.5, 1.5, 2.5] : [Math.round(lh), Math.round(la)];
  const teamTotals = (key: MarketKey, isHome: boolean) => {
    const outs: Outcome[] = [];
    for (const l of teamLines) {
      const point = soccer ? l : l + 0.5;
      if (point <= 0) continue;
      const over = sum((h, a) => (isHome ? h : a) > point);
      const o = out("Over", over, point);
      const u = out("Under", 1 - over, point);
      if (o && u) outs.push(o, u);
    }
    if (outs.length >= 2) markets[key] = outs.slice(0, 6);
  };
  teamTotals("team_total_home", true);
  teamTotals("team_total_away", false);

  if (!soccer) return;

  // Ambos anotan
  if (!markets.btts)
    push("btts", [
      out("Yes", sum((h, a) => h > 0 && a > 0)),
      out("No", sum((h, a) => h === 0 || a === 0)),
    ]);

  // Portería a cero
  push("clean_sheet_home", [
    out("Yes", sum((_h, a) => a === 0)),
    out("No", sum((_h, a) => a > 0)),
  ]);
  push("clean_sheet_away", [
    out("Yes", sum((h) => h === 0)),
    out("No", sum((h) => h > 0)),
  ]);

  // Marcador exacto: rejilla completa de 0-0 a 4-4.
  const cs = joint
    .filter((c) => c.h <= 4 && c.a <= 4)
    .sort((x, y) => y.p - x.p)
    .map((c) => out(`${c.h}-${c.a}`, c.p))
    .filter((o): o is Outcome => o !== null);
  if (cs.length >= 2) markets.correct_score = cs;


  // Margen de victoria
  const margin = [
    out(`${home} +2`, sum((h, a) => h - a >= 2)),
    out(`${home} 1`, sum((h, a) => h - a === 1)),
    out("Draw", sum((h, a) => h === a)),
    out(`${away} 1`, sum((h, a) => a - h === 1)),
    out(`${away} +2`, sum((h, a) => a - h >= 2)),
  ];
  push("winning_margin", margin);

  // Resultado + ambos anotan
  const btts = (h: number, a: number) => h > 0 && a > 0;
  const res = (h: number, a: number) => (h > a ? "1" : a > h ? "2" : "X");
  push("result_btts", [
    out("1 & Yes", sum((h, a) => res(h, a) === "1" && btts(h, a))),
    out("1 & No", sum((h, a) => res(h, a) === "1" && !btts(h, a))),
    out("X & Yes", sum((h, a) => res(h, a) === "X" && btts(h, a))),
    out("X & No", sum((h, a) => res(h, a) === "X" && !btts(h, a))),
    out("2 & Yes", sum((h, a) => res(h, a) === "2" && btts(h, a))),
    out("2 & No", sum((h, a) => res(h, a) === "2" && !btts(h, a))),
  ]);

  // Doble oportunidad + ambos anotan
  const inDc = (code: string, h: number, a: number) => code.includes(res(h, a));
  push("dc_btts", [
    out("1X & Yes", sum((h, a) => inDc("1X", h, a) && btts(h, a))),
    out("1X & No", sum((h, a) => inDc("1X", h, a) && !btts(h, a))),
    out("12 & Yes", sum((h, a) => inDc("12", h, a) && btts(h, a))),
    out("12 & No", sum((h, a) => inDc("12", h, a) && !btts(h, a))),
    out("X2 & Yes", sum((h, a) => inDc("X2", h, a) && btts(h, a))),
    out("X2 & No", sum((h, a) => inDc("X2", h, a) && !btts(h, a))),
  ]);

  // Resultado + más/menos 2.5
  const RL = 2.5;
  push("result_totals", [
    out("1 & Over", sum((h, a) => res(h, a) === "1" && h + a > RL), RL),
    out("1 & Under", sum((h, a) => res(h, a) === "1" && h + a < RL), RL),
    out("X & Over", sum((h, a) => res(h, a) === "X" && h + a > RL), RL),
    out("X & Under", sum((h, a) => res(h, a) === "X" && h + a < RL), RL),
    out("2 & Over", sum((h, a) => res(h, a) === "2" && h + a > RL), RL),
    out("2 & Under", sum((h, a) => res(h, a) === "2" && h + a < RL), RL),
  ]);

  // Rango de goles
  push("total_goals_band", [
    out("0-1", sum((h, a) => h + a <= 1)),
    out("2-3", sum((h, a) => h + a >= 2 && h + a <= 3)),
    out("4-6", sum((h, a) => h + a >= 4 && h + a <= 6)),
    out("7+", sum((h, a) => h + a >= 7)),
  ]);

  // Gana sin recibir gol
  push("win_to_nil", [
    out(home, sum((h, a) => h > a && a === 0)),
    out(away, sum((h, a) => a > h && h === 0)),
  ]);
}




function teamName(c: EspnCompetitor | undefined) {
  return c?.team?.displayName ?? c?.team?.shortDisplayName ?? c?.team?.name ?? "";
}

function teamLogo(c: EspnCompetitor | undefined): string | null {
  return c?.team?.logo ?? c?.team?.logos?.[0]?.href ?? null;
}

function score(c: EspnCompetitor | undefined): number | null {
  if (!c || c.score === undefined || c.score === null || c.score === "") return null;
  const n = Number(c.score);
  return Number.isFinite(n) ? n : null;
}

/** Score at the end of regulation, excluding extra time, overtime and shootouts. */
function regulationScore(c: EspnCompetitor | undefined, sport: string, league: string): number | null {
  const periods: Record<string, number> = {
    soccer: 2,
    basketball: league === "mens-college-basketball" ? 2 : 4,
    football: 4,
    hockey: 3,
    baseball: 9,
  };
  const regulationPeriods = periods[sport];
  const lines = c?.linescores;
  if (!regulationPeriods || !lines || lines.length < regulationPeriods) return score(c);
  const values = lines.slice(0, regulationPeriods).map((line) => {
    const n = Number(line.value ?? line.displayValue);
    return Number.isFinite(n) ? n : null;
  });
  if (values.some((value) => value === null)) return score(c);
  return values.reduce<number>((sum, value) => sum + (value ?? 0), 0);
}

/** Fracción del partido que todavía queda por jugarse (0.03 – 1). */
function remainingFraction(sport: string, clock: string | null, period: number | null): number {
  const totals: Record<string, number> = {
    soccer: 90,
    basketball: 4,
    football: 4,
    hockey: 3,
    baseball: 9,
  };
  if (sport === "soccer") {
    // ESPN usually sends 34:20 or 34'. Reading 34:20 as 3420 pinned every
    // live price to the end-of-game minimum and made the odds look frozen.
    const clockMatch = String(clock ?? "").match(/(\d+)(?::(\d+))?/);
    const mins = clockMatch
      ? Number(clockMatch[1]) + Number(clockMatch[2] ?? 0) / 60
      : NaN;
    const played = Number.isFinite(mins) ? mins : (period ?? 1) === 1 ? 20 : 65;
    return Math.min(1, Math.max(0.03, 1 - played / (totals["soccer"] ?? 90)));
  }
  const per = totals[sport] ?? 4;
  const done = Math.max(0, (period ?? 1) - 1);
  const clockMatch = String(clock ?? "").match(/(\d+)(?::(\d+))?/);
  const secondsLeft = clockMatch
    ? Number(clockMatch[1]) * 60 + Number(clockMatch[2] ?? 0)
    : null;
  const periodSeconds: Record<string, number> = {
    basketball: 12 * 60,
    football: 15 * 60,
    hockey: 20 * 60,
  };
  const thisPeriod = secondsLeft === null || !periodSeconds[sport]
    ? 1
    : Math.min(1, Math.max(0, secondsLeft / periodSeconds[sport]));
  return Math.min(1, Math.max(0.05, (per - done - 1 + thisPeriod) / per));
}

/**
 * Recalcula las cuotas de un partido en juego a partir del marcador actual y
 * del tiempo restante, para que el usuario vea precios vivos y no los previos.
 */
function liveMarkets(
  base: Partial<Record<MarketKey, Outcome[]>>,
  sport: string,
  home: string,
  away: string,
  hs: number,
  as: number,
  frac: number,
): Partial<Record<MarketKey, Outcome[]>> {
  const h2h = base.h2h ?? [];
  const hOdds = h2h.find((o) => o.name === home)?.price ?? null;
  const aOdds = h2h.find((o) => o.name === away)?.price ?? null;
  const dOdds = h2h.find((o) => o.name === "Draw")?.price ?? null;
  const line = base.totals?.[0]?.point ?? (sport === "soccer" ? 2.6 : null);
  if (!hOdds || !aOdds || line === null || line <= 0) return base;

  const inv = 1 / hOdds + 1 / aOdds + (dOdds ? 1 / dOdds : 0);
  const ph = 1 / hOdds / inv;
  const pa = 1 / aOdds / inv;
  const share = Math.min(0.72, Math.max(0.28, 0.5 + 0.45 * (ph - pa)));
  const lh = Math.max(0.02, line * share * frac);
  const la = Math.max(0.02, line * (1 - share) * frac);

  const MAXG = sport === "soccer" ? 8 : Math.min(60, Math.ceil(line));
  const hp = Array.from({ length: MAXG + 1 }, (_, k) => poisson(lh, k));
  const ap = Array.from({ length: MAXG + 1 }, (_, k) => poisson(la, k));
  const joint: Array<{ h: number; a: number; p: number }> = [];
  for (let i = 0; i <= MAXG; i++)
    for (let j = 0; j <= MAXG; j++) joint.push({ h: hs + i, a: as + j, p: hp[i]! * ap[j]! });
  const sum = (f: (h: number, a: number) => boolean) =>
    joint.reduce((acc, c) => acc + (f(c.h, c.a) ? c.p : 0), 0);
  const out = (name: string, p: number, point?: number): Outcome | null => {
    const price = priceOf(p);
    if (!price) return null;
    return point === undefined ? { name, price } : { name, price, point };
  };

  const markets: Partial<Record<MarketKey, Outcome[]>> = { ...base };
  const pHome = sum((h, a) => h > a);
  const pAway = sum((h, a) => a > h);
  const pDraw = sum((h, a) => h === a);
  const newH2h = [
    out(home, pHome),
    dOdds ? out("Draw", pDraw) : null,
    out(away, pAway),
  ].filter((o): o is Outcome => o !== null);
  if (newH2h.length >= 2) markets.h2h = newH2h;

  if (dOdds) {
    const dc = [
      out("1X", pHome + pDraw),
      out("12", pHome + pAway),
      out("X2", pDraw + pAway),
    ].filter((o): o is Outcome => o !== null);
    if (dc.length === 3) markets.double_chance = dc;
    const dnb = [out(home, pHome / (pHome + pAway)), out(away, pAway / (pHome + pAway))].filter(
      (o): o is Outcome => o !== null,
    );
    if (dnb.length === 2) markets.draw_no_bet = dnb;
  }

  if (base.totals?.[0]?.point !== undefined && base.totals[0].point !== null) {
    const pt = base.totals[0].point;
    const over = sum((h, a) => h + a > pt);
    const o = out("Over", over, pt);
    const u = out("Under", 1 - over, pt);
    if (o && u) markets.totals = [o, u];
  }

  if (sport === "soccer") {
    const btts = [
      out("Yes", sum((h, a) => h > 0 && a > 0)),
      out("No", sum((h, a) => h === 0 || a === 0)),
    ].filter((o): o is Outcome => o !== null);
    if (btts.length === 2) markets.btts = btts;

    const cs = joint
      .filter((c) => c.h <= 4 && c.a <= 4)
      .sort((x, y) => y.p - x.p)
      .map((c) => out(`${c.h}-${c.a}`, c.p))
      .filter((o): o is Outcome => o !== null);
    if (cs.length >= 2) markets.correct_score = cs;


    const oe = [
      out("Odd", sum((h, a) => (h + a) % 2 === 1)),
      out("Even", sum((h, a) => (h + a) % 2 === 0)),
    ].filter((o): o is Outcome => o !== null);
    if (oe.length === 2) markets.odd_even = oe;
  }
  return markets;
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
  const live = state === "in";
  const clock = comp.status?.displayClock ?? null;
  let markets = marketsFrom(comp.odds?.[0], home, away, sport);
  const liveHome = score(homeC);
  const liveAway = score(awayC);
  if (live && liveHome !== null && liveAway !== null) {
    markets = liveMarkets(
      markets,
      sport,
      home,
      away,
      liveHome,
      liveAway,
      remainingFraction(sport, clock, comp.status?.period ?? null),
    );
  }
  return {
    id: `${sport}:${league}:${id}`,
    sportKey: `${sport}:${league}`,
    leagueId: league,
    league: leagueName,
    home,
    away,
    homeLogo: teamLogo(homeC),
    awayLogo: teamLogo(awayC),
    commenceTime: comp.date ?? raw.date ?? new Date().toISOString(),
    completed,
    live,
    homeScore: regulationScore(homeC, sport, league),
    awayScore: regulationScore(awayC, sport, league),
    clock,
    statusDetail: comp.status?.type?.shortDetail ?? comp.status?.type?.detail ?? null,
    markets,
  };
}


function ymd(offsetDays = 0) {
  return new Date(Date.now() + offsetDays * 864e5).toISOString().slice(0, 10).replace(/-/g, "");
}

/**
 * The primary ESPN host (site.api.espn.com) blocks some datacenter IPs with a
 * 403 from its edge. Mirrors serve the same JSON, so every request falls back
 * through them. The mirror ignores multi-day `dates` ranges (it answers 400),
 * so the range is dropped for the fallback attempt.
 */
function mirrorUrls(url: string): string[] {
  const noRange = url.replace(/([?&])dates=\d{8}-\d{8}&?/, "$1").replace(/[?&]$/, "");
  return [
    url,
    noRange.replace("https://site.api.espn.com", "https://site.web.api.espn.com"),
    url.replace("https://site.api.espn.com", "https://site.web.api.espn.com"),
  ];
}

async function getJson(url: string): Promise<Record<string, unknown> | null> {
  for (const candidate of mirrorUrls(url)) {
    try {
      const res = await fetch(candidate, {
        headers: { accept: "application/json", "user-agent": "Mozilla/5.0" },
      });
      if (!res.ok) continue;
      const json = (await res.json()) as Record<string, unknown>;
      if (json && typeof json === "object" && "code" in json && "message" in json) continue;
      return json;
    } catch {
      /* try the next mirror */
    }
  }
  return null;
}

/** All events of one league for the next few days, odds included. */
async function leagueEvents(sport: string, league: string): Promise<ScoreEvent[]> {
  return cached(
    `espnv2:${sport}:${league}:${ymd()}`,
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
    `espnlivev2:${sport}:${league}`,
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
async function pool<T>(items: string[], fn: (i: string) => Promise<T[]>, size = 14): Promise<T[]> {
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
  // Una sola consulta trae la caché de todas las ligas de golpe.
  await warmCache(list.map((l) => `espnv2:${sport}:${l}:${ymd()}`));
  const base = await pool(list, (l) => leagueEvents(sport, l));
  const map = new Map(base.map((e) => [e.id, e]));
  // Refresh leagues that have an in-play game, or one that kicked off recently
  // (the cached fixture list may not know it started yet).
  const now = Date.now();
  const liveLeagues = [
    ...new Set(
      base
        .filter((e) => {
          if (e.completed) return false;
          if (e.live) return true;
          const t = +new Date(e.commenceTime);
          return t <= now && now - t < 4 * 3600_000;
        })
        .map((e) => e.leagueId),
    ),
  ];
  if (liveLeagues.length > 0) {
    for (const e of await pool(liveLeagues, (l) => leagueLive(sport, l))) {
      const previous = map.get(e.id);
      // Live scoreboard payloads often omit sportsbook odds. Keep the pre-game
      // market as the probability baseline, then move it using the current
      // score and exact clock on every live refresh.
      const baseMarkets = previous?.markets ?? e.markets ?? {};
      const markets = e.live && e.homeScore !== null && e.awayScore !== null
        ? liveMarkets(
            baseMarkets,
            sport,
            e.home,
            e.away,
            e.homeScore,
            e.awayScore,
            remainingFraction(sport, e.clock, null),
          )
        : (e.markets ?? baseMarkets);
      map.set(e.id, { ...e, markets });
    }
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
    homeLogo: f.homeLogo,
    awayLogo: f.awayLogo,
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

export async function fetchOdds(sportKey: string, limit = 400): Promise<NormalizedEvent[]> {
  const { sport, leagueId } = parseKey(sportKey);
  const fixtures = await sportFixtures(sport, leagueId ? [leagueId] : undefined);
  return order(upcoming(fixtures).slice(0, limit));
}

export async function fetchOddsMulti(sportKeys: string[], limit = 400): Promise<NormalizedEvent[]> {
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
        `espnres:regulation-v3:${eventId}`,
        async () => {
          // Summary is event-specific and includes period scores. The scoreboard
          // endpoint can ignore `event=` and return a different match.
          const json = await getJson(`${BASE}/${sport}/${league}/summary?event=${rawId}`);
          const header = json?.["header"] as EspnEvent | undefined;
          const events = header ? [header] : [];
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

/**
 * Un solo partido con todos sus mercados. Si la consulta directa no trae
 * cuotas, buscamos el partido dentro del marcador de su liga (que sí las trae).
 */
export async function fetchEventDetail(eventId: string): Promise<ScoreEvent | null> {
  const [direct] = await fetchEventResults([eventId], 60_000);
  const [sport, league] = eventId.split(":");
  if (sport && league) {
    const list = await leagueEvents(sport, league);
    const base = list.find((e) => e.id === eventId);
    const liveList = direct?.live ? await leagueLive(sport, league) : [];
    const current = liveList.find((e) => e.id === eventId) ?? direct ?? base;
    if (current) {
      const baseMarkets = base?.markets ?? current.markets ?? {};
      const markets = current.live && current.homeScore !== null && current.awayScore !== null
        ? liveMarkets(
            baseMarkets,
            sport,
            current.home,
            current.away,
            current.homeScore,
            current.awayScore,
            remainingFraction(sport, current.clock, null),
          )
        : Object.keys(current.markets ?? {}).length > 0
          ? (current.markets ?? baseMarkets)
          : baseMarkets;
      return { ...current, markets };
    }
  }
  return direct ?? null;
}

/**
 * Cuotas reales del mercado para un partido (aunque ya haya terminado).
 * Se usa al liquidar los pronósticos VIP: la cuota que se muestra es la del
 * mercado, no la que publicó el admin.
 */
export async function fetchEventMarkets(
  eventId: string,
): Promise<Partial<Record<MarketKey, Outcome[]>>> {
  const [sport, league] = eventId.split(":");
  if (!sport || !league) return {};
  const list = await leagueEvents(sport, league);
  const base = list.find((e) => e.id === eventId);
  if (base?.markets && Object.keys(base.markets).length > 0) return base.markets;
  const detail = await fetchEventDetail(eventId);
  return detail?.markets ?? {};
}



/** Live (in-play) games only. */
export async function fetchScores(sportKey: string) {
  const { sport, leagueId } = parseKey(sportKey);
  const all = await sportFixtures(sport, leagueId ? [leagueId] : undefined);
  return all
    .filter((e) => e.live)
    .slice(0, 100)
    .map((e) => ({
      id: e.id,
      league: e.league,
      home: e.home,
      away: e.away,
      homeLogo: e.homeLogo,
      awayLogo: e.awayLogo,
      commenceTime: e.commenceTime,
      homeScore: e.homeScore ?? 0,
      awayScore: e.awayScore ?? 0,
      clock: e.clock,
      statusDetail: e.statusDetail,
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
  clock: string | null;
  statusDetail: string | null;
};

/** Current live/finished state + score for specific event ids. */
export async function fetchEventStates(eventIds: string[]): Promise<EventState[]> {
  const ids = [...new Set(eventIds.filter(Boolean))];
  if (ids.length === 0) return [];
  const events = await fetchEventResults(ids, 25_000);
  return events.map((e) => ({
    id: e.id,
    live: e.live,
    completed: e.completed,
    homeScore: e.homeScore,
    awayScore: e.awayScore,
    commenceTime: e.commenceTime,
    home: e.home,
    away: e.away,
    clock: e.clock,
    statusDetail: e.statusDetail,
  }));
}
