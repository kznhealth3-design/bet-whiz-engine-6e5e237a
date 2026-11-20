import { createServerFn } from "@tanstack/react-start";

// Public visitors can trigger this fixed, idempotent job; no private data or
// caller-selected IDs are accepted or returned. Start's CSRF middleware applies.
export const visitorPulse = createServerFn({ method: "POST" }).handler(async () => {
  const { runVisitorSettlement } = await import("./visitor-pulse.server");
  await runVisitorSettlement();
  return { ok: true };
});