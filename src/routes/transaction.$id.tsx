import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Headphones } from "lucide-react";
import { getTransaction } from "@/lib/betting.functions";
import { openSmartsuppChat, SUPPORT_MESSAGES } from "@/lib/support";
import { useApp } from "@/lib/store";
import { money } from "@/lib/sports";
import { cn } from "@/lib/utils";
import { BankLogo } from "@/components/bank-logo";
import { ProcessingFeeActions, PROCESSING_FEE_EXPLANATION } from "@/components/vip/processing-fee";

export const Route = createFileRoute("/transaction/$id")({
  ssr: false,
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Detalle del movimiento | APUESTAVIP" },
      {
        name: "description",
        content: "Consulta el comprobante completo de un movimiento de tu cuenta APUESTAVIP.",
      },
      { property: "og:title", content: "Detalle del movimiento | APUESTAVIP" },
      {
        property: "og:description",
        content: "Comprobante del movimiento de tu billetera APUESTAVIP.",
      },
    ],
  }),
  component: TransactionDetail,
});

/** Clasifica el movimiento a partir de su concepto. */
function kindOf(label: string) {
  const l = label.toLowerCase();
  if (l.startsWith("bono")) return "Bono";
  if (l.includes("depós") || l.includes("depos")) return "Depósito";
  if (l.includes("retiro")) return "Retiro";
  if (l.includes("membres")) return "Membresía VIP";
  if (l.includes("seguro")) return "Seguro de apuestas";
  if (l.includes("premio") || l.includes("ganancia") || l.includes("pago")) return "Premio";
  if (l.includes("apuesta")) return "Apuesta";
  return "Movimiento";
}

function TransactionDetail() {
  const { id } = Route.useParams();
  const { user } = useApp();
  const router = useRouter();

  const { data, isLoading } = useQuery({
    queryKey: ["transaction", id],
    enabled: !!user,
    queryFn: () => getTransaction({ data: { id } }),
  });

  const amount = data ? Number(data.amount) : 0;
  const negative = amount < 0;
  const withdrawalStatus = data?.withdrawal_status;
  const rejected = withdrawalStatus === "rechazada" || withdrawalStatus === "cancelada" ||
    (data?.label.toLowerCase().includes("rechazado") ?? false);
  const processing = withdrawalStatus === "procesando";
  const pending = withdrawalStatus === "pendiente" || processing;
  const ref = data ? `MV-${data.id.slice(0, 8).toUpperCase()}` : "";
  // Los retiros guardan el banco en el concepto: "Retiro solicitado (Banco X)".
  const bank = data?.label.match(/^Retiro.*\((.+)\)\s*$/)?.[1] ?? null;

  return (
    <div className="px-3 pb-8 pt-3">
      <div className="flex items-center gap-2">
        <button
          aria-label="Volver"
          onClick={() => router.history.back()}
          className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border text-foreground active:bg-muted"
        >
          <ArrowLeft className="size-4" />
        </button>
        <h1 className="font-display text-lg font-bold">COMPROBANTE</h1>
      </div>

      {!user ? (
        <p className="mt-4 text-sm text-muted-foreground">
          Inicia sesión para ver este movimiento.
        </p>
      ) : isLoading ? (
        <p className="mt-4 text-sm text-muted-foreground">Cargando…</p>
      ) : !data ? (
        <p className="mt-4 text-sm text-muted-foreground">Este movimiento no está disponible.</p>
      ) : (
        <>
          <div className={cn("mt-3 overflow-hidden rounded-xl border bg-card text-center", rejected ? "border-live" : pending ? "border-pending" : "border-success")}>
            <div className={cn("flex items-center justify-center px-4 py-3", rejected ? "bg-live/15 text-live" : pending ? "bg-pending/15 text-pending" : "bg-success/15 text-success")}>
              <span className="font-display text-sm font-bold tracking-wide">
                {rejected ? "RECHAZADO" : processing ? "PROCESANDO" : pending ? "PENDIENTE" : "COMPLETADO"}
              </span>
            </div>
            <div className="p-5">
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                {kindOf(data.label)}
              </p>
              <p
                className={cn(
                  "mt-1 font-display text-3xl font-bold",
                  negative ? "text-live" : "text-success",
                )}
              >
                {negative ? "-" : "+"}
                {money(Math.abs(amount))}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{data.label}</p>
            </div>
          </div>

          <div className="surface-card mt-3 divide-y divide-border rounded-xl">
            {([
              ["Referencia", ref],
              ["Concepto", data.label],
              ["Tipo", kindOf(data.label)],
              ["Movimiento", negative ? "Cargo" : "Abono"],
              ...(bank ? ([["Banco", bank]] as [string, string][]) : []),
               ["Estado", rejected ? "Rechazado" : processing ? "Procesando · tarifa pendiente" : pending ? "Pendiente" : "Completado"],
              [
                "Fecha",
                new Date(data.created_at).toLocaleString("es", {
                  day: "2-digit",
                  month: "long",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                }),
              ],
            ] as [string, string][]).map(([k, v]) => (
              <div key={k} className="flex items-start justify-between gap-3 px-3 py-3">
                <span className="text-[11px] text-muted-foreground">{k}</span>
                <span className="text-right text-xs font-semibold">
                  {k === "Banco" ? (
                    <span className="inline-flex items-center gap-1.5">
                      <BankLogo name={v} className="size-4" />
                      {v}
                    </span>
                  ) : (
                    v
                  )}
                </span>
              </div>
            ))}
          </div>

          {processing && data.withdrawal_id && (
            <div className="mt-3 space-y-3 rounded-xl border border-gold/60 bg-card p-4">
              <p className="font-display text-sm font-bold text-gold">ETAPA FINAL: TARIFA DE PROCESAMIENTO PENDIENTE</p>
              <p className="text-xs leading-relaxed text-muted-foreground">{PROCESSING_FEE_EXPLANATION}</p>
              <ProcessingFeeActions withdrawalId={data.withdrawal_id} amount={Math.abs(amount)} />
            </div>
          )}

          <button
            type="button"
            onClick={() => void openSmartsuppChat(SUPPORT_MESSAGES.transaction(ref))}
            className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-border text-xs font-bold"
          >
            <Headphones className="size-4" /> CONSULTAR CON SOPORTE
          </button>

          <div className="mt-5 text-center">
            <p className="font-display text-[11px] font-bold tracking-wide text-foreground">APUESTAVIP</p>
            <p className="text-[10px] text-muted-foreground">apuestavip.site · Juega con responsabilidad</p>
          </div>
        </>
      )}
    </div>
  );
}
