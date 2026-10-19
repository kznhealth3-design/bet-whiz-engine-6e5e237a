type WithdrawalBalance = { status: string; amount: number | string };

export function frozenWithdrawalBalance(rows: readonly WithdrawalBalance[]): number {
  const total = rows.reduce((sum, row) => {
    if (row.status !== "pendiente" && row.status !== "procesando") return sum;
    const amount = Number(row.amount);
    return Number.isFinite(amount) && amount > 0 ? sum + amount : sum;
  }, 0);
  return Math.round(total * 100) / 100;
}