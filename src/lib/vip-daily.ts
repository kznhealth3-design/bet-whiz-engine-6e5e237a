export const DAILY_VIP_MIN_ODDS = 75;
export const DAILY_VIP_LEG_COUNT = 3;
export const DAILY_VIP_CUTOFF_HOUR_UTC = 20;
export const VIP_CONFIRMATION_MS = 12 * 60 * 60 * 1000;

export type VipDailyEvent = {
  id: string;
  sportKey: string;
  league: string;
  home: string;
  away: string;
  commenceTime: string;
  markets: Partial<Record<"h2h" | "correct_score", Array<{ name: string; price: number }>>>;
};

export type VipDailyLeg = {
  eventId: string;
  sportKey: string;
  league: string;
  match: string;
  home: string;
  away: string;
  commenceTime: string;
  market: string;
  marketKey: "h2h" | "correct_score";
  pick: string;
  odds: number;
  result?: "ganada" | "perdida";
  scoreSummary?: string;
};

export type VipDailyPreview = {
  date: string;
  createdAt: string;
  status: "open" | "settled";
  totalOdds: number;
  legs: VipDailyLeg[];
};

/** Daily previews are a current-day display, never a public results history. */
export function visibleDailyVipPreview(
  preview: VipDailyPreview | null | undefined,
  today: string,
): VipDailyPreview | null {
  return preview?.date === today && preview.status === "open" ? preview : null;
}

type Alternative = {
  market: string;
  marketKey: "h2h" | "correct_score";
  pick: string;
  odds: number;
};

const alternativesFor = (event: VipDailyEvent): Alternative[] => [
  ...(event.markets.h2h ?? [])
    .filter((outcome) => outcome.price >= 1.2)
    .map((outcome) => ({
      market: "Ganador del partido",
      marketKey: "h2h" as const,
      pick: outcome.name,
      odds: outcome.price,
    })),
  ...(event.markets.correct_score ?? [])
    .filter((outcome) => /^\d+-\d+$/.test(outcome.name) && outcome.price >= 1.2)
    .map((outcome) => ({
      market: "Marcador exacto",
      marketKey: "correct_score" as const,
      pick: outcome.name,
      odds: outcome.price,
    })),
];

/**
 * Builds one immutable-priced ticket from three real fixtures. Every possible
 * combination is checked and the smallest real combined price >= 75 is used.
 */
export function buildDailyVipPreview(
  events: VipDailyEvent[],
  date: string,
  now = Date.now(),
): VipDailyPreview | null {
  const eligible = events
    .filter((event) => {
      const kickoff = Date.parse(event.commenceTime);
      return (
        event.commenceTime.slice(0, 10) === date &&
        Number.isFinite(kickoff) &&
        kickoff > now &&
        new Date(kickoff).getUTCHours() >= DAILY_VIP_CUTOFF_HOUR_UTC &&
        alternativesFor(event).length > 0
      );
    })
    .sort((a, b) => Date.parse(a.commenceTime) - Date.parse(b.commenceTime) || a.id.localeCompare(b.id))
    .slice(0, DAILY_VIP_LEG_COUNT);

  if (eligible.length !== DAILY_VIP_LEG_COUNT) return null;
  const choices = eligible.map(alternativesFor);
  let best: { total: number; picks: Alternative[] } | null = null;

  for (const first of choices[0] ?? []) {
    for (const second of choices[1] ?? []) {
      for (const third of choices[2] ?? []) {
        const picks = [first, second, third];
        const rawTotal = first.odds * second.odds * third.odds;
        if (rawTotal < DAILY_VIP_MIN_ODDS) continue;
        const total = Math.round(rawTotal * 100) / 100;
        if (!best || total < best.total) best = { total, picks };
      }
    }
  }
  if (!best) return null;

  return {
    date,
    createdAt: new Date(now).toISOString(),
    status: "open",
    totalOdds: best.total,
    legs: eligible.map((event, index) => {
      const pick = best.picks[index]!;
      return {
        eventId: event.id,
        sportKey: event.sportKey,
        league: event.league,
        match: `${event.home} vs ${event.away}`,
        home: event.home,
        away: event.away,
        commenceTime: event.commenceTime,
        market: pick.market,
        marketKey: pick.marketKey,
        pick: pick.pick,
        odds: pick.odds,
      };
    }),
  };
}

export function gradeDailyVipLeg(
  leg: VipDailyLeg,
  score: { home: number; away: number; completed: boolean },
): Pick<VipDailyLeg, "result" | "scoreSummary"> {
  if (!score.completed) return {};
  const expected =
    leg.marketKey === "correct_score"
      ? leg.pick
      : score.home > score.away
        ? leg.home
        : score.away > score.home
          ? leg.away
          : "Draw";
  const actual = leg.marketKey === "correct_score" ? `${score.home}-${score.away}` : expected;
  return {
    result: leg.pick === actual ? "ganada" : "perdida",
    scoreSummary: `${score.home}:${score.away}`,
  };
}

export type VipPreviewStage =
  | "membership"
  | "membership-confirming"
  | "insurance"
  | "insurance-confirming"
  | "complete";

export function vipPreviewStage(input: {
  membershipActive: boolean;
  membershipActivatedAt: string | null;
  insuranceActive: boolean;
  insuranceActivatedAt: string | null;
  now?: number;
}): VipPreviewStage {
  const now = input.now ?? Date.now();
  if (!input.membershipActive) return "membership";
  const membershipAt = Date.parse(input.membershipActivatedAt ?? "");
  if (Number.isFinite(membershipAt) && now - membershipAt < VIP_CONFIRMATION_MS)
    return "membership-confirming";
  if (!input.insuranceActive) return "insurance";
  const insuranceAt = Date.parse(input.insuranceActivatedAt ?? "");
  if (Number.isFinite(insuranceAt) && now - insuranceAt < VIP_CONFIRMATION_MS)
    return "insurance-confirming";
  return "complete";
}

export function confirmationRemaining(activatedAt: string | null, now = Date.now()) {
  const started = Date.parse(activatedAt ?? "");
  if (!Number.isFinite(started)) return "12:00:00";
  const seconds = Math.max(0, Math.ceil((started + VIP_CONFIRMATION_MS - now) / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  return [hours, minutes, rest].map((value) => String(value).padStart(2, "0")).join(":");
}
