import { fetchScoresRaw, type ScoreEvent } from "./odds.server";

type SelRow = {
  id: string;
  bet_id: string;
  event_id: string;
  sport_key: string;
  market_key: string;
  pick: string;
  point: number | null;
  match_name: string;
};

type Grade = "abierta" | "ganada" | "perdida" | "anulada";

export function gradeSelection(sel: SelRow, ev: ScoreEvent, home: string, away: string): Grade {
  if (!ev.completed || ev.homeScore === null || ev.awayScore === null) return "abierta";
  const h = ev.homeScore;
  const a = ev.awayScore;
  const total = h + a;
  const pick = sel.pick.trim().toLowerCase();

  // Las selecciones VIP guardan el mercado como "vip-<market_key>"; se liquidan igual.
  switch (sel.market_key.replace(/^vip-/, "")) {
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

/** Grades every open selection of the given user's open bets, then settles those bets. */
export async function settleOpenBets(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const { data: bets } = await supabaseAdmin
    .from("bets")
    .select("id")
    .eq("user_id", userId)
    .eq("status", "abierta");
  if (!bets || bets.length === 0) return { graded: 0, settled: 0 };

  const betIds = bets.map((b) => b.id);
  const { data: sels } = await supabaseAdmin
    .from("bet_selections")
    .select("id, bet_id, event_id, sport_key, market_key, pick, point, match_name, league")
    .in("bet_id", betIds)
    .eq("result", "abierta");
  if (!sels || sels.length === 0) return { graded: 0, settled: 0 };

  const sportKeys = [...new Set(sels.map((s) => s.sport_key))];
  const scoreLists = await Promise.all(sportKeys.map((k) => fetchScoresRaw(k)));
  const scores = new Map<string, ScoreEvent>();
  for (const list of scoreLists) for (const ev of list) scores.set(ev.id, ev);

  let graded = 0;
  for (const s of sels) {
    const ev = scores.get(s.event_id);
    if (!ev) continue;
    const [home, away] = [ev.home, ev.away];
    const result = gradeSelection(s as unknown as SelRow, ev, home, away);
    if (result === "abierta") continue;
    await supabaseAdmin
      .from("bet_selections")
      .update({
        result,
        score_summary: `${ev.home} ${ev.homeScore ?? 0} - ${ev.awayScore ?? 0} ${ev.away}`,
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
