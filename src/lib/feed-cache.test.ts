import { test } from "node:test";
import { strict as assert } from "node:assert";
import { FeedCache, type FeedEntry } from "./feed-cache";

test("empty league responses are reused across cold instances", async () => {
  const saved = new Map<string, FeedEntry>();
  let calls = 0;
  const make = () => new FeedCache(async (key) => saved.get(key) ?? null, async (key, data) => { saved.set(key, { at: 100, data }); }, () => 100);
  const load = async () => { calls++; return []; };
  await make().get("empty", load, 600_000);
  await make().get("empty", load, 600_000);
  assert.equal(calls, 1);
});

test("concurrent requests share one provider fetch and awaited write", async () => {
  let calls = 0;
  let writes = 0;
  const cache = new FeedCache(async () => null, async () => { writes++; });
  const load = async () => { calls++; return ["today", "tomorrow"]; };
  const rows = await Promise.all(Array.from({ length: 10 }, () => cache.get("sport", load, 60_000)));
  assert.equal(calls, 1);
  assert.equal(writes, 1);
  assert.deepEqual(rows[9], ["today", "tomorrow"]);
});

test("expired local cache uses a newer persisted snapshot without fetching", async () => {
  let calls = 0;
  const cache = new FeedCache(async () => ({ at: 90, data: ["new"] }), async () => {}, () => 100);
  cache.prime("sport", { at: 0, data: ["old"] });
  const result = await cache.get("sport", async () => { calls++; return []; }, 60);
  assert.deepEqual(result, ["new"]);
  assert.equal(calls, 0);
});

test("provider failures are not stored as valid empty feeds", async () => {
  let writes = 0;
  const cache = new FeedCache(async () => null, async () => { writes++; });
  await assert.rejects(cache.get("sport", async () => { throw new Error("offline"); }, 60_000));
  assert.equal(writes, 0);
});

test("strict event checks never return expired state after provider failure", async () => {
  const cache = new FeedCache(async () => null, async () => {}, () => 100);
  cache.prime("event", { at: 0, data: { live: false } });
  await assert.rejects(cache.get("event", async () => { throw new Error("offline"); }, 25, 0));
});