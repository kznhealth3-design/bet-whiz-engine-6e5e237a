import { test } from "node:test";
import { strict as assert } from "node:assert";
import { frozenWithdrawalBalance } from "./frozen-balance";

test("pending withdrawals contribute their local amount to frozen balance", () => {
  assert.equal(frozenWithdrawalBalance([{ status: "pendiente", amount: "300000" }]), 300000);
});
test("processing withdrawals contribute their local amount to frozen balance", () => {
  assert.equal(frozenWithdrawalBalance([{ status: "procesando", amount: 250 }]), 250);
});
test("closed withdrawals do not contribute to frozen balance", () => {
  assert.equal(frozenWithdrawalBalance(["aprobada", "rechazada", "cancelada"].map(status => ({ status, amount: 100 }))), 0);
});
test("all open withdrawals are summed, not only the most recent 20", () => {
  assert.equal(frozenWithdrawalBalance(Array.from({ length: 25 }, () => ({ status: "pendiente", amount: 100 }))), 2500);
});