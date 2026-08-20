import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowDownLeft, ArrowUpRight, CreditCard } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { getTransactions, walletMove } from "@/lib/betting.functions";
import { money } from "@/lib/sports";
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
    setBusy(true);
    try {
      await walletMove({ data: { amount, kind: mode === "deposit" ? "deposito" : "retiro" } });
      refresh();
      await refetch();
      toast.success(
        mode === "deposit"
          ? `Depósito de ${money(amount)} acreditado vía ${method}`
          : `Retiro de ${money(amount)} solicitado vía ${method}`,
      );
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
          <span className="text-xs text-muted-foreground">Bs.</span>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(Number(e.target.value))}
            className="w-full bg-transparent text-right text-lg font-bold outline-none"
          />
        </div>
        <button
          disabled={busy}
          onClick={submit}
          className="gold-gradient w-full rounded-lg py-3 font-display text-sm font-bold text-primary-foreground disabled:opacity-60"
        >
          {mode === "deposit" ? "CONFIRMAR DEPÓSITO" : "SOLICITAR RETIRO"}
        </button>
      </div>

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
    </div>
  );
}
