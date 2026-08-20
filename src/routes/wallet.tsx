import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowDownLeft, ArrowUpRight, Clock, CreditCard, Headphones } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import {
  getMyDeposits,
  getTransactions,
  requestDeposit,
  walletMove,
} from "@/lib/betting.functions";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { money } from "@/lib/sports";
import { MIN_DEPOSIT_USD, useFx } from "@/lib/fx";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/wallet")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Billetera | Depósitos y retiros VIPBET" },
      {
        name: "description",
        content:
          "Gestiona tu saldo, deposita en segundos y solicita retiros prioritarios con tu membresía VIPBET.",
      },
      { property: "og:title", content: "Billetera | VIPBET" },
      { property: "og:description", content: "Depósitos instantáneos y retiros prioritarios." },
    ],
  }),
  component: WalletPage,
});

const METHODS = ["Pago Móvil", "Transferencia", "Tarjeta", "Cripto (USDT)"];

function WalletPage() {
  const { balance, bonus, user, refresh } = useApp();
  const [mode, setMode] = useState<"deposit" | "withdraw">("deposit");
  const [amount, setAmount] = useState(100);
  const [method, setMethod] = useState(METHODS[0]!);
  const [busy, setBusy] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const { currency, rate, toLocal } = useFx();
  const minDeposit = toLocal(MIN_DEPOSIT_USD);

  const { data: deposits = [], refetch: refetchDeposits } = useQuery({
    queryKey: ["deposits", user?.id],
    enabled: !!user,
    queryFn: () => getMyDeposits(),
    refetchInterval: 60_000,
  });

  const { data: txs = [], refetch } = useQuery({
    queryKey: ["transactions", user?.id],
    enabled: !!user,
    queryFn: () => getTransactions(),
  });

  if (!user)
    return (
      <div className="px-4 py-20 text-center">
        <p className="text-sm text-muted-foreground">Inicia sesión para gestionar tu saldo.</p>
        <Link
          to="/auth"
          search={{ redirect: "/wallet" }}
          className="gold-gradient mt-4 inline-block rounded-lg px-5 py-2.5 text-sm font-bold text-primary-foreground"
        >
          Entrar / Registrarme
        </Link>
      </div>
    );

  async function submit() {
    if (amount <= 0) {
      toast.error("Ingresa un monto válido");
      return;
    }
    if (mode === "deposit" && amount < minDeposit) {
      toast.error(`El depósito mínimo es ${money(minDeposit)} (${MIN_DEPOSIT_USD} USD)`);
      return;
    }
    setBusy(true);
    try {
      if (mode === "deposit") {
        await requestDeposit({ data: { amount, method } });
        await refetchDeposits();
        setSupportOpen(true);
      } else {
        await walletMove({ data: { amount, kind: "retiro" } });
        refresh();
        await refetch();
        toast.success(`Retiro de ${money(amount)} solicitado vía ${method}`);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Operación no permitida");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="px-3 pb-4 pt-3">
      <div className="surface-card rounded-xl p-4">
        <p className="text-xs text-muted-foreground">Saldo disponible</p>
        <p className="mt-1 font-display text-3xl font-bold text-gold">{money(balance)}</p>
        <p className="mt-1 text-xs text-muted-foreground">Bono: {money(bonus)}</p>
      </div>

      <div className="mt-3 flex gap-2">
        <button
          onClick={() => setMode("deposit")}
          className={cn(
            "flex flex-1 items-center justify-center gap-2 rounded-lg border border-border py-2.5 text-xs font-bold",
            mode === "deposit" ? "gold-gradient text-primary-foreground" : "text-muted-foreground",
          )}
        >
          <ArrowDownLeft className="size-4" /> DEPOSITAR
        </button>
        <button
          onClick={() => setMode("withdraw")}
          className={cn(
            "flex flex-1 items-center justify-center gap-2 rounded-lg border border-border py-2.5 text-xs font-bold",
            mode === "withdraw" ? "gold-gradient text-primary-foreground" : "text-muted-foreground",
          )}
        >
          <ArrowUpRight className="size-4" /> RETIRAR
        </button>
      </div>

      <div className="surface-card mt-3 space-y-3 rounded-xl p-3">
        <div className="grid grid-cols-2 gap-2">
          {METHODS.map((m) => (
            <button
              key={m}
              onClick={() => setMethod(m)}
              className={cn(
                "flex items-center gap-2 rounded-lg border border-border bg-elevated px-3 py-2.5 text-xs",
                method === m && "border-gold text-gold",
              )}
            >
              <CreditCard className="size-4" /> {m}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-border bg-elevated px-3 py-2.5">
          <span className="text-xs text-muted-foreground">{currency}</span>
          <input
            type="number"
            value={amount}
            min={mode === "deposit" ? minDeposit : 1}
            onChange={(e) => setAmount(Number(e.target.value))}
            className="w-full bg-transparent text-right text-lg font-bold outline-none"
          />
        </div>
        {mode === "deposit" && (
          <p className="text-[11px] text-muted-foreground">
            Depósito mínimo: {money(minDeposit)} (≈ {MIN_DEPOSIT_USD} USD
            {currency !== "USD" ? `, tasa 1 USD = ${rate.toLocaleString("es-ES")} ${currency}` : ""}
            ).
          </p>
        )}

        <button
          disabled={busy}
          onClick={submit}
          className="gold-gradient w-full rounded-lg py-3 font-display text-sm font-bold text-primary-foreground disabled:opacity-60"
        >
          {mode === "deposit" ? "CONFIRMAR DEPÓSITO" : "SOLICITAR RETIRO"}
        </button>
      </div>

      {mode === "deposit" && deposits.length > 0 && (
        <>
          <h2 className="mt-5 font-display text-sm font-bold">MIS DEPÓSITOS</h2>
          <div className="surface-card mt-2 divide-y divide-border rounded-xl">
            {deposits.map((d) => {
              const expired =
                d.status === "pendiente" && new Date(d.expires_at).getTime() < Date.now();
              const status = expired ? "cancelada" : d.status;
              return (
                <div key={d.id} className="flex items-center justify-between px-3 py-3">
                  <div>
                    <p className="text-sm font-semibold">{money(Number(d.amount))}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {d.method} ·{" "}
                      {new Date(d.created_at).toLocaleString("es", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                    {status === "pendiente" && (
                      <p className="mt-0.5 flex items-center gap-1 text-[11px] text-gold">
                        <Clock className="size-3" /> Se cancela automáticamente a las{" "}
                        {new Date(d.expires_at).toLocaleTimeString("es", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    )}
                  </div>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-bold",
                      status === "pendiente" && "bg-gold/20 text-gold",
                      status === "aprobada" && "bg-success text-success-foreground",
                      status === "cancelada" && "bg-live/20 text-live",
                    )}
                  >
                    {status === "pendiente"
                      ? "PENDIENTE"
                      : status === "aprobada"
                        ? "APROBADO"
                        : "CANCELADO"}
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}

      <h2 className="mt-5 font-display text-sm font-bold">MOVIMIENTOS</h2>
      <div className="surface-card mt-2 divide-y divide-border rounded-xl">
        {txs.length === 0 && (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">Sin movimientos.</p>
        )}
        {txs.map((t) => (
          <div key={t.id} className="flex items-center justify-between px-3 py-3">
            <div>
              <p className="text-sm">{t.label}</p>
              <p className="text-[11px] text-muted-foreground">
                {new Date(t.created_at).toLocaleString("es", {
                  day: "2-digit",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
            </div>
            <span
              className={cn(
                "text-sm font-bold",
                Number(t.amount) < 0 ? "text-live" : "text-success",
              )}
            >
              {Number(t.amount) < 0 ? "-" : "+"}
              {money(Math.abs(Number(t.amount)))}
            </span>
          </div>
        ))}
      </div>

      <Dialog open={supportOpen} onOpenChange={setSupportOpen}>
        <DialogContent className="max-w-[92vw] rounded-2xl border-gold/60 text-center">
          <DialogHeader className="items-center">
            <span className="gold-gradient mb-2 flex size-14 items-center justify-center rounded-full text-primary-foreground">
              <Headphones className="size-7" />
            </span>
            <DialogTitle className="font-display tracking-wide">DEPÓSITO PENDIENTE</DialogTitle>
            <DialogDescription>
              Tu solicitud de <b className="text-gold">{money(amount)}</b> quedó registrada como
              pendiente. Contacta a soporte para recibir los datos de la cuenta de pago y envía tu
              comprobante. Si no se aprueba en <b>3 horas</b>, la solicitud se cancela
              automáticamente.
            </DialogDescription>
          </DialogHeader>
          <a
            href="https://wa.me/584120000000"
            target="_blank"
            rel="noreferrer"
            className="gold-gradient flex h-11 items-center justify-center rounded-xl font-display text-sm font-bold tracking-wide text-primary-foreground"
          >
            CONTACTAR A SOPORTE
          </a>
          <button
            onClick={() => setSupportOpen(false)}
            className="text-[11px] text-muted-foreground underline"
          >
            Cerrar
          </button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
