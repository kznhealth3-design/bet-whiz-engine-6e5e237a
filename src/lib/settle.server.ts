import { fetchEventResults, type ScoreEvent } from "./odds.server";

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
};

type Grade = "abierta" | "ganada" | "perdida" | "anulada";

export function gradeSelection(sel: SelRow, ev: ScoreEvent, home: string, away: string): Grade {
  if (!ev.completed || ev.homeScore === null || ev.awayScore === null) return "abierta";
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

  let betQuery = supabaseAdmin
    .from("bets")
    .select("id")
    .eq("status", "abierta");
  if (userId) betQuery = betQuery.eq("user_id", userId);
  const { data: bets } = await betQuery;
  if (!bets || bets.length === 0) return { graded: 0, settled: 0 };

  const betIds = bets.map((b) => b.id);
  const { data: sels } = await supabaseAdmin
    .from("bet_selections")
    .select("id, bet_id, event_id, sport_key, market, market_key, pick, point, match_name, league, commence_time")
    .in("bet_id", betIds)
    .eq("result", "abierta");
  if (!sels || sels.length === 0) return { graded: 0, settled: 0 };

  const scores = new Map<string, ScoreEvent>();
  for (const ev of await fetchEventResults(sels.map((s) => s.event_id))) scores.set(ev.id, ev);

  let graded = 0;
  for (const s of sels) {
    const ev = scores.get(s.event_id);
    if (!ev) {
      // Legacy admin tickets sometimes contain generated IDs rather than a
      // provider event ID. They can never receive a real score, so cancel and
      // refund them after the event date instead of leaving funds locked.
      const legacy = !/^[a-z-]+:[a-z0-9._-]+:\d+$/i.test(s.event_id);
      const old = "commence_time" in s && typeof s.commence_time === "string"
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
    await supabaseAdmin
      .from("bet_selections")
      .update({
        result,
        score_summary: `${ev.homeScore ?? 0}:${ev.awayScore ?? 0}`,
      })
      .eq("id", s.id);
    graded += 1;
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
