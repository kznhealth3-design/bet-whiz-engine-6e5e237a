import { test } from "node:test";
import { strict as assert } from "node:assert";
import { formatMemberId, memberIdFromUserId } from "./member-id";

const A = "3f2a9c1e-8b7d-4e6f-a1b2-c3d4e5f60718";
const B = "9a8b7c6d-5e4f-4321-8765-0fedcba98765";

test("membership ID is a stable 9-digit number for the same account", () => {
  const id = memberIdFromUserId(A);
  assert.match(id ?? "", /^[1-9]\d{8}$/);
  assert.equal(memberIdFromUserId(A), id);
});

test("membership ID differs between accounts", () => {
  assert.notEqual(memberIdFromUserId(A), memberIdFromUserId(B));
});

test("membership ID is shown in groups of three", () => {
  assert.equal(formatMemberId("888777666"), "888 777 666");
});

test("no membership ID without an account", () => {
  assert.equal(memberIdFromUserId(null), null);
});
