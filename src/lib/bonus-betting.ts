export function canUseBonus(selections: readonly { commenceTime?: string | null; hidden?: boolean }[], now = Date.now()): boolean {
  return selections.length > 0 && selections.every(s => {
    const start = s.commenceTime ? Date.parse(s.commenceTime) : NaN;
    return !s.hidden && Number.isFinite(start) && start > now;
  });
}