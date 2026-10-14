import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Headphones, Hourglass, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { confirmProcessingFee, getFeeStatus } from "@/lib/betting.functions";
import { openSmartsuppChat, SUPPORT_MESSAGES } from "@/lib/support";
import { useApp } from "@/lib/store";
import { money } from "@/lib/sports";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export const PROCESSING_FEE_EXPLANATION =
  "Tu retiro fue verificado. Antes de enviar los fondos a tu cuenta bancaria, debes liquidar la tarifa de procesamiento pendiente. Esta tarifa cubre los costos de la transferencia interbancaria e internacional, la conversión de divisas, la verificación final de cumplimiento (antilavado e identidad) y la liquidación segura de los fondos con el banco receptor. Es un pago único por cuenta. Una vez confirmado, tu retiro pasa a revisión final y se envía a tu banco.";

/** Acciones de la etapa final de un retiro. */
export function ProcessingFeeActions({
  withdrawalId,
  amount,
  onDone,
}: {
  withdrawalId: string;
  amount?: number | undefined;
  onDone?: () => void;
}) {
  const { user, fullName, refresh } = useApp();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const { data } = useQuery({
    queryKey: ["fee-status", user?.id],
    enabled: !!user,
    queryFn: () => getFeeStatus(),
  });
  const cleared = data?.cleared ?? false;

  async function confirm() {
    setBusy(true);
    try {
      await confirmProcessingFee({ data: { id: withdrawalId } });
      toast.success("Tarifa confirmada. Tu retiro quedó pendiente de aprobación final.");
      await qc.invalidateQueries();
      refresh();
      onDone?.();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo confirmar");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      {!cleared && (
        <button
          type="button"
          onClick={(e) => {
            // Cerrar la ventana y quitar el foco para que el chat reciba los clics/Enter.
            e.currentTarget.blur();
            onDone?.();
            setTimeout(() => void openSmartsuppChat(
              SUPPORT_MESSAGES.processingFee(
                amount ? money(amount) : undefined,
                fullName,
                user?.email ?? "",
              ),
            ), 150);
          }}
          className="gold-gradient flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-3 py-2 font-display text-xs font-bold tracking-wide text-primary-foreground"
        >
          <Headphones className="size-4 shrink-0" /> CONTACTAR SOPORTE PARA LIQUIDAR LA TARIFA DE
          PROCESAMIENTO PENDIENTE
        </button>
      )}
      <button
        type="button"
        disabled={busy}
        onClick={confirm}
        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-gold/60 px-3 py-2 font-display text-xs font-bold tracking-wide text-gold disabled:opacity-60"
      >
        {busy && <Loader2 className="size-4 animate-spin" />}
        YA PAGUÉ Y LIQUIDÉ LA TARIFA DE PROCESAMIENTO
      </button>
    </div>
  );
}

/** Ventana de etapa final. */
export function ProcessingFeeDialog({
  open,
  onClose,
  withdrawalId,
  amount,
}: {
  open: boolean;
  onClose: () => void;
  withdrawalId: string | null;
  amount?: number | undefined;
}) {
  return (
    <Dialog open={open && !!withdrawalId} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[88vh] max-w-[92vw] overflow-y-auto rounded-2xl border-gold/60">
        <DialogHeader className="items-center text-center">
          <span className="gold-gradient mb-2 flex size-14 items-center justify-center rounded-full text-primary-foreground">
            <Hourglass className="size-7" />
          </span>
          <DialogTitle className="font-display tracking-wide">
            ETAPA FINAL: TARIFA DE PROCESAMIENTO PENDIENTE
          </DialogTitle>
          <DialogDescription className="text-left text-sm leading-relaxed">
            {PROCESSING_FEE_EXPLANATION}
          </DialogDescription>
        </DialogHeader>
        {amount ? (
          <p className="text-center text-xs text-muted-foreground">
            Retiro en procesamiento: <b className="text-foreground">{money(amount)}</b>
          </p>
        ) : null}
        {withdrawalId && (
          <ProcessingFeeActions withdrawalId={withdrawalId} amount={amount} onDone={onClose} />
        )}
      </DialogContent>
    </Dialog>
  );
}

const SHOWN_KEY = "apv-fee-reminder-at";

/** Recordatorio al iniciar sesión o recargar, como máximo cada 2 horas. */
export function ProcessingFeeReminder() {
  const { user } = useApp();
  const [open, setOpen] = useState(false);
  const { data } = useQuery({
    queryKey: ["fee-status", user?.id],
    enabled: !!user,
    queryFn: () => getFeeStatus(),
  });
  const first = data?.processing[0];

  useEffect(() => {
    if (!first || data?.cleared) return;
    const last = Number(localStorage.getItem(SHOWN_KEY) ?? 0);
    if (Date.now() - last < 2 * 3600_000) return;
    localStorage.setItem(SHOWN_KEY, String(Date.now()));
    setOpen(true);
  }, [first, data?.cleared]);

  return (
    <ProcessingFeeDialog
      open={open}
      onClose={() => setOpen(false)}
      withdrawalId={first?.id ?? null}
      amount={first ? Number(first.amount) : undefined}
    />
  );
}
