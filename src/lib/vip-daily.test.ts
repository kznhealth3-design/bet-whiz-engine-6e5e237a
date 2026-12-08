import assert from "node:assert/strict";
import test from "node:test";
import {
  buildDailyVipPreview,
  confirmationRemaining,
  DAILY_VIP_MIN_ODDS,
  gradeDailyVipLeg,
  VIP_CONFIRMATION_MS,
  vipPreviewStage,
  visibleDailyVipPreview,
  type VipDailyEvent,
} from "./vip-daily";

const NOW = Date.parse("2026-12-07T12:00:00.000Z");
const DATE = "2026-12-07";

function event(id: string, time: string, prices = [4, 4.2, 4.5]): VipDailyEvent {
  return {
    id,
    sportKey: "soccer:eng.1",
    league: "Premier League",
    home: `Home ${id}`,
    away: `Away ${id}`,
    commenceTime: time,
    markets: {
      h2h: [
        { name: `Home ${id}`, price: prices[0]! },
        { name: "Draw", price: prices[1]! },
        { name: `Away ${id}`, price: prices[2]! },
      ],
    },
  };
}

test("daily preview includes 8pm and half-hour kickoffs but excludes anything before 8pm UTC", () => {
  const preview = buildDailyVipPreview(
    [
      event("early", `${DATE}T19:59:59.000Z`),
      event("one", `${DATE}T20:00:00.000Z`),
      event("two", `${DATE}T20:30:00.000Z`),
      event("three", `${DATE}T21:00:00.000Z`),
    ],
    DATE,
    NOW,
  );
  assert.ok(preview);
  assert.equal(preview.legs.length, 3);
  assert.deepEqual(preview.legs.map((leg) => leg.eventId), ["one", "two", "three"]);
});

test("daily preview also accepts 9pm, 10pm and 11pm kickoffs", () => {
  const preview = buildDailyVipPreview(
    [
      event("nine", `${DATE}T21:00:00.000Z`),
      event("ten", `${DATE}T22:00:00.000Z`),
      event("eleven", `${DATE}T23:00:00.000Z`),
    ],
    DATE,
    NOW,
  );
  assert.ok(preview);
  assert.deepEqual(preview.legs.map((leg) => leg.eventId), ["nine", "ten", "eleven"]);
});

test("daily display hides all settled previews regardless of outcome and excludes older days", () => {
  const preview = buildDailyVipPreview(
    [
      event("one", `${DATE}T20:00:00.000Z`),
      event("two", `${DATE}T20:30:00.000Z`),
      event("three", `${DATE}T21:00:00.000Z`),
    ],
    DATE,
    NOW,
  );
  assert.ok(preview);
  assert.equal(visibleDailyVipPreview(preview, DATE), preview);
  assert.equal(visibleDailyVipPreview(preview, "2026-12-08"), null);
  for (const result of ["ganada", "perdida"] as const) {
    assert.equal(visibleDailyVipPreview({
      ...preview,
      status: "settled",
      legs: preview.legs.map((leg) => ({ ...leg, result })),
    }, DATE), null);
  }
  assert.equal(visibleDailyVipPreview(null, DATE), null);
});

test("daily preview shows real combined odds of at least 75.00", () => {
  const preview = buildDailyVipPreview(
    [
      event("one", `${DATE}T22:00:00.000Z`),
      event("two", `${DATE}T22:30:00.000Z`),
      event("three", `${DATE}T23:00:00.000Z`),
    ],
    DATE,
    NOW,
  );
  assert.ok(preview);
  assert.ok(preview.totalOdds >= DAILY_VIP_MIN_ODDS);
  const product = preview.legs.reduce((total, leg) => total * leg.odds, 1);
  assert.equal(preview.totalOdds, Math.round(product * 100) / 100);
});

test("daily preview never invents a 75.00 ticket when real odds are insufficient", () => {
  const preview = buildDailyVipPreview(
    [
      event("one", `${DATE}T22:00:00.000Z`, [1.5, 2, 2.5]),
      event("two", `${DATE}T22:30:00.000Z`, [1.5, 2, 2.5]),
      event("three", `${DATE}T23:00:00.000Z`, [1.5, 2, 2.5]),
    ],
    DATE,
    NOW,
  );
  assert.equal(preview, null);
});

test("revealing a result does not change the published pick or odds", () => {
  const leg = {
    eventId: "one",
    sportKey: "soccer:eng.1",
    league: "Premier League",
    match: "Home one vs Away one",
    home: "Home one",
    away: "Away one",
    commenceTime: `${DATE}T22:00:00.000Z`,
    market: "Ganador del partido",
    marketKey: "h2h" as const,
    pick: "Home one",
    odds: 4.2,
  };
  const graded = gradeDailyVipLeg(leg, { home: 2, away: 1, completed: true });
  assert.equal(graded.result, "ganada");
  assert.equal(graded.scoreSummary, "2:1");
  assert.equal(leg.pick, "Home one");
  assert.equal(leg.odds, 4.2);
});

test("membership confirmation ends exactly twelve hours after activation", () => {
  const activatedAt = "2026-12-07T08:00:00.000Z";
  const start = Date.parse(activatedAt);
  assert.equal(
    vipPreviewStage({
      membershipActive: true,
      membershipActivatedAt: activatedAt,
      insuranceActive: false,
      insuranceActivatedAt: null,
      now: start + VIP_CONFIRMATION_MS - 1,
    }),
    "membership-confirming",
  );
  assert.equal(
    vipPreviewStage({
      membershipActive: true,
      membershipActivatedAt: activatedAt,
      insuranceActive: false,
      insuranceActivatedAt: null,
      now: start + VIP_CONFIRMATION_MS,
    }),
    "insurance",
  );
});

test("insurance confirmation then completes without delaying existing access", () => {
  const activatedAt = "2026-12-07T08:00:00.000Z";
  const start = Date.parse(activatedAt);
  assert.equal(
    vipPreviewStage({
      membershipActive: true,
      membershipActivatedAt: "2026-12-01T08:00:00.000Z",
      insuranceActive: true,
      insuranceActivatedAt: activatedAt,
      now: start + VIP_CONFIRMATION_MS - 1,
    }),
    "insurance-confirming",
  );
  assert.equal(
    vipPreviewStage({
      membershipActive: true,
      membershipActivatedAt: "2026-12-01T08:00:00.000Z",
      insuranceActive: true,
      insuranceActivatedAt: activatedAt,
      now: start + VIP_CONFIRMATION_MS,
    }),
    "complete",
  );
});

test("confirmation countdown never becomes negative", () => {
  const activatedAt = "2026-12-07T08:00:00.000Z";
  assert.equal(
    confirmationRemaining(activatedAt, Date.parse(activatedAt) + VIP_CONFIRMATION_MS + 1000),
    "00:00:00",
  );
});
