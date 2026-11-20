import { test } from "node:test";
import { strict as assert } from "node:assert";
import { canUseBonus, assertCashFunding } from "./bonus-betting";
test("live games cannot use bonus", () => assert.equal(canUseBonus([{ commenceTime: "2026-10-19T17:00:00Z" }], Date.parse("2026-10-19T17:26:00Z")), false));
test("a combination with a live game cannot use bonus", () => assert.equal(canUseBonus([{ commenceTime: "2026-10-19T17:00:00Z" }, { commenceTime: "2026-10-20T17:00:00Z" }], Date.parse("2026-10-19T17:26:00Z")), false));
test("upcoming games cannot use retired bonuses", () => assert.equal(canUseBonus([{ commenceTime: "2026-10-20T17:00:00Z" }], Date.parse("2026-10-19T17:26:00Z")), false));
test("VIP and unknown-start games cannot use bonus", () => { assert.equal(canUseBonus([{ hidden:true, commenceTime:"2026-10-20T17:00:00Z" }]),false); assert.equal(canUseBonus([{}]),false); });
test("explicit bonus funding is rejected for all accounts", () => assert.throws(() => assertCashFunding(true), /desactivados/));
test("cash funding remains available", () => assert.doesNotThrow(() => assertCashFunding(false)));