import { describe, expect, it } from "vitest";
import { gradeSelection } from "./settle.server";
import type { ScoreEvent } from "./odds.server";

const ev = (h: number, a: number, live = true): ScoreEvent => ({
  id: "soccer:x:1", sportKey: "soccer:x", leagueId: "x", league: "X", home: "A", away: "B",
  homeLogo: null, awayLogo: null, commenceTime: "", completed: !live, live,
  homeScore: h, awayScore: a, clock: null, statusDetail: null,
});
const sel = (market_key: string, pick: string) =>
  ({ market_key, pick, point: null, market: "" }) as unknown as Parameters<typeof gradeSelection>[0];

describe("live settlement", () => {
  it("settles VIP both-teams-score as soon as both teams score live", () => {
    expect(gradeSelection(sel("vip-btts", "Yes"), ev(1, 1), "A", "B")).toBe("ganada");
  });
  it("keeps VIP both-teams-score open while only one team has scored", () => {
    expect(gradeSelection(sel("vip-btts", "Yes"), ev(2, 0), "A", "B")).toBe("abierta");
  });
  it("keeps other live markets open until full time", () => {
    expect(gradeSelection(sel("vip-h2h", "A"), ev(3, 0), "A", "B")).toBe("abierta");
  });
});
