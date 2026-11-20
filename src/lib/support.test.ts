import { test } from "node:test";
import { strict as assert } from "node:assert";
import { SUPPORT_MESSAGES } from "./support";

test("the deposit message names the deposit method the user picked", () => {
  const msg = SUPPORT_MESSAGES.deposit("100 US$", "Sofia Ruiz", "sofia@mail.com", "Cripto (USDT)");
  assert.match(msg, /mediante Cripto \(USDT\)/);
  assert.match(msg, /Sofia Ruiz/);
  assert.match(msg, /sofia@mail\.com/);
});

test("the deposit message names the bank when one is selected", () => {
  const msg = SUPPORT_MESSAGES.deposit(
    "650 Bs",
    "Sofia Ruiz",
    "sofia@mail.com",
    "Transferencia",
    "Banco Mercantil Santa Cruz",
  );
  assert.match(msg, /mediante Transferencia \(Banco Mercantil Santa Cruz\)/);
});

test("the deposit message still works with no method known", () => {
  const msg = SUPPORT_MESSAGES.deposit("50 US$");
  assert.match(msg, /mediante —/);
});
