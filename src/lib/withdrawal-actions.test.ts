import { test } from "node:test";
import { strict as assert } from "node:assert";
import { withdrawalActions, assertWithdrawalReviewable, assertWithdrawalDecisionApplied } from "./withdrawal-actions";

test("pending withdrawals expose enabled Approve and Cancel actions", () => {
  assert.deepEqual(withdrawalActions("pendiente"), { visible: true, enabled: true, processing: false });
});
test("processing withdrawals expose disabled actions without bypassing the review stage", () => {
  assert.deepEqual(withdrawalActions("procesando"), { visible: true, enabled: false, processing: true });
  assert.throws(() => assertWithdrawalReviewable("procesando"));
});
test("completed or rejected requests cannot be decided again", () => {
  for (const status of ["pagada", "rechazada", "cancelada"]) {
    assert.equal(withdrawalActions(status).visible, false);
    assert.throws(() => assertWithdrawalReviewable(status));
  }
});
test("unknown external statuses do not silently gain withdrawal permissions", () => {
  assert.equal(withdrawalActions("pending").enabled, false);
  assert.throws(() => assertWithdrawalReviewable("pending"));
});
test("unchanged RPC results cannot trigger successful decision follow-up", () => {
  assert.throws(() => assertWithdrawalDecisionApplied("procesando", false));
  assert.throws(() => assertWithdrawalDecisionApplied("pendiente", true));
  assert.throws(() => assertWithdrawalDecisionApplied(undefined, false));
});
test("decision results must match approval or cancellation", () => {
  assert.doesNotThrow(() => assertWithdrawalDecisionApplied("pagada", true));
  assert.doesNotThrow(() => assertWithdrawalDecisionApplied("cancelada", false));
  assert.doesNotThrow(() => assertWithdrawalDecisionApplied("rechazada", false));
  assert.throws(() => assertWithdrawalDecisionApplied("pagada", false));
});