import { test } from "node:test";
import { strict as assert } from "node:assert";
import { startVisitorWork } from "./visitor-work";
import { FeedCache } from "./feed-cache";

test("match feeds never refresh merely because their cache expires", async () => {
  let calls = 0;
  let now = 0;
  const cache = new FeedCache(async () => null, async () => {}, () => now);
  const load = async () => { calls++; return ["fixture"]; };
  now = 600_000;
  assert.equal(calls, 0);
  await cache.get("matches", load, 60_000);
  assert.equal(calls, 1);
  now += 120_000;
  assert.equal(calls, 1);
  await cache.get("matches", load, 60_000);
  assert.equal(calls, 2);
});

test("no match settlement runs without a visible visitor", async () => {
  let calls = 0;
  let visible = false;
  let cancelled = false;
  const work = startVisitorWork(async () => { calls++; }, () => visible, () => () => { cancelled = true; });
  await work.tick();
  assert.equal(calls, 0);
  visible = true;
  await work.tick();
  assert.equal(calls, 1);
  work.stop();
  await work.tick();
  assert.equal(calls, 1);
  assert.equal(cancelled, true);
});

test("overlapping visitor ticks share the active settlement", async () => {
  let calls = 0;
  let finish: (() => void) | undefined;
  const work = startVisitorWork(() => { calls++; return new Promise<void>((resolve) => { finish = resolve; }); }, () => true, () => () => {});
  await work.tick();
  assert.equal(calls, 1);
  finish?.();
  work.stop();
});