/** Keep the review gate explicit: processing requests are not ready for a decision. */
export function withdrawalActions(status: string) {
  const pending = status === "pendiente";
  const processing = status === "procesando";
  return {
    visible: pending || processing,
    enabled: pending,
    processing,
  };
}

export function assertWithdrawalReviewable(status: string) {
  if (!withdrawalActions(status).enabled) {
    throw new Error(
      status === "procesando"
        ? "El retiro sigue en procesamiento y todavía no está listo para revisión."
        : "El retiro no está pendiente de revisión. Actualiza la lista.",
    );
  }
}

/** Older RPCs return unchanged rows instead of throwing for closed requests. */
export function assertWithdrawalDecisionApplied(status: string | undefined, approve: boolean) {
  const expected = approve ? ["pagada"] : ["cancelada", "rechazada"];
  if (!status || !expected.includes(status)) {
    throw new Error("La decisión no fue aplicada. Actualiza la lista antes de volver a intentarlo.");
  }
}