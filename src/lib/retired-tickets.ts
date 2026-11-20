export function excludeRetiredTickets<T extends { bet_id: string }>(
  selections: readonly T[],
  auditRows: readonly unknown[],
): T[] {
  const retired = new Set<string>();
  for (const row of auditRows) {
    if (row && typeof row === "object" && "entity_id" in row && typeof row.entity_id === "string") {
      retired.add(row.entity_id);
    }
  }
  return selections.filter(selection => !retired.has(selection.bet_id));
}

export function isMissingRetirementSchema(error: { code?: string }): boolean {
  return error.code === "PGRST205" || error.code === "42P01";
}

export function confirmedBetWrite(
  updated: { id: string } | null,
  error: { message: string } | null,
  expectedId: string,
): boolean {
  if (error) throw new Error(`No se pudo actualizar la apuesta: ${error.message}`);
  return updated?.id === expectedId;
}