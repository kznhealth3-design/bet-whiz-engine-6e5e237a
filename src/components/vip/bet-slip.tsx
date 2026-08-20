import { useState } from "react";
import { Trash2, Ticket, X, Loader2, Lock } from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "@tanstack/react-router";
import { useApp } from "@/lib/store";
import { money } from "@/lib/sports";
import { useFx } from "@/lib/fx";
import { Sheet, SheetContent } from "@/components/ui/sheet";

const QUICK = [50, 100, 250, 500];

export function BetSlip() {
  const {
    slip,
    slipOpen,
    setSlipOpen,
    remove,
    clearSlip,
    totalOdds,
    placeBet,
    balance,
    user,
    authReady,
  } = useApp();
  const [stake, setStake] = useState(100);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const { toLocal } = useFx();

  const isParlay = slip.length > 1;
  const hasHidden = slip.some((s) => s.hidden);
  const minUsd = Math.max(0, ...slip.map((s) => Number(s.minStakeUsd ?? 0)));
  const minStake = minUsd > 0 ? toLocal(minUsd) : 0;

  async function submit() {
    if (!user) {
      setSlipOpen(false);
      void navigate({ to: "/auth", search: { redirect: "/bets" } });
      return;
    }
    if (minStake > 0 && stake < minStake) {
      toast.error(`El monto mínimo para este pronóstico VIP es ${money(minStake)} (${minUsd} USD)`);
      return;
    }
    setBusy(true);
    const res = await placeBet(stake);
    setBusy(false);
    if (!res.ok) {
      toast.error(res.message);
      return;
    }
    toast.success(res.message);
    if (res.betId) void navigate({ to: "/ticket/$id", params: { id: res.betId } });
  }

  return (
    <>
      {slip.length > 0 && !slipOpen && (
        <button
          onClick={() => setSlipOpen(true)}
          className="gold-gradient fixed inset-x-4 bottom-20 z-40 flex items-center justify-between rounded-xl px-4 py-3 text-primary-foreground shadow-[var(--shadow-gold)]"
        >
          <span className="flex items-center gap-2 text-sm font-bold">
            <Ticket className="size-4" /> Boleto ({slip.length})
          </span>
          <span className="text-sm font-bold">
            {hasHidden ? "VIP" : `Cuota ${totalOdds.toFixed(2)}`}
          </span>
        </button>
      )}

      <Sheet open={slipOpen} onOpenChange={setSlipOpen}>
        <SheetContent
          side="bottom"
          className="max-h-[85vh] overflow-y-auto rounded-t-2xl border-border bg-card p-0"
        >
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <h2 className="font-display text-base font-bold">
              {isParlay ? "COMBINADA" : "BOLETO"} <span className="text-gold">({slip.length})</span>
            </h2>
            <button onClick={clearSlip} className="text-xs text-muted-foreground">
              Borrar todo
            </button>
          </div>

          <div className="divide-y divide-border">
            {slip.length === 0 && (
              <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                Selecciona una cuota para empezar tu apuesta.
              </p>
            )}
            {slip.map((s) => (
              <div key={s.id} className="flex items-start gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs text-muted-foreground">{s.league}</p>
                  <p className="truncate text-sm font-semibold">{s.match}</p>
                  {s.hidden ? (
                    <p className="flex items-center gap-1 text-xs text-gold">
                      <Lock className="size-3" /> {s.market}
                    </p>
                  ) : (
                    <p className="text-xs text-gold">
                      {s.market}: {s.pick}
                      {s.point !== null && s.point !== undefined ? ` ${s.point}` : ""}
                    </p>
                  )}
                </div>
                {s.hidden ? (
                  <Lock className="size-4 text-gold" />
                ) : (
                  <span className="text-sm font-bold text-gold">{s.odds.toFixed(2)}</span>
                )}
                <button aria-label="Quitar" onClick={() => remove(s.id)}>
                  <X className="size-4 text-muted-foreground" />
                </button>
              </div>
            ))}
          </div>

          {slip.length > 0 && (
            <div className="space-y-3 border-t border-border p-4">
              <div className="flex gap-2">
                {QUICK.map((q) => (
                  <button
                    key={q}
                    onClick={() => setStake(q)}
                    className="flex-1 rounded-md border border-border bg-elevated py-2 text-xs font-semibold"
                  >
                    {q}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-3 rounded-md border border-border bg-elevated px-3 py-2">
                <span className="text-xs text-muted-foreground">Monto</span>
                <input
                  type="number"
                  value={stake}
                  min={1}
                  onChange={(e) => setStake(Number(e.target.value))}
                  className="w-full bg-transparent text-right text-base font-bold outline-none"
                />
              </div>
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Tipo</span>
                <span className="font-bold text-foreground">
                  {isParlay ? `Combinada de ${slip.length}` : "Simple"}
                </span>
              </div>
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Cuota total</span>
                <span className="font-bold text-foreground">
                  {hasHidden ? "Oculta" : totalOdds.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Ganancia potencial</span>
                <span className="font-bold text-gold">
                  {hasHidden ? "Se revela al finalizar" : money(stake * totalOdds)}
                </span>
              </div>
              {minStake > 0 && (
                <p className="rounded-md border border-gold/40 bg-gold/10 px-2 py-1.5 text-[11px] text-gold">
                  Pronóstico VIP: monto mínimo {money(minStake)} ({minUsd} USD).
                </p>
              )}
              <p className="text-[10px] text-muted-foreground">
                {user ? `Saldo disponible: ${money(balance)}` : "Inicia sesión para apostar"}
              </p>
              <button
                disabled={busy || !authReady}
                onClick={submit}
                className="gold-gradient flex w-full items-center justify-center gap-2 rounded-lg py-3 font-display text-sm font-bold tracking-wide text-primary-foreground disabled:opacity-60"
              >
                {busy && <Loader2 className="size-4 animate-spin" />}
                {user ? `APOSTAR ${money(stake)}` : "INICIAR SESIÓN PARA APOSTAR"}
              </button>
              <button
                onClick={clearSlip}
                className="flex w-full items-center justify-center gap-2 py-1 text-xs text-muted-foreground"
              >
                <Trash2 className="size-3" /> Vaciar boleto
              </button>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
