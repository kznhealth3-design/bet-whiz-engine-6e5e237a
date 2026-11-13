import { test } from "node:test";
import { strict as assert } from "node:assert";
import { depositMethodsForCountry, selectedDepositMethod } from "./deposit-methods";

test("El Salvador allows only Chivo deposits", () => {
  assert.deepEqual(depositMethodsForCountry("SV"), ["Chivo"]);
  assert.equal(selectedDepositMethod("SV", "Transferencia"), "Chivo");
  assert.equal(selectedDepositMethod("SV", "Cripto (USDT)"), "Chivo");
});

test("other countries retain their existing deposit options", () => {
  assert.deepEqual(depositMethodsForCountry("BO"), ["Transferencia", "Cripto (USDT)"]);
  assert.equal(selectedDepositMethod("BO", "Chivo"), "Transferencia");
  assert.equal(selectedDepositMethod("BO", "Cripto (USDT)"), "Cripto (USDT)");
});