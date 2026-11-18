import { describe, expect, it } from "vitest";
import { formatMemberId, memberIdFromUserId } from "./member-id";

describe("membership ID", () => {
  it("is a stable 9-digit number for the same account", () => {
    const id = memberIdFromUserId("3f2a9c1e-8b7d-4e6f-a1b2-c3d4e5f60718");
    expect(id).toMatch(/^[1-9]\d{8}$/);
    expect(memberIdFromUserId("3f2a9c1e-8b7d-4e6f-a1b2-c3d4e5f60718")).toBe(id);
  });
  it("differs between accounts", () => {
    expect(memberIdFromUserId("3f2a9c1e-8b7d-4e6f-a1b2-c3d4e5f60718")).not.toBe(
      memberIdFromUserId("9a8b7c6d-5e4f-4321-8765-0fedcba98765"),
    );
  });
  it("formats in groups of three like 888 777 666", () => {
    expect(formatMemberId("888777666")).toBe("888 777 666");
  });
  it("has no ID without an account", () => {
    expect(memberIdFromUserId(null)).toBeNull();
  });
});
