import { test } from "node:test";
import { strict as assert } from "node:assert";
import { canUseBonus } from "./bonus-betting";
test("live games cannot use bonus", () => assert.equal(canUseBonus([{ commenceTime: "2026-10-19T17:00:00Z" }], Date.parse("2026-10-19T17:26:00Z")), false));
test("a combination with a live game cannot use bonus", () => assert.equal(canUseBonus([{ commenceTime: "2026-10-19T17:00:00Z" }, { commenceTime: "2026-10-20T17:00:00Z" }], Date.parse("2026-10-19T17:26:00Z")), false));
test("upcoming games can use bonus", () => assert.equal(canUseBonus([{ commenceTime: "2026-10-20T17:00:00Z" }], Date.parse("2026-10-19T17:26:00Z")), true));
test("VIP and unknown-start games cannot use bonus", () => { assert.equal(canUseBonus([{ hidden:true, commenceTime:"2026-10-20T17:00:00Z" }]),false); assert.equal(canUseBonus([{}]),false); });