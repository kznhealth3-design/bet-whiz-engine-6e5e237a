import { test } from "node:test";
import { strict as assert } from "node:assert";
import { openWalletRequests, isDepositOpen } from "./wallet-order";

const future = "2099-01-01T00:00:00Z";
test("pending and processing deposits and withdrawals appear together newest first", () => {
  const deposits = [
    { id: "deposit", status: "pendiente", amount: 50, created_at: "2026-11-20T12:00:00Z", expires_at: future },
    { id: "processing-deposit", status: "procesando", amount: 70, created_at: "2026-11-20T10:00:00Z", expires_at: future },
    { id: "closed", status: "aprobada", amount: 60, created_at: "2026-11-20T13:00:00Z", expires_at: future },
  ];
  const withdrawals = [
    { id: "withdrawal", status: "procesando", amount: 100, created_at: "2026-11-20T11:00:00Z" },
    { id: "pending-withdrawal", status: "pendiente", amount: 150, created_at: "2026-11-20T09:00:00Z" },
  ];
  assert.deepEqual(openWalletRequests(deposits, withdrawals).map(r => r.row.id), ["deposit", "withdrawal", "processing-deposit", "pending-withdrawal"]);
});
test("expired pending deposits are excluded but processing deposits remain open", () => {
  const row = { status: "pendiente", amount: 10, created_at: "2020-01-01", expires_at: "2020-01-02" };
  assert.equal(isDepositOpen(row), false);
  assert.equal(isDepositOpen({ ...row, status: "procesando" }), true);
});
test("open request list is not limited to the latest twenty history entries", () => {
  const withdrawals = Array.from({ length: 25 }, (_, id) => ({ id, status: "procesando", amount: 10, created_at: "2026-11-20T10:00:00Z" }));
  assert.equal(openWalletRequests([], withdrawals).length, 25);
});