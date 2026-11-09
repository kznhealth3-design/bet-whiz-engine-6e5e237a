import { test } from "node:test";
import { strict as assert } from "node:assert";
import { oddsQueryKey, selectFixtures } from "./fixture-selection";

const now = Date.parse("2026-11-09T19:37:00Z");
const fixture = (id: string, commenceTime: string, live = false, completed = false) => ({ id, commenceTime, live, completed });

test("today's matches are not displaced by later featured matches at the limit", () => {
  const rows = [fixture("featured-tomorrow", "2026-11-10T17:00:00Z"), fixture("today", "2026-11-09T20:00:00Z")];
  assert.deepEqual(selectFixtures(rows, 1, now).map((f) => f.id), ["today"]);
});
test("live matches remain available even beyond the four-hour scheduled-start window", () => {
  assert.deepEqual(selectFixtures([fixture("live", "2026-11-09T14:00:00Z", true)], 1, now).map((f) => f.id), ["live"]);
});
test("completed matches are excluded", () => {
  assert.equal(selectFixtures([fixture("done", "2026-11-09T18:00:00Z", false, true)], 1, now).length, 0);
});
test("full sports lists cannot reuse the shortened home cache", () => {
  assert.notDeepEqual(oddsQueryKey(["soccer:"], 60), oddsQueryKey(["soccer:"], 500));
});