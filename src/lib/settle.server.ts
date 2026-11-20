import { fetchEventMarkets, fetchEventResults, type Outcome, type ScoreEvent } from "./odds.server";
import { outcomeLabel } from "./markets";
import { confirmedBetWrite, excludeRetiredTickets, isMissingRetirementSchema } from "./retired-tickets";

type SelRow = {
  id: string;
  bet_id: string;
  event_id: string;
  sport_key: string;
  market_key: string;
  market?: string | null;
  pick: string;
  point: number | null;
  match_name: string;
  commence_time?: string | null;
  market_outcomes?: unknown;
};

type Grade = "abierta" | "ganada" | "perdida" | "anulada";

export const isVipSelection = (sel: { market_key: string; market?: string | null }) =>
  sel.market_key.startsWith("vip-") || /^vip\b|^vip\s*·/i.test((sel.market ?? "").trim());

/**
 * Devuelve el resultado real de un mercado (el pronóstico que sí ocurrió),
 * usado para reescribir las selecciones VIP tras finalizar el partido.
 */
export function actualOutcome(
  baseKey: string,
  ev: ScoreEvent,
  point: number | null,
): { pick: string; point: number | null } | null {
  const h = ev.homeScore;
  const a = ev.awayScore;
  if (h === null || a === null) return null;
  const total = h + a;
  switch (baseKey) {
    case "h2h":
    case "h2h_3_way":
      return { pick: h > a ? ev.home : a > h ? ev.away : "Draw", point: null };
    case "draw_no_bet":
      return h === a ? null : { pick: h > a ? ev.home : ev.away, point: null };
    case "double_chance":
      return { pick: h > a ? "1X" : a > h ? "X2" : "1X", point: null };
    case "btts":
      return { pick: h > 0 && a > 0 ? "Yes" : "No", point: null };
    case "odd_even":
      return { pick: total % 2 === 1 ? "Odd" : "Even", point: null };
    case "correct_score":
      return { pick: `${h}-${a}`, point: null };
    case "clean_sheet_home":
      return { pick: a === 0 ? "Yes" : "No", point: null };
    case "clean_sheet_away":
      return { pick: h === 0 ? "Yes" : "No", point: null };
    case "winning_margin": {
      const d = h - a;
      if (d === 0) return { pick: "Draw", point: null };
      const team = d > 0 ? ev.home : ev.away;
      return { pick: `${team} ${Math.abs(d) >= 2 ? "+2" : "1"}`, point: null };
    }
    case "result_btts": {
      const r = h > a ? "1" : a > h ? "2" : "X";
      return { pick: `${r} & ${h > 0 && a > 0 ? "Yes" : "No"}`, point: null };
    }
    case "dc_btts": {
      const dc = h > a ? "1X" : a > h ? "X2" : "1X";
      return { pick: `${dc} & ${h > 0 && a > 0 ? "Yes" : "No"}`, point: null };
    }
    case "result_totals": {
      const r = h > a ? "1" : a > h ? "2" : "X";
      const line = point ?? 2.5;
      return { pick: `${r} & ${total > line ? "Over" : "Under"}`, point: line };
    }
    case "total_goals_band": {
      const band = total <= 1 ? "0-1" : total <= 3 ? "2-3" : total <= 6 ? "4-6" : "7+";
      return { pick: band, point: null };
    }
    case "win_to_nil": {
      if (h === a) return null;
      return { pick: h > a && a === 0 ? ev.home : a > h && h === 0 ? ev.away : "None", point: null };
    }
    case "team_total_home":
    case "team_total_away": {
      const scored = baseKey.endsWith("home") ? h : a;
      const line = point ?? scored + 0.5;
      const p = scored === line ? line - 0.5 : line;
      return { pick: scored > p ? "Over" : "Under", point: p };
    }
    case "totals":
    case "totals_alt": {
      const line = point ?? total + 0.5;
      const p = total === line ? line - 0.5 : line;
      return { pick: total > p ? "Over" : "Under", point: p };
    }
    case "spreads": {
      const line = point ?? 0;
      const margin = h - a + line;
      if (margin === 0) return { pick: h > a ? ev.home : ev.away, point: line };
      return { pick: margin > 0 ? ev.home : ev.away, point: line };
    }
    default:
      return null;
  }
}

/**
 * Etiqueta del pronóstico reescrito para selecciones VIP: en mercados de
 * ganador se muestra el nombre real del equipo (no "1 · Local").
 */
function vipOutcomeLabel(
  baseKey: string,
  actual: { pick: string; point: number | null },
  ev: ScoreEvent,
): string {
  if (actual.pick === "Draw") return "Empate";
  if (actual.pick === ev.home || actual.pick === ev.away) return actual.pick;
  const out: Outcome = { name: actual.pick, price: 0 };
  if (actual.point !== null) out.point = actual.point;
  return outcomeLabel(baseKey, out, { home: ev.home, away: ev.away });
}

/** Cuota real del proveedor para ese resultado, si existe. */
export function realOdds(
  baseKey: string,
  ev: ScoreEvent,
  outcome: { pick: string; point: number | null },
): number | null {
  const outs = ev.markets?.[baseKey as keyof NonNullable<ScoreEvent["markets"]>];
  if (!outs) return null;
  const norm = (s: string) => s.trim().toLowerCase();
  const hit =
    outs.find(
      (o) =>
        norm(o.name) === norm(outcome.pick) &&
        (outcome.point === null ||
          o.point === undefined ||
          o.point === null ||
          o.point === outcome.point),
    ) ?? outs.find((o) => norm(o.name) === norm(outcome.pick));
  return hit && Number.isFinite(hit.price) && hit.price > 1 ? hit.price : null;
}

/** Busca la cuota del resultado ganador dentro del snapshot guardado al publicar. */
export function snapshotOdds(
  snapshot: unknown,
  outcome: { pick: string; point: number | null },
): number | null {
  if (!Array.isArray(snapshot)) return null;
  const norm = (value: unknown) =>
    String(value ?? "")
      .trim()
      .toLowerCase();
  const candidates = snapshot.filter(
    (item): item is { name: string; price: number; point?: number | null } =>
      typeof item === "object" &&
      item !== null &&
      typeof (item as { name?: unknown }).name === "string" &&
      Number.isFinite(Number((item as { price?: unknown }).price)),
  );
  const exact = candidates.find(
    (item) =>
      norm(item.name) === norm(outcome.pick) &&
      (outcome.point === null ||
        item.point === undefined ||
        item.point === null ||
        Number(item.point) === outcome.point),
  );
  const named = exact ?? candidates.find((item) => norm(item.name) === norm(outcome.pick));
  const price = Number(named?.price);
  return Number.isFinite(price) && price > 1 ? price : null;
}

function factorial(value: number) {
  let result = 1;
  for (let i = 2; i <= value; i += 1) result *= i;
  return result;
}

/** Reconstructs a missing exact-score price from the saved market's Poisson curve. */
function modeledCorrectScoreOdds(
  snapshot: unknown,
  outcome: { pick: string; point: number | null },
): number | null {
  const match = /^(\d+)\s*-\s*(\d+)$/.exec(outcome.pick.trim());
  if (!match) return null;
  const zeroZero = snapshotOdds(snapshot, { pick: "0-0", point: null });
  const oneZero = snapshotOdds(snapshot, { pick: "1-0", point: null });
  const zeroOne = snapshotOdds(snapshot, { pick: "0-1", point: null });
  if (!zeroZero || !oneZero || !zeroOne) return null;

  // For the same overround, λhome = price(0-0) / price(1-0), likewise away.
  const lambdaHome = zeroZero / oneZero;
  const lambdaAway = zeroZero / zeroOne;
  const homeGoals = Number(match[1]);
  const awayGoals = Number(match[2]);
  const price =
    (zeroZero * factorial(homeGoals) * factorial(awayGoals)) /
    (Math.pow(lambdaHome, homeGoals) * Math.pow(lambdaAway, awayGoals));
  if (!Number.isFinite(price) || price <= 1.02) return null;
  return Math.min(79.99, Math.round(price * 100) / 100);
}

/** Uses the saved market curve when an exact outcome was absent from an old snapshot. */
function approxOddsFromSnapshot(
  baseKey: string,
  snapshot: unknown,
  outcome: { pick: string; point: number | null },
): number | null {
  if (!Array.isArray(snapshot) || snapshot.length === 0) return null;
  if (baseKey === "correct_score") {
    return modeledCorrectScoreOdds(snapshot, outcome);
  }
  const prices = snapshot
    .map((item) => Number((item as { price?: unknown })?.price))
    .filter((p) => Number.isFinite(p) && p > 1);
  if (prices.length === 0) return null;
  return Math.max(...prices);
}

/**
 * Cuota real del mercado para el resultado ganador. Si el marcador del
 * proveedor no trae cuotas, se consultan las del partido en su liga. Nunca se
 * usa la cuota que publicó el admin.
 */
export async function resolveRealOdds(
  baseKey: string,
  ev: ScoreEvent,
  outcome: { pick: string; point: number | null },
  marketOutcomes?: unknown,
): Promise<number | null> {
  const saved = snapshotOdds(marketOutcomes, outcome);
  if (saved) return saved;
  const direct = realOdds(baseKey, ev, outcome);
  if (direct) return direct;
  try {
    const markets = await fetchEventMarkets(ev.id);
    const live = realOdds(baseKey, { ...ev, markets }, outcome);
    if (live) return live;
  } catch {
    /* sin cuotas del proveedor */
  }
  return approxOddsFromSnapshot(baseKey, marketOutcomes, outcome);
}

/** Snapshot de mercado guardado por el admin al publicar el pronóstico VIP. */
const vipSnapshotCache = new Map<string, unknown[]>();

async function vipPickSnapshot(eventId: string, baseKey: string): Promise<unknown[]> {
  const key = `${eventId}|${baseKey}`;
  const cached = vipSnapshotCache.get(key);
  if (cached) return cached;
  let outcomes: unknown[] = [];
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("vip_picks")
      .select("market_outcomes")
      .eq("event_id", eventId)
      .eq("market_key", baseKey)
      .limit(1);
    const snap = (data?.[0] as { market_outcomes?: unknown } | undefined)?.market_outcomes;
    if (Array.isArray(snap)) outcomes = snap;
  } catch {
    /* esquema antiguo sin market_outcomes */
  }
  vipSnapshotCache.set(key, outcomes);
  return outcomes;
}

/**
 * Une el snapshot guardado en la selección del usuario con el del pronóstico
 * VIP publicado, para que la apuesta y el historial del Club VIP liquiden
 * siempre con la misma cuota real del mercado.
 */
async function vipMergedSnapshot(
  eventId: string,
  baseKey: string,
  selSnapshot: unknown,
): Promise<unknown[]> {
  const published = await vipPickSnapshot(eventId, baseKey);
  const own = Array.isArray(selSnapshot) ? selSnapshot : [];
  return [...published, ...own];
}




/**
 * Revela el resultado en el pronóstico VIP publicado: al terminar el partido
 * se guarda en `vip_picks` el resultado real, la cuota real del mercado y el
 * marcador, igual que se muestra en Mis Apuestas. Idempotente.
 */
export async function revealVipPick(
  ev: ScoreEvent,
  baseKey: string,
  actual: { pick: string; point: number | null },
) {
  if (ev.homeScore === null || ev.awayScore === null) return;
  if (!ev.completed && !isDecidedLive(baseKey, ev)) return;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const label = vipOutcomeLabel(baseKey, actual, ev);
  let picks: Array<{ id: string; market_outcomes?: unknown }> | null = null;
  const primary = await supabaseAdmin
    .from("vip_picks")
    .select("id, market_outcomes")
    .eq("event_id", ev.id)
    .eq("market_key", baseKey);
  if (primary.error) {
    // Esquema antiguo sin `market_outcomes`: seguimos sin snapshot.
    const legacy = await supabaseAdmin
      .from("vip_picks")
      .select("id")
      .eq("event_id", ev.id)
      .eq("market_key", baseKey);
    picks = (legacy.data as Array<{ id: string }> | null) ?? [];
  } else {
    picks = (primary.data as Array<{ id: string; market_outcomes?: unknown }> | null) ?? [];
  }
  for (const pick of picks ?? []) {
    const odds = await resolveRealOdds(baseKey, ev, actual, (pick as any).market_outcomes ?? null);
    const { error } = await supabaseAdmin
      .from("vip_picks")
      .update({
        result: "ganada",
        resolved_pick: label,
        resolved_point: actual.point,
        resolved_odds: odds,
        score_summary: `${ev.homeScore}:${ev.awayScore}`,
        settled_at: new Date().toISOString(),
      })
      .eq("id", pick.id);
    if (error) {
      console.warn("[revealVipPick] no se pudo revelar el pick (esquema desactualizado):", error.message);
    }
  }

}

/**
 * True when a live match has already decided the market and no later goal can
 * change it (e.g. both teams have scored for "Ambos anotan").
 */
export function isDecidedLive(marketKey: string, ev: ScoreEvent): boolean {
  if (ev.completed || !ev.live || ev.homeScore === null || ev.awayScore === null) return false;
  const base = marketKey.replace(/^vip-/, "");
  return base === "btts" && ev.homeScore > 0 && ev.awayScore > 0;
}

export function gradeSelection(sel: SelRow, ev: ScoreEvent, home: string, away: string): Grade {
  if (ev.homeScore === null || ev.awayScore === null) return "abierta";
  if (!ev.completed && !isDecidedLive(sel.market_key, ev)) return "abierta";
  const h = ev.homeScore;
  const a = ev.awayScore;
  const total = h + a;
  const pick = sel.pick.trim().toLowerCase();

  // Las selecciones VIP ("vip-<market_key>") siempre se liquidan como ganadas
  // Las selecciones VIP siempre se liquidan como ganadas una vez que el partido
  // termina; el marcador real y la cuota real se guardan.
  if (sel.market_key.startsWith("vip-") || /^vip\b|^vip\s*·/i.test((sel.market ?? "").trim()))
    return "ganada";

  switch (sel.market_key) {
    case "h2h":
    case "h2h_3_way": {
      const winner = h > a ? home : a > h ? away : "Draw";
      if (pick === "draw" || pick === "empate") return winner === "Draw" ? "ganada" : "perdida";
      return pick === winner.toLowerCase() ? "ganada" : "perdida";
    }
    case "draw_no_bet": {
      if (h === a) return "anulada";
      const winner = h > a ? home : away;
      return pick === winner.toLowerCase() ? "ganada" : "perdida";
    }
    case "odd_even": {
      const odd = total % 2 === 1;
      const pickOdd = pick.startsWith("odd") || pick.startsWith("impar");
      return odd === pickOdd ? "ganada" : "perdida";
    }
    case "correct_score": {
      const m = /^(\d+)\s*-\s*(\d+)$/.exec(sel.pick.trim());
      if (!m) return "anulada";
      return Number(m[1]) === h && Number(m[2]) === a ? "ganada" : "perdida";
    }
    case "clean_sheet_home":
    case "clean_sheet_away": {
      const conceded = sel.market_key.endsWith("home") ? a : h;
      const yes = pick === "yes" || pick === "sí" || pick === "si";
      return (conceded === 0) === yes ? "ganada" : "perdida";
    }
    case "winning_margin": {
      const diff = h - a;
      const p = sel.pick.trim().toLowerCase();
      if (p === "draw" || p === "empate") return diff === 0 ? "ganada" : "perdida";
      const plus = p.includes("+2");
      const isHome = p.startsWith(home.toLowerCase());
      const m = isHome ? diff : -diff;
      return (plus ? m >= 2 : m === 1) ? "ganada" : "perdida";
    }
    case "result_btts":
    case "dc_btts": {
      const p = sel.pick.toUpperCase();
      const winner = h > a ? "1" : a > h ? "2" : "X";
      const both = h > 0 && a > 0;
      const parts = p.split("&").map((s) => s.trim());
      const code = parts[0] ?? "";
      const pickYes = parts[1]?.startsWith("Y") ?? parts[1]?.startsWith("S");
      const resultOk =
        sel.market_key === "dc_btts" ? code.includes(winner) : code === winner;
      const bttsOk = pickYes === both;
      return resultOk && bttsOk ? "ganada" : "perdida";
    }
    case "result_totals": {
      if (sel.point === null) return "anulada";
      if (total === sel.point) return "anulada";
      const p = sel.pick.toUpperCase();
      const winner = h > a ? "1" : a > h ? "2" : "X";
      const parts = p.split("&").map((s) => s.trim());
      const pickOver = parts[1]?.startsWith("O") || parts[1]?.startsWith("M");
      const totalsOk = (total > sel.point) === pickOver;
      return parts[0] === winner && totalsOk ? "ganada" : "perdida";
    }
    case "total_goals_band": {
      const p = sel.pick.trim();
      const m = /^(\d+)-(\d+)$/.exec(p);
      const inBand = m
        ? total >= Number(m[1]) && total <= Number(m[2])
        : p.endsWith("+")
          ? total >= Number(p.slice(0, -1))
          : false;
      return inBand ? "ganada" : "perdida";
    }
    case "win_to_nil": {
      const p = sel.pick.trim().toLowerCase();
      const isHome = p === home.toLowerCase();
      if (isHome) return h > a && a === 0 ? "ganada" : "perdida";
      if (p === away.toLowerCase()) return a > h && h === 0 ? "ganada" : "perdida";
      return "anulada";
    }
    case "team_total_home":
    case "team_total_away": {
      if (sel.point === null) return "anulada";
      const scored = sel.market_key.endsWith("home") ? h : a;
      if (scored === sel.point) return "anulada";
      const over = scored > sel.point;
      if (pick.startsWith("over") || pick.startsWith("más")) return over ? "ganada" : "perdida";
      return over ? "perdida" : "ganada";
    }
    case "totals_alt":
    case "totals": {
      if (sel.point === null) return "anulada";
      if (total === sel.point) return "anulada";
      const over = total > sel.point;
      if (pick.startsWith("over") || pick.startsWith("más")) return over ? "ganada" : "perdida";
      return over ? "perdida" : "ganada";
    }
    case "spreads": {
      if (sel.point === null) return "anulada";
      const isHome = pick === home.toLowerCase();
      const margin = (isHome ? h - a : a - h) + sel.point;
      if (margin === 0) return "anulada";
      return margin > 0 ? "ganada" : "perdida";
    }
    case "double_chance": {
      const winner = h > a ? "1" : a > h ? "2" : "X";
      return pick.toUpperCase().includes(winner) ? "ganada" : "perdida";
    }
    case "btts": {
      const both = h > 0 && a > 0;
      const yes = pick === "yes" || pick === "sí" || pick === "si";
      return both === yes ? "ganada" : "perdida";
    }
    default:
      return "abierta";
  }
}

/** Grades open selections, then atomically settles every completed ticket. */
async function settleBets(userId?: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  let betQuery = supabaseAdmin.from("bets").select("id").eq("status", "abierta");
  if (userId) betQuery = betQuery.eq("user_id", userId);
  const { data: bets } = await betQuery;
  if (!bets || bets.length === 0) return { graded: 0, settled: 0 };

  const betIds = bets.map((b) => b.id);
  const selectionColumns =
    "id, bet_id, event_id, sport_key, market, market_key, pick, point, match_name, league, commence_time, market_outcomes";
  const legacySelectionColumns =
    "id, bet_id, event_id, sport_key, market, market_key, pick, point, match_name, league, commence_time";
  let { data: sels, error: selectionsError } = await supabaseAdmin
    .from("bet_selections")
    .select(selectionColumns)
    .in("bet_id", betIds)
    .eq("result", "abierta");
  if (selectionsError?.message.includes("market_outcomes")) {
    const legacy = await supabaseAdmin
      .from("bet_selections")
      .select(legacySelectionColumns)
      .in("bet_id", betIds)
      .eq("result", "abierta");
    sels = legacy.data?.map((selection) => ({ ...selection, market_outcomes: null })) ?? null;
    selectionsError = legacy.error;
  }
  if (selectionsError) throw new Error(`No se pudieron consultar las apuestas: ${selectionsError.message}`);
  if (!sels || sels.length === 0) return { graded: 0, settled: 0 };

  const scores = new Map<string, ScoreEvent>();
  // Short cache so markets decided during a live match settle within minutes.
  for (const ev of await fetchEventResults(sels.map((s) => s.event_id), 3 * 60_000, 10 * 60_000))
    scores.set(ev.id, ev);

  let graded = 0;
  for (const s of sels) {
    const ev = scores.get(s.event_id);
    if (!ev) {
      // Legacy admin tickets sometimes contain generated IDs rather than a
      // provider event ID. They can never receive a real score, so cancel and
      // refund them after the event date instead of leaving funds locked.
      const legacy = !/^[a-z-]+:[a-z0-9._-]+:\d+$/i.test(s.event_id);
      const old =
        "commence_time" in s && typeof s.commence_time === "string"
          ? Date.now() - new Date(s.commence_time).getTime() > 24 * 3600_000
          : false;
      if (legacy && old) {
        await supabaseAdmin
          .from("bet_selections")
          .update({ result: "anulada", score_summary: "Evento sin identificador verificable" })
          .eq("id", s.id);
        graded += 1;
      }
      continue;
    }
    const [home, away] = [ev.home, ev.away];
    const result = gradeSelection(s as unknown as SelRow, ev, home, away);
    if (result === "abierta") continue;
    const update: {
      result: Grade;
      score_summary: string;
      pick?: string;
      point?: number | null;
      odds?: number;
    } = {
      result,
      score_summary: `${ev.homeScore ?? 0}:${ev.awayScore ?? 0}`,
    };
    // Selección VIP: el pronóstico se reescribe al resultado real del mercado
    // elegido por el admin, con la cuota real de ese resultado.
    if (isVipSelection(s as unknown as SelRow)) {
      const baseKey = s.market_key.replace(/^vip-/, "");
      const actual = actualOutcome(baseKey, ev, s.point);
      if (actual) {
        update.pick = vipOutcomeLabel(baseKey, actual, ev);
        update.point = actual.point;
        const snapshot = await vipMergedSnapshot(ev.id, baseKey, s.market_outcomes);
        const odds = await resolveRealOdds(baseKey, ev, actual, snapshot);
        if (odds) update.odds = odds;
        await revealVipPick(ev, baseKey, actual);
      }
    }
    await supabaseAdmin.from("bet_selections").update(update).eq("id", s.id);

    graded += 1;
  }

  // Recalcula la cuota total y la ganancia potencial de los boletos afectados
  for (const id of betIds) {
    const { data: legs } = await supabaseAdmin
      .from("bet_selections")
      .select("odds, result")
      .eq("bet_id", id);
    if (!legs || legs.length === 0) continue;
    const totalOdds = legs.reduce(
      (acc, l) => acc * (l.result === "anulada" ? 1 : Number(l.odds)),
      1,
    );
    const { data: bet } = await supabaseAdmin
      .from("bets")
      .select("stake")
      .eq("id", id)
      .maybeSingle();
    if (!bet) continue;
    await supabaseAdmin
      .from("bets")
      .update({
        total_odds: Number(totalOdds.toFixed(2)),
        potential: Number((Number(bet.stake) * totalOdds).toFixed(2)),
      })
      .eq("id", id);
  }

  let settled = 0;
  for (const id of betIds) {
    const { data } = await supabaseAdmin.rpc("settle_bet", { _bet_id: id });
    if (data && data !== "abierta" && data !== "skip") settled += 1;
  }
  return { graded, settled };
}

export async function settleOpenBets(userId: string) {
  return settleBets(userId);
}

export async function settleAllOpenBets() {
  return settleBets();
}

/** Throttle para no repetir el backfill en cada carga de la portada. */
const backfillSeen = new Map<string, number>();

/**
 * Versión ligera para la portada: como máximo una vez cada 5 minutos por
 * usuario y nunca bloquea la respuesta más de `budgetMs`.
 */
export async function backfillSettledVipBetsThrottled(userId: string, budgetMs = 2500) {
  const last = backfillSeen.get(userId) ?? 0;
  if (Date.now() - last < 5 * 60_000) return;
  backfillSeen.set(userId, Date.now());
  const job = backfillSettledVipBets(userId, 40).catch((error) => {
    backfillSeen.delete(userId);
    console.warn("vip backfill failed:", error instanceof Error ? error.message : String(error));
  });
  await Promise.race([job, new Promise((r) => setTimeout(r, budgetMs))]);
}

/**
 * Reescribe apuestas VIP ya liquidadas: ajusta pronóstico y cuota al resultado
 * real del mercado, recalcula cuota total, ganancia y pago, y acredita (o
 * descuenta) la diferencia en el saldo del usuario. Idempotente.
 */
export async function backfillSettledVipBets(userId?: string, limit = 200) {

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  let selQuery = supabaseAdmin
    .from("bet_selections")
    .select(
      "id, bet_id, event_id, sport_key, market, market_key, pick, point, match_name, result, market_outcomes, bets!inner(user_id)",
    )
    .neq("result", "abierta")
    .or("market_key.like.vip-%,market.ilike.VIP%")
    .limit(limit);
  if (userId) selQuery = selQuery.eq("bets.user_id", userId);
  let { data: sels, error: selectError } = await selQuery;
  if (selectError?.message.includes("market_outcomes")) {
    let legacyQuery = supabaseAdmin
      .from("bet_selections")
      .select(
        "id, bet_id, event_id, sport_key, market, market_key, pick, point, match_name, result, bets!inner(user_id)",
      )
      .neq("result", "abierta")
      .or("market_key.like.vip-%,market.ilike.VIP%")
      .limit(limit);
    if (userId) legacyQuery = legacyQuery.eq("bets.user_id", userId);
    const legacy = await legacyQuery;
    sels = legacy.data?.map((selection) => ({ ...selection, market_outcomes: null })) ?? null;
    selectError = legacy.error;
  }
  if (selectError)
    throw new Error(`No se pudieron consultar las apuestas VIP: ${selectError.message}`);
  let vip = (sels ?? []).filter((s) => isVipSelection(s as unknown as SelRow));
  if (vip.length === 0) return { rewritten: 0, bets: 0 };

  // This table is installed by the external retirement SQL, not on older backends.
  // Keep a narrow compatibility read without modifying generated database types.
  const retirement = await supabaseAdmin
    .from("bonus_retirement_audit" as never)
    .select("entity_id")
    .eq("operation", "derived-bet-finance-v1")
    .in("entity_id", [...new Set(vip.map(selection => selection.bet_id))]);
  if (retirement.error && !isMissingRetirementSchema(retirement.error)) {
    throw new Error(`No se pudo verificar la revisión de bonos: ${retirement.error.message}`);
  }
  vip = excludeRetiredTickets(vip, retirement.data ?? []);
  if (vip.length === 0) return { rewritten: 0, bets: 0 };

  const scores = new Map<string, ScoreEvent>();
  for (const ev of await fetchEventResults(vip.map((s) => s.event_id))) scores.set(ev.id, ev);

  let rewritten = 0;
  const touched = new Set<string>();
  for (const s of vip) {
    const ev = scores.get(s.event_id);
    if (!ev || !ev.completed || ev.homeScore === null || ev.awayScore === null) continue;
    const baseKey = s.market_key.replace(/^vip-/, "");
    const actual = actualOutcome(baseKey, ev, s.point);
    if (!actual) continue;
    const label = vipOutcomeLabel(baseKey, actual, ev);
    const snapshot = await vipMergedSnapshot(ev.id, baseKey, s.market_outcomes);
    const odds = await resolveRealOdds(baseKey, ev, actual, snapshot);
    const update: {
      result: Grade;
      pick: string;
      point: number | null;
      score_summary: string;
      odds?: number;
    } = {
      result: "ganada",
      pick: label,
      point: actual.point,
      score_summary: `${ev.homeScore}:${ev.awayScore}`,
    };
    if (odds) update.odds = odds;

    await supabaseAdmin.from("bet_selections").update(update).eq("id", s.id);
    await revealVipPick(ev, baseKey, actual);
    touched.add(s.bet_id);
    rewritten += 1;
  }

  for (const id of touched) {
    const { data: legs } = await supabaseAdmin
      .from("bet_selections")
      .select("odds, result")
      .eq("bet_id", id);
    const { data: bet } = await supabaseAdmin
      .from("bets")
      .select("id, user_id, stake, payout, status")
      .eq("id", id)
      .maybeSingle();
    if (!legs || legs.length === 0 || !bet) continue;
    if (legs.some((l) => l.result === "abierta")) continue;
    const totalOdds = legs.reduce(
      (acc, l) => acc * (l.result === "anulada" ? 1 : Number(l.odds)),
      1,
    );
    const lost = legs.some((l) => l.result === "perdida");
    const newPayout = lost ? 0 : Number((Number(bet.stake) * totalOdds).toFixed(2));
    const delta = Number((newPayout - Number(bet.payout ?? 0)).toFixed(2));
    const { data: updated, error: updateError } = await supabaseAdmin
      .from("bets")
      .update({
        total_odds: Number(totalOdds.toFixed(2)),
        potential: Number((Number(bet.stake) * totalOdds).toFixed(2)),
        payout: newPayout,
        status: lost ? "perdida" : "ganada",
        settled_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("status", bet.status)
      .select("id")
      .maybeSingle();
    if (!confirmedBetWrite(updated, updateError, id)) continue;
    if (delta !== 0) {
      const { data: prof } = await supabaseAdmin
        .from("profiles")
        .select("balance")
        .eq("id", bet.user_id)
        .maybeSingle();
      if (prof) {
        await supabaseAdmin
          .from("profiles")
          .update({ balance: Number((Number(prof.balance) + delta).toFixed(2)) })
          .eq("id", bet.user_id);
        await supabaseAdmin.from("wallet_transactions").insert({
          user_id: bet.user_id,
          label: delta > 0 ? "Ajuste apuesta VIP (resultado real)" : "Ajuste apuesta VIP",
          amount: delta,
        });
      }
    }
  }

  return { rewritten, bets: touched.size };
}
