/**
 * Wallet ordering: requests still waiting on the user or on an admin (a deposit
 * awaiting payment, a withdrawal pending or in the processing-fee stage) and the
 * wallet movements that belong to them must stay above finished history.
 */

const OPEN_WITHDRAWAL_STATUSES = ["pendiente", "procesando"];
/** A wallet movement is written seconds before its request, so match on time. */
const MATCH_WINDOW_MS = 15 * 60_000;
/** Refunds and rejections are closed even when their label names a deposit/withdrawal. */
const CLOSED_WORDS = ["reembolso", "rechazado", "cancelado", "anulada", "aprobado", "acreditado"];

type Movement = { label: string; amount: number | string; created_at: string };
type Request = { status: string; amount: number | string; created_at: string };
type Deposit = Request & { expires_at: string };

export function openWalletRequests<D extends Deposit, W extends Request>(deposits: readonly D[], withdrawals: readonly W[]) {
  return [
    ...deposits.filter(isDepositOpen).map(row => ({ kind: "deposit" as const, row })),
    ...withdrawals.filter(isWithdrawalOpen).map(row => ({ kind: "withdrawal" as const, row })),
  ].sort((a, b) => new Date(b.row.created_at).getTime() - new Date(a.row.created_at).getTime());
}

/** Stable sort: open rows keep their relative order and lead the list. */
export function openFirst<T>(rows: readonly T[], isOpen: (row: T) => boolean): T[] {
  return rows.slice().sort((a, b) => Number(isOpen(b)) - Number(isOpen(a)));
}

export function isDepositOpen(deposit: Deposit): boolean {
  return (
    deposit.status === "procesando" ||
    (deposit.status === "pendiente" && new Date(deposit.expires_at).getTime() > Date.now())
  );
}

export function isWithdrawalOpen(withdrawal: Request): boolean {
  return OPEN_WITHDRAWAL_STATUSES.includes(withdrawal.status);
}

/** True when a wallet movement belongs to a deposit or withdrawal still open. */
export function isMovementOpen(
  movement: Movement,
  withdrawals: readonly Request[],
  deposits: readonly Deposit[],
): boolean {
  const label = movement.label.toLowerCase();
  if (CLOSED_WORDS.some((word) => label.includes(word))) return false;

  const value = Math.abs(Number(movement.amount));
  const time = new Date(movement.created_at).getTime();
  const matches = (row: Request) =>
    Math.abs(Math.abs(Number(row.amount)) - value) < 0.01 &&
    Math.abs(new Date(row.created_at).getTime() - time) <= MATCH_WINDOW_MS;

  if (label.includes("retiro")) {
    return withdrawals.some((w) => isWithdrawalOpen(w) && matches(w));
  }
  if (label.includes("depósito") || label.includes("deposito")) {
    return deposits.some((d) => isDepositOpen(d) && matches(d));
  }
  return false;
}
