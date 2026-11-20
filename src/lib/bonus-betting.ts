export function canUseBonus(selections: readonly { commenceTime?: string | null; hidden?: boolean }[], now = Date.now()): boolean {
  // Keep the legacy signature for callers; the promotion is retired globally.
  void selections;
  void now;
  return false;
}

export function assertCashFunding(useBonus: boolean): void {
  if (useBonus) throw new Error("Los bonos de depósito han sido desactivados.");
}