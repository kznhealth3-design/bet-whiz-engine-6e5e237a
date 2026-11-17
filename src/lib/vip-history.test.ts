import { test } from "node:test";
import { strict as assert } from "node:assert";
import { recentVipHistory } from "./vip-history";

const now = Date.parse("2026-11-17T17:13:00Z");

test("Club VIP history includes the 30-day boundary but excludes older tickets", () => {
  const boundary = [{ created_at: "2026-10-18T17:13:00Z" }];
  const recent = [{ created_at: "2026-11-16T17:13:00Z" }];
  const old = [{ created_at: "2026-10-18T17:12:59Z" }];
  assert.deepEqual(recentVipHistory([old, boundary, recent], now), [boundary, recent]);
});

test("history preserves entire tickets and excludes missing, invalid, and future dates", () => {
  const combo = [{ created_at: "2026-11-10T00:00:00Z" }, { created_at: "2026-11-10T00:00:00Z" }];
  assert.deepEqual(recentVipHistory<{ created_at?: string }>([combo, [], [{}], [{ created_at: "invalid" }], [{ created_at: "2026-11-18T00:00:00Z" }]], now), [combo]);
});

test("history uses match time when publication time is unavailable", () => {
  const recent = [{ commence_time: "2026-11-16T00:00:00Z" }];
  assert.deepEqual(recentVipHistory([recent, [{ commence_time: "2026-10-01T00:00:00Z" }]], now), [recent]);
});