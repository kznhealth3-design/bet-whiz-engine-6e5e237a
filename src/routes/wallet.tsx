import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowDownLeft, ArrowUpRight, CreditCard } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { money } from "@/lib/sports";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/wallet")({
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
  const { balance, bonus, txs, deposit, withdraw } = useApp();
  const [mode, setMode] = useState<"deposit" | "withdraw">("deposit");
  const [amount, setAmount] = useState(100);
  const [method, setMethod] = useState(METHODS[0]!);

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
          onClick={() => {
            if (amount <= 0) {
              toast.error("Ingresa un monto válido");
              return;
            }
            if (mode === "deposit") {
              deposit(amount);
              toast.success(`Depósito de ${money(amount)} acreditado`);
            } else {
              const r = withdraw(amount);
              toast[r.ok ? "success" : "error"](r.message);
            }
          }}
          className="gold-gradient w-full rounded-lg py-3 font-display text-sm font-bold text-primary-foreground"
        >
          {mode === "deposit" ? "CONFIRMAR DEPÓSITO" : "SOLICITAR RETIRO"}
        </button>
      </div>

      <h2 className="mt-5 font-display text-sm font-bold">MOVIMIENTOS</h2>
      <div className="surface-card mt-2 divide-y divide-border rounded-xl">
        {txs.map((t) => (
          <div key={t.id} className="flex items-center justify-between px-3 py-3">
            <div>
              <p className="text-sm">{t.label}</p>
              <p className="text-[11px] text-muted-foreground">
                {new Date(t.createdAt).toLocaleString("es", {
                  day: "2-digit",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
            </div>
            <span className={cn("text-sm font-bold", t.amount < 0 ? "text-live" : "text-success")}>
              {t.amount < 0 ? "-" : "+"}
              {money(Math.abs(t.amount))}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
