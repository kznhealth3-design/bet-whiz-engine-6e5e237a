import { useEffect, useState } from "react";
import { Trash2, Ticket, X, Loader2, Lock } from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "@tanstack/react-router";
import { useApp } from "@/lib/store";
import { money } from "@/lib/sports";
import { useFx } from "@/lib/fx";
import { formatAmountInput, parseAmount } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { canUseBonus } from "@/lib/bonus-betting";

const QUICK = [50, 100, 250, 500];

/** El partido ya comenzó (y lleva menos de ~3 horas): se muestra EN VIVO. */
const isLive = (v?: string | null) => {
  if (!v) return false;
  const elapsed = Date.now() - new Date(v).getTime();
  return elapsed >= 0 && elapsed < 3 * 3600_000;
};

/** El partido ya terminó: un pronóstico VIP con este estado ya no se puede apostar. */
const hasEnded = (v?: string | null) =>
  Boolean(v && Date.now() - new Date(v).getTime() >= 5 * 3600_000);

export function BetSlip() {
  const {
    slip,
    slipOpen,
    setSlipOpen,
    remove,
    clearSlip,
    totalOdds,
    placeBet,
    placeSingles,
    balance,
    bonus,
    user,
    authReady,
    membershipActive,
  } = useApp();
  const [stakeStr, setStakeStr] = useState("100");
  const [singleStakes, setSingleStakes] = useState<Record<string, string>>({});
  const [mode, setMode] = useState<"multiple" | "simples">("multiple");
  const [busy, setBusy] = useState(false);
  const [useBonus, setUseBonus] = useState(false);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  const navigate = useNavigate();
  const { toLocal } = useFx();

  const stake = parseAmount(stakeStr);
  const isParlay = slip.length > 1;
  const asSingles = isParlay && mode === "simples";
  const hasHidden = slip.some((s) => s.hidden);
  const endedLegs = slip.filter((s) => hasEnded(s.commenceTime));
  const hasEndedLeg = endedLegs.length > 0;
  const removeEnded = () => endedLegs.forEach((s) => remove(s.id));
  // Pronósticos VIP: el monto que fija el equipo es el único aceptado.
  const vipFixedUsd = Math.max(0, ...slip.filter((s) => s.hidden).map((s) => Number(s.minStakeUsd ?? 0)));
  const fixedStake = vipFixedUsd > 0 ? toLocal(vipFixedUsd) : 0;
  const stakeLocked = fixedStake > 0;
  const singlesTotal = slip.reduce((a, s) => a + parseAmount(singleStakes[s.id] ?? ""), 0);
  const bonusAllowed = canUseBonus(slip, now);
  useEffect(() => { if (!bonusAllowed || !slipOpen) setUseBonus(false); }, [bonusAllowed, slipOpen]);
  // Con un pronóstico VIP en el boleto el monto queda fijado automáticamente.
  useEffect(() => {
    if (!slipOpen) return;
    if (fixedStake > 0) setStakeStr(formatAmountInput(fixedStake.toFixed(2)));
    setSingleStakes((p) => {
      let changed = false;
      const next = { ...p };
      for (const s of slip) {
        if (s.hidden && Number(s.minStakeUsd ?? 0) > 0) {
          const v = formatAmountInput(toLocal(Number(s.minStakeUsd)).toFixed(2));
          if (next[s.id] !== v) { next[s.id] = v; changed = true; }
        }
      }
      return changed ? next : p;
    });
  }, [slipOpen, fixedStake, slip, toLocal]);


  async function submit() {
    if (!user) {
      setSlipOpen(false);
      void navigate({ to: "/auth", search: { redirect: "/bets" } });
      return;
    }
    if (hasEndedLeg) {
      toast.error(
        endedLegs.length === 1
          ? "Un evento de tu boleto ya finalizó"
          : `${endedLegs.length} eventos de tu boleto ya finalizaron`,
        {
          description: "Quítalos del boleto para poder apostar el resto.",
          action: { label: "Quitar", onClick: removeEnded },
        },
      );
      return;
    }
    if (useBonus && !canUseBonus(slip)) {
      setUseBonus(false);
      toast.error("El bono solo se puede usar en partidos que no han comenzado.");
      return;
    }
    if ((asSingles ? singlesTotal : stake) > (useBonus ? bonus : balance)) {
      toast.error(useBonus ? "Saldo de bono insuficiente" : "Saldo disponible insuficiente");
      return;
    }
    if (hasHidden && !membershipActive) {

      toast.error("Membresía no activada", {
        description: "Debes tener una membresía activa para poder apostar los pronósticos VIP.",
        action: { label: "Ir al Club VIP", onClick: () => void navigate({ to: "/club-vip" }) },
      });
      return;
    }
    if (asSingles) {
      const stakes: Record<string, number> = {};
      for (const s of slip) {
        const v = parseAmount(singleStakes[s.id] ?? "");
        if (v > 0) stakes[s.id] = v;
        const legFixed = s.hidden && s.minStakeUsd ? toLocal(Number(s.minStakeUsd)) : 0;
        if (legFixed > 0 && Math.abs(v - legFixed) > 0.01) {
          toast.error(`El monto del pronóstico VIP "${s.match}" es fijo: ${money(legFixed)}`);
          return;
        }
      }
      if (Object.keys(stakes).length === 0) {
        toast.error("Ingresa el monto de al menos una apuesta simple");
        return;
      }
      setBusy(true);
      const res = await placeSingles(stakes, useBonus);
      setBusy(false);
      if (!res.ok) return void toast.error(res.message);
      setSingleStakes({});
      toast.success(res.message);
      void navigate({ to: "/bets" });
      return;
    }
    if (fixedStake > 0 && Math.abs(stake - fixedStake) > 0.01) {
      toast.error(`El monto de los pronósticos VIP es fijo: ${money(fixedStake)}`);
      return;
    }
    setBusy(true);
    const res = await placeBet(stake, useBonus);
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
          className="gold-gradient fixed bottom-20 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-[30rem] -translate-x-1/2 items-center justify-between rounded-xl px-4 py-3 text-primary-foreground shadow-[var(--shadow-gold)] md:max-w-[38rem] lg:max-w-[46rem]"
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
          <div className="gold-gradient flex items-center justify-between gap-3 py-3 pl-4 pr-12 text-primary-foreground">
            <h2 className="font-display text-base font-bold">
              {asSingles ? "SIMPLES" : isParlay ? "MÚLTIPLE" : "SIMPLE"} ({slip.length})
            </h2>
            <button onClick={clearSlip} className="shrink-0 text-xs font-semibold opacity-80">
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
              <div key={s.id} className="px-4 py-3">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs text-muted-foreground">{s.league}</p>
                    <p className="flex items-center gap-1.5 text-sm font-semibold">
                      <span className="truncate">{s.match}</span>
                      {isLive(s.commenceTime) && (
                        <span className="shrink-0 rounded bg-destructive px-1.5 py-0.5 text-[9px] font-bold uppercase text-destructive-foreground">
                          En vivo
                        </span>
                      )}
                    </p>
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

                {hasEnded(s.commenceTime) && (
                  <button
                    onClick={() => remove(s.id)}
                    className="mt-2 flex w-full items-center justify-between rounded-md border border-destructive/50 bg-destructive/10 px-3 py-1.5 text-left"
                  >
                    <span className="text-[11px] font-medium text-destructive">
                      Este evento ya finalizó y no se puede apostar.
                    </span>
                    <span className="text-[11px] font-bold text-destructive">QUITAR</span>
                  </button>
                )}


                {asSingles && (
                  <div className={cn("mt-2 flex items-center gap-2 rounded-md border px-3 py-1.5", s.hidden && s.minStakeUsd ? "border-gold/40 bg-gold/10" : "border-border bg-elevated")}>
                    <span className="text-[11px] text-muted-foreground">{s.hidden && s.minStakeUsd ? "Monto fijo VIP" : "Monto simple"}</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="Ej. 1,000.00"
                      value={singleStakes[s.id] ?? ""}
                      disabled={Boolean(s.hidden && s.minStakeUsd)}
                      onChange={(e) =>
                        setSingleStakes((p) => ({
                          ...p,
                          [s.id]: formatAmountInput(e.target.value),
                        }))
                      }
                      className="w-full bg-transparent text-right text-sm font-bold outline-none disabled:opacity-90 placeholder:text-[11px] placeholder:font-normal placeholder:text-muted-foreground"
                    />
                    {!s.hidden && (
                      <span className="whitespace-nowrap text-[11px] text-gold">
                        {money(parseAmount(singleStakes[s.id] ?? "") * s.odds)}
                      </span>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {slip.length > 0 && (
            <div className="space-y-3 border-t border-border p-4">
              {isParlay && (
                <div className="grid grid-cols-2 gap-2 rounded-lg bg-elevated p-1">
                  {(["multiple", "simples"] as const).map((m) => (
                    <button
                      key={m}
                      onClick={() => setMode(m)}
                      className={cn(
                        "rounded-md py-2 text-xs font-bold uppercase transition-colors",
                        mode === m
                          ? "gold-gradient text-primary-foreground"
                          : "text-muted-foreground",
                      )}
                    >
                      {m === "multiple" ? `Múltiple (${slip.length})` : "Simples"}
                    </button>
                  ))}
                </div>
              )}

              {!asSingles && (
                stakeLocked ? (
                  <div className="flex items-center justify-between rounded-md border border-gold/40 bg-gold/10 px-3 py-2">
                    <span className="text-xs text-gold">Monto fijo VIP</span>
                    <span className="text-base font-bold text-gold">{money(fixedStake)}</span>
                  </div>
                ) : (
                <>
                  <div className="flex gap-2">
                    {QUICK.map((q) => (
                      <button
                        key={q}
                        onClick={() => setStakeStr(formatAmountInput(String(q)))}
                        className="flex-1 rounded-md border border-border bg-elevated py-2 text-xs font-semibold"
                      >
                        {q.toLocaleString("en-US")}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-3 rounded-md border border-border bg-elevated px-3 py-2">
                    <span className="text-xs text-muted-foreground">Monto</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="Ej. 1,000.00"
                      value={stakeStr}
                      onChange={(e) => setStakeStr(formatAmountInput(e.target.value))}
                      className="w-full bg-transparent text-right text-base font-bold outline-none placeholder:text-xs placeholder:font-normal placeholder:text-muted-foreground"
                    />
                  </div>
                </>
                )
              )}

              {user && (
                <div className="border-y border-border py-3">
                  <div className="flex items-center justify-between gap-3">
                    <label htmlFor="bet-bonus" className="text-xs">
                      Usar bono <b className="ml-2 text-gold">{money(bonus)}</b>
                    </label>
                    <Switch id="bet-bonus" checked={useBonus && bonusAllowed} onCheckedChange={setUseBonus} disabled={!bonusAllowed || bonus <= 0 || busy} aria-label="Usar bono" />
                  </div>
                  {!bonusAllowed && <p className="mt-2 text-[10px] text-muted-foreground">El bono no está disponible para partidos en vivo ni pronósticos VIP.</p>}
                </div>
              )}

              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Tipo</span>
                <span className="font-bold text-foreground">
                  {asSingles
                    ? `${slip.length} apuestas simples`
                    : isParlay
                      ? `Combinada de ${slip.length}`
                      : "Simple"}
                </span>
              </div>
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Cuota total</span>
                <span className="font-bold text-foreground">
                  {asSingles ? "—" : hasHidden ? "Oculta" : totalOdds.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">
                  {asSingles ? "Total a apostar" : "Ganancia potencial"}
                </span>
                <span className="font-bold text-foreground">
                  {asSingles
                    ? money(singlesTotal)
                    : hasHidden
                      ? "Se revela al finalizar"
                      : money(stake * totalOdds)}
                </span>
              </div>
              {hasHidden && (
                <p className="rounded-md border border-gold/40 bg-gold/10 px-2 py-1.5 text-[11px] text-gold">
                  Debes tener una membresía activa para poder apostar los pronósticos VIP.
                </p>
              )}
              {asSingles && fixedStake > 0 && (
                <p className="rounded-md border border-gold/40 bg-gold/10 px-2 py-1.5 text-[11px] text-gold">
                  Pronóstico VIP: monto fijo por pronóstico, no se puede cambiar.
                </p>
              )}
              <p className="text-[10px] text-muted-foreground">
                {user
                  ? `${useBonus ? "Saldo de bono" : "Saldo disponible"}: ${money(useBonus ? bonus : balance)}`
                  : "Inicia sesión para apostar"}
              </p>
              <button
                disabled={busy || !authReady}
                onClick={submit}
                className="gold-gradient flex w-full items-center justify-center gap-2 rounded-lg py-3 font-display text-sm font-bold tracking-wide text-primary-foreground disabled:opacity-60"
              >
                {busy && <Loader2 className="size-4 animate-spin" />}
                {user
                  ? `APOSTAR ${money(asSingles ? singlesTotal : stake)}`
                  : "INICIAR SESIÓN PARA APOSTAR"}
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
