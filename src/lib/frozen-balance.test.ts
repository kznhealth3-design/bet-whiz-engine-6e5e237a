import { test, expect } from "bun:test";
import { frozenWithdrawalBalance } from "./frozen-balance";

test("pending withdrawals contribute their local amount to frozen balance", () => {
  expect(frozenWithdrawalBalance([{ status: "pendiente", amount: "300000" }])).toBe(300000);
});
test("processing withdrawals contribute their local amount to frozen balance", () => {
  expect(frozenWithdrawalBalance([{ status: "procesando", amount: 250 }])).toBe(250);
});
test("closed withdrawals do not contribute to frozen balance", () => {
  expect(frozenWithdrawalBalance(["aprobada", "rechazada", "cancelada"].map(status => ({ status, amount: 100 })))).toBe(0);
});
test("all open withdrawals are summed, not only the most recent 20", () => {
  expect(frozenWithdrawalBalance(Array.from({ length: 25 }, () => ({ status: "pendiente", amount: 100 })))).toBe(2500);
});