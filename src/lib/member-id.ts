/**
 * Stable 9-digit membership ID derived from the account UUID, so every member
 * gets the same ID on every device without storing an extra column.
 */
export function memberIdFromUserId(userId: string | null | undefined): string | null {
  if (!userId) return null;
  const hex = userId.replace(/[^0-9a-f]/gi, "");
  if (!hex) return null;
  // FNV-1a over the UUID hex for an even spread.
  let h = 0x811c9dc5;
  for (let i = 0; i < hex.length; i++) {
    h ^= hex.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  const n = 100_000_000 + (h % 900_000_000);
  return String(n);
}

export function formatMemberId(id: string): string {
  return id.replace(/(\d{3})(?=\d)/g, "$1 ");
}
