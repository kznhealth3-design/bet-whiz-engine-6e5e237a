import { test } from "node:test";
import { strict as assert } from "node:assert";
import { confirmedBetWrite, excludeRetiredTickets, isMissingRetirementSchema } from "./retired-tickets";

test("retired root and descendant tickets cannot be reprocessed by VIP correction", () => {
  const result = excludeRetiredTickets(
    [{ bet_id: "root" }, { bet_id: "descendant" }, { bet_id: "legitimate" }],
    [{ entity_id: "root" }, { entity_id: "descendant" }],
  );
  assert.deepEqual(result, [{ bet_id: "legitimate" }]);
});
test("backends without retirement schema retain ordinary settlement", () => {
  assert.equal(isMissingRetirementSchema({ code: "PGRST205" }), true);
  assert.deepEqual(excludeRetiredTickets([{ bet_id: "cash" }], []), [{ bet_id: "cash" }]);
});
test("permissions and network failures must not bypass the retirement check", () => {
  assert.equal(isMissingRetirementSchema({ code: "42501" }), false);
  assert.equal(isMissingRetirementSchema({ code: "NETWORK" }), false);
});
test("a refused or unchanged bet write cannot authorize a follow-up cash credit", () => {
  assert.throws(() => confirmedBetWrite(null, { message: "financially retired" }, "ticket-1"), /financially retired/);
  assert.equal(confirmedBetWrite(null, null, "ticket-1"), false);
  assert.equal(confirmedBetWrite({ id: "ticket-2" }, null, "ticket-1"), false);
  assert.equal(confirmedBetWrite({ id: "ticket-1" }, null, "ticket-1"), true);
});