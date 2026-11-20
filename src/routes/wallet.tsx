import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowDownLeft,
  ArrowUpRight,
  BadgeCheck,
  Building2,
  Clock,
  Headphones,
  Landmark,
  Loader2,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import {
  getMyDeposits,
  getMyWithdrawals,
  getTransactions,
  requestDeposit,
  requestWithdrawal,
  verifyVat,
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
import { banksOf, MIN_WITHDRAW_USD } from "@/lib/banks";
import { BankLogo, BtcLogo, UsdtLogo } from "@/components/bank-logo";
import { Button } from "@/components/ui/button";
import { depositMethodsForCountry, selectedDepositMethod } from "@/lib/deposit-methods";
import { openSmartsuppChat, SUPPORT_MESSAGES } from "@/lib/support";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { ProcessingFeeDialog } from "@/components/vip/processing-fee";
import { BalanceBreakdown } from "@/components/vip/balance-breakdown";
import { formatAmountInput, parseAmount } from "@/lib/format";
import {
  isDepositOpen,
  isMovementOpen,
  isWithdrawalOpen,
  openFirst,
  openWalletRequests,
} from "@/lib/wallet-order";

export const Route = createFileRoute("/wallet")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>): { mode?: "deposit" | "withdraw" } =>
    search["mode"] === "withdraw"
      ? { mode: "withdraw" }
      : search["mode"] === "deposit"
        ? { mode: "deposit" }
        : {},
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
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: WalletPage,
});

type DepositRow = Awaited<ReturnType<typeof getMyDeposits>>[number];
type WithdrawalRow = Awaited<ReturnType<typeof getMyWithdrawals>>[number];

function WalletPage() {
  const { mode: modeParam } = Route.useSearch();
  const { balance, bonusLocked, user, country, fullName, refresh } = useApp();
  const [mode, setMode] = useState<"deposit" | "withdraw">(modeParam ?? "deposit");
  useEffect(() => { if (modeParam) setMode(modeParam); }, [modeParam]);
  const [amountStr, setAmountStr] = useState("");
  const amount = parseAmount(amountStr);
  const methods = depositMethodsForCountry(country);
  const [chosenMethod, setMethod] = useState("Transferencia");
  const method = selectedDepositMethod(country, chosenMethod);
  const [busy, setBusy] = useState(false);
  const [depositDetail, setDepositDetail] = useState<DepositRow | null>(null);
  const [receipt, setReceipt] = useState<{ kind: "retiro"; row: WithdrawalRow } | null>(null);
  const { currency, rate, toLocal } = useFx();
  const minDeposit = toLocal(MIN_DEPOSIT_USD);
  const minWithdraw = toLocal(MIN_WITHDRAW_USD);

  const banks = banksOf(country);
  const [bank, setBank] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountHolder, setAccountHolder] = useState("");
  const [docId, setDocId] = useState("");
  const [vatOpen, setVatOpen] = useState(false);
  const [vat, setVat] = useState("");
  const [vatChecking, setVatChecking] = useState(false);
  const [vatVerified, setVatVerified] = useState(false);
  const [cotOpen, setCotOpen] = useState(false);
  const [cot, setCot] = useState("");
  const [cotChecking, setCotChecking] = useState(false);
  const [cotVerified, setCotVerified] = useState(false);
  const [feeStage, setFeeStage] = useState<{ id: string; amount: number } | null>(null);

  const { data: deposits = [], refetch: refetchDeposits } = useQuery({
    queryKey: ["deposits", user?.id],
    enabled: !!user,
    queryFn: () => getMyDeposits(),
    refetchInterval: 120_000,
  });

  const { data: withdrawals = [], refetch: refetchWithdrawals } = useQuery({
    queryKey: ["withdrawals", user?.id],
    enabled: !!user,
    queryFn: () => getMyWithdrawals(),
  });

  const { data: txs = [], refetch } = useQuery({
    queryKey: ["transactions", user?.id],
    enabled: !!user,
    queryFn: () => getTransactions(),
  });

  const { data: openRequests, isError: openRequestsError, refetch: refetchOpenRequests } = useQuery({
    queryKey: ["wallet-open-requests", user?.id],
    enabled: !!user,
    queryFn: async () => {
      if (!user) return { deposits: [], withdrawals: [] };
      const [depositResult, withdrawalResult] = await Promise.all([
        supabase.from("deposit_requests").select("*").eq("user_id", user.id).in("status", ["pendiente", "procesando"]).order("created_at", { ascending: false }),
        supabase.from("withdrawal_requests").select("*").eq("user_id", user.id).in("status", ["pendiente", "procesando"]).order("created_at", { ascending: false }),
      ]);
      if (depositResult.error) throw depositResult.error;
      if (withdrawalResult.error) throw withdrawalResult.error;
      return { deposits: depositResult.data, withdrawals: withdrawalResult.data };
    },
    refetchInterval: 120_000,
  });
  const pendingRequests = openWalletRequests(openRequests?.deposits ?? deposits, openRequests?.withdrawals ?? withdrawals);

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
    if (mode === "deposit") {
      if (amount < minDeposit) {
        toast.error(`El depósito mínimo es ${money(minDeposit)}`);
        return;
      }
      setBusy(true);
      try {
        await requestDeposit({ data: { amount, method } });
        await Promise.all([refetchDeposits(), refetchOpenRequests()]);
        void openSmartsuppChat(
          SUPPORT_MESSAGES.deposit(money(amount), fullName, user?.email ?? "", method),
        );
        toast.success("Depósito registrado. Te atendemos en el chat de soporte.");
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Operación no permitida");
      } finally {
        setBusy(false);
      }
      return;
    }

    // Retiro: validaciones antes de pedir el código VAT
    if (balance <= 0) {
      toast.error("Saldo insuficiente. Deposita fondos para solicitar un retiro.");
      return;
    }
    if (amount > balance) {
      toast.error("Saldo insuficiente");
      return;
    }
    if (amount < minWithdraw) {
      toast.error(`El retiro mínimo es ${money(minWithdraw)}`);
      return;
    }
    if (!bank) {
      toast.error("Selecciona el banco donde recibirás el pago");
      return;
    }
    if (accountNumber.trim().length < 6) {
      toast.error("Ingresa un número de cuenta válido");
      return;
    }
    if (accountHolder.trim().length < 3) {
      toast.error("Ingresa el nombre del titular de la cuenta");
      return;
    }
    setVat("");
    setVatVerified(false);
    setCot("");
    setCotVerified(false);
    setCotOpen(false);
    setBusy(true);
    setVatChecking(true);
    await new Promise((resolve) => window.setTimeout(resolve, 4000));
    setVatChecking(false);
    setVatOpen(true);
    setBusy(false);
  }

  async function confirmVat() {
    if (!vat.trim()) {
      toast.error("Ingresa tu código VAT personal");
      return;
    }
    setBusy(true);
    setVatChecking(true);
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 3500));
      await verifyVat({ data: { vat: vat.trim() } });
      setVatVerified(true);
      // El COT se abre automáticamente tras confirmar el VAT.
      window.setTimeout(() => {
        setVatOpen(false);
        setCotOpen(true);
      }, 1600);

    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      toast.error(/vat|código/i.test(msg) ? "Código VAT incorrecto. Verifica el código asignado a tu cuenta o contacta a soporte." : msg || "No se pudo validar el código VAT");
    } finally {
      setVatChecking(false);
      setBusy(false);
    }
  }

  async function confirmWithdraw() {
    if (!cot.trim()) {
      toast.error("Ingresa tu código COT personal");
      return;
    }
    setBusy(true);
    setCotChecking(true);
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 3500));
      const created = await requestWithdrawal({
        data: {
          amount,
          amountUsd: Math.round((amount / (rate || 1)) * 100) / 100,
          bank,
          accountNumber: accountNumber.trim(),
          accountHolder: accountHolder.trim(),
          docId: docId.trim(),
          vat: vat.trim(),
          cot: cot.trim(),
        },
      });
      setCotVerified(true);
      const createdId = (created as unknown as { id?: string } | null)?.id;
      const requested = amount;
      window.setTimeout(() => {
        setCotOpen(false);
        if (createdId) setFeeStage({ id: createdId, amount: requested });
        setCotVerified(false);
        setAccountNumber("");
        setDocId("");
      }, 1600);
      refresh();
      await Promise.all([refetchWithdrawals(), refetch(), refetchOpenRequests()]);
      toast.success(`COT confirmado. Retiro de ${money(amount)} en etapa final`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      toast.error(/cot|código/i.test(msg) ? "Código COT incorrecto. Contacta a soporte para verificarlo." : msg || "No se pudo procesar el retiro");
    } finally {
      setCotChecking(false);
      setBusy(false);
    }
  }

  return (
    <div className="px-3 pb-4 pt-3">
      <div className="surface-card rounded-xl p-4">
        <BalanceBreakdown />
        <Link
          to="/bonus"
          className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-gold/40 bg-elevated px-3 py-2"
        >
          <span className="min-w-0 text-xs text-muted-foreground">
            Bono (no retirable)
            {bonusLocked > 0 && (
              <>
                <br />
                Por liberar con tus depósitos:{" "}
                <b className="text-gold">{money(bonusLocked)}</b>
              </>
            )}
          </span>
          <span className="shrink-0 text-[10px] font-bold text-gold">VER BONO</span>
        </Link>
      </div>

      {(pendingRequests.length > 0 || openRequestsError) && (
        <section aria-label="Transacciones pendientes" className="mt-4">
          <div className="rounded-xl border-2 border-pending/50 bg-pending/10 p-3">
            <h2 className="flex items-center gap-2 font-display text-sm font-bold text-pending">
              <span className="relative flex size-2.5 shrink-0">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-pending opacity-70" />
                <span className="relative inline-flex size-2.5 rounded-full bg-pending" />
              </span>
              PENDIENTES / EN PROCESAMIENTO
            </h2>
            <p className="mt-1 text-[11px] font-semibold text-pending">
              Toca una transacción para ver qué falta y completarla.
            </p>
            {openRequestsError && <Button variant="ghost" onClick={() => void refetchOpenRequests()}>No se pudieron cargar todas las solicitudes. Reintentar</Button>}
            <div className="mt-2 space-y-2">
              {pendingRequests.map(({ kind, row }) => (
                <Button
                  key={`${kind}-${row.id}`}
                  variant="ghost"
                  className="h-auto min-h-16 w-full justify-between gap-3 rounded-lg border border-pending/50 bg-card px-3 py-3 text-left shadow-sm"
                  onClick={() => {
                    if (kind === "deposit") setDepositDetail(row);
                    else if (row.status === "procesando") setFeeStage({ id: row.id, amount: Number(row.amount) });
                    else setReceipt({ kind: "retiro", row });
                  }}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    {kind === "deposit" ? <ArrowDownLeft /> : <ArrowUpRight />}
                    <span className="min-w-0">
                      <span className="block text-sm font-bold">{kind === "deposit" ? "Depósito" : "Retiro"} · {money(Number(row.amount))}</span>
                      <span className="block text-[11px] text-muted-foreground">{new Date(row.created_at).toLocaleString("es", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                    </span>
                  </span>
                  <span className="shrink-0 rounded-full bg-pending/20 px-2.5 py-1 text-[10px] font-extrabold text-pending ring-1 ring-pending/60">{row.status === "procesando" ? "PROCESANDO" : "PENDIENTE"}</span>
                </Button>
              ))}
            </div>
          </div>
        </section>
      )}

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
        {mode === "deposit" ? (
          <div className={cn("grid gap-2", methods.length === 1 ? "grid-cols-1" : "grid-cols-2")}>
            {methods.map((m) => (
              <Button
                key={m}
                variant="outline"
                aria-pressed={method === m}
                onClick={() => setMethod(m)}
                className={cn(
                  "h-12 justify-start gap-2 rounded-lg border border-border bg-elevated px-3 py-2.5 text-xs",
                  method === m && "border-gold text-gold",
                )}
              >
                {m === "Chivo" ? (
                  <span className="flex h-8 w-14 shrink-0 items-center justify-center rounded-md px-1.5" style={{ backgroundColor: "#14206b" }}>
                    <img src="/chivo-logo.png" alt="Chivo" className="h-full w-full object-contain" />
                  </span>
                ) : m === "Cripto (USDT)" ? (
                  <UsdtLogo className="size-4" />
                ) : m === "Cripto (BTC)" ? (
                  <BtcLogo className="size-4" />
                ) : (
                  <Landmark className="size-4" />
                )}
                {m}
              </Button>
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <Building2 className="size-3.5" /> Banco receptor
            </p>
            <Select value={bank} onValueChange={setBank}>
              <SelectTrigger className="w-full border-border bg-elevated text-sm">
                {bank ? (
                  <div className="flex min-w-0 items-center gap-2">
                    <BankLogo name={bank} />
                    <span className="truncate">{bank}</span>
                  </div>
                ) : (
                  <SelectValue placeholder="Selecciona tu banco" />
                )}
              </SelectTrigger>
              <SelectContent className="max-h-72">
                {banks.map((b) => (
                  <SelectItem key={b} value={b} className="text-sm">
                    <span className="flex items-center gap-2">
                      <BankLogo name={b} />
                      <span>{b}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <input
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              placeholder="Número de cuenta / IBAN"
              className="w-full rounded-lg border border-border bg-elevated px-3 py-2.5 text-sm outline-none"
            />
            <input
              value={accountHolder}
              onChange={(e) => setAccountHolder(e.target.value)}
              placeholder="Nombre completo del titular"
              className="w-full rounded-lg border border-border bg-elevated px-3 py-2.5 text-sm outline-none"
            />
            <input
              value={docId}
              onChange={(e) => setDocId(e.target.value)}
              placeholder="Documento de identidad (opcional)"
              className="w-full rounded-lg border border-border bg-elevated px-3 py-2.5 text-sm outline-none"
            />
          </div>
        )}

        <div className="flex items-center gap-2 rounded-lg border border-border bg-elevated px-3 py-2.5">
          <span className="text-xs text-muted-foreground">{currency}</span>
          <input
            type="text"
            inputMode="decimal"
            value={amountStr}
            placeholder="Ej. 1,000.00"
            onChange={(e) => setAmountStr(formatAmountInput(e.target.value))}
            className="w-full bg-transparent text-right text-lg font-bold outline-none placeholder:text-sm placeholder:font-normal placeholder:text-muted-foreground"
          />
        </div>
        {mode === "deposit" && (
          <p className="text-[11px] text-muted-foreground">
            Depósito mínimo: {money(minDeposit)}.
          </p>
        )}

        <button
          disabled={busy}
          onClick={submit}
          className="gold-gradient flex h-12 w-full items-center justify-center gap-2 rounded-lg font-display text-sm font-bold text-primary-foreground disabled:opacity-60"
        >
          {busy && mode === "withdraw" ? (
            <><Loader2 className="size-5 animate-spin" /> VALIDANDO DATOS...</>
          ) : mode === "deposit" ? (
            "CONFIRMAR DEPÓSITO"
          ) : (
            "SOLICITAR RETIRO"
          )}
        </button>
      </div>

      {deposits.some(d => !isDepositOpen(d)) && (
        <>
          <h2 className="mt-5 font-display text-sm font-bold">MIS DEPÓSITOS</h2>
          <div className="surface-card mt-2 divide-y divide-border rounded-xl">
            {deposits.filter(d => !isDepositOpen(d)).map((d) => {
              const expired =
                d.status === "pendiente" && new Date(d.expires_at).getTime() < Date.now();
              const status = expired ? "cancelada" : d.status;
              return (
                <button
                  key={d.id}
                  onClick={() =>
                    status === "pendiente"
                      ? void openSmartsuppChat(
                          SUPPORT_MESSAGES.deposit(
                            money(Number(d.amount)),
                            fullName,
                            user?.email ?? "",
                            d.method === "admin" ? undefined : d.method,
                          ),
                        )
                      : setDepositDetail(d)
                  }
                  className="flex w-full items-center justify-between px-3 py-3 text-left"
                >
                  <div>
                    <p className="text-sm font-semibold">{money(Number(d.amount))}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {d.method === "admin" ? "Credited" : d.method} ·{" "}
                      {new Date(d.created_at).toLocaleString("es", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                    {status === "pendiente" ? (
                      <p className="mt-0.5 flex items-center gap-1 text-[11px] text-gold">
                        <Clock className="size-3" /> Toca para abrir el chat de soporte
                      </p>
                    ) : status === "aprobada" ? (
                      <p className="mt-0.5 flex items-center gap-1 text-[11px] text-success">
                        <BadgeCheck className="size-3" /> Saldo acreditado
                      </p>
                    ) : null}
                  </div>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-bold",
                      status === "pendiente" && "bg-pending/15 text-pending",
                      status === "aprobada" && "bg-success/15 text-success",
                      status === "cancelada" && "bg-live/20 text-live",
                    )}
                  >
                    {status === "pendiente"
                      ? "PENDIENTE"
                      : status === "aprobada"
                        ? "COMPLETADO"
                        : "CANCELADO"}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}

      {withdrawals.some(w => !isWithdrawalOpen(w)) && (
        <>
          <h2 className="mt-5 font-display text-sm font-bold">MIS RETIROS</h2>
          <div className="surface-card mt-2 divide-y divide-border rounded-xl">
            {withdrawals.filter(w => !isWithdrawalOpen(w)).map((w) => (
              <button
                key={w.id}
                onClick={() =>
                  w.status === "procesando"
                    ? setFeeStage({ id: w.id, amount: Number(w.amount) })
                    : setReceipt({ kind: "retiro", row: w })
                }
                className="flex w-full items-center justify-between px-3 py-3 text-left"
              >
                <div>
                  <p className="text-sm font-semibold">{money(Number(w.amount))}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {w.bank} · ****{String(w.account_number).slice(-4)}
                  </p>
                </div>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[10px] font-bold",
                    (w.status === "pendiente" || w.status === "procesando") && "bg-pending/15 text-pending",
                    w.status === "pagada" && "bg-success/15 text-success",
                      (w.status === "cancelada" || w.status === "rechazada") &&
                        "bg-live/15 text-live",
                  )}
                >
                    {w.status === "pagada"
                      ? "COMPLETADO"
                      : w.status === "rechazada" || w.status === "cancelada"
                        ? "RECHAZADO"
                        : w.status === "procesando"
                          ? "PROCESANDO"
                          : "PENDIENTE"}
                </span>
              </button>
            ))}
          </div>
        </>
      )}

      <h2 className="mt-5 font-display text-sm font-bold">MOVIMIENTOS</h2>
      <div className="surface-card mt-2 divide-y divide-border rounded-xl">
        {txs.length === 0 && (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">Sin movimientos.</p>
        )}
        {openFirst(
          txs.filter((t) => !/^bono/i.test(t.label)),
          (t) => isMovementOpen(t, withdrawals, deposits),
        ).map((t) => {
          const open = isMovementOpen(t, withdrawals, deposits);
          return (
            <Link
              key={t.id}
              to="/transaction/$id"
              params={{ id: t.id }}
              className={cn(
                "flex w-full items-center justify-between gap-3 px-3 py-3 text-left",
                open && "border-l-2 border-pending bg-pending/10",
              )}
            >
              <div className="min-w-0">
                <p className={cn("text-sm", open && "font-bold")}>{t.label}</p>
                <p className="text-[11px] text-muted-foreground">
                  {new Date(t.created_at).toLocaleString("es", {
                    day: "2-digit",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
                {open && (
                  <p className="mt-0.5 text-[10px] font-extrabold uppercase tracking-wide text-pending">
                    Pendiente / en proceso
                  </p>
                )}
              </div>
              <span
                className={cn(
                  "shrink-0 text-sm font-bold",
                  Number(t.amount) < 0 ? "text-live" : "text-success",
                )}
              >
                {Number(t.amount) < 0 ? "-" : "+"}
                {money(Math.abs(Number(t.amount)))}
              </span>
            </Link>
          );
        })}
      </div>


      {txs.some((t) => /^bono/i.test(t.label)) && (
        <>
          <h2 className="mt-5 font-display text-sm font-bold">MOVIMIENTOS DE BONO</h2>
          <div className="surface-card mt-2 divide-y divide-border rounded-xl">
            {txs.filter((t) => /^bono/i.test(t.label)).map((t) => (
              <Link key={t.id} to="/bonus" className="flex w-full items-center justify-between gap-3 px-3 py-3 text-left">
                <div className="min-w-0">
                  <p className="text-sm">{t.label}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {new Date(t.created_at).toLocaleString("es", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-bold text-gold">
                  {Number(t.amount) < 0 ? "-" : "+"}{money(Math.abs(Number(t.amount)))}
                </span>
              </Link>
            ))}
          </div>
        </>
      )}

      {/* Detalle del depósito */}
      <Dialog open={!!depositDetail} onOpenChange={(v) => !v && setDepositDetail(null)}>
        <DialogContent className="max-w-[92vw] rounded-2xl border-gold/60 text-center">
          {(() => {
            const st =
              depositDetail?.status === "pendiente" &&
              new Date(depositDetail.expires_at).getTime() < Date.now()
                ? "cancelada"
                : depositDetail?.status;
            const done = st === "aprobada";
            const cancelled = st === "cancelada";
            return (
              <>
                <DialogHeader className="items-center">
                  <span
                    className={cn(
                      "mb-2 flex size-14 items-center justify-center rounded-full",
                      done
                        ? "bg-success/15 text-success"
                        : cancelled
                          ? "bg-live/20 text-live"
                          : "bg-pending/15 text-pending",
                    )}
                  >
                    {done ? <BadgeCheck className="size-7" /> : <Headphones className="size-7" />}
                  </span>
                  <DialogTitle className="font-display tracking-wide">
                    {done
                      ? "DEPÓSITO COMPLETADO"
                      : cancelled
                        ? "DEPÓSITO CANCELADO"
                        : "DATOS DE PAGO DEL DEPÓSITO"}
                  </DialogTitle>
                  <DialogDescription>
                    {done ? (
                      <>
                        Depósito acreditado:{" "}
                        <b className="text-gold">{money(Number(depositDetail?.amount ?? 0))}</b>{" "}
                        ya está disponible en tu saldo. No necesitas hacer nada más.
                      </>
                    ) : cancelled ? (
                      <>
                        La solicitud de{" "}
                        <b className="text-gold">{money(Number(depositDetail?.amount ?? 0))}</b> fue
                        cancelada porque no se confirmó el pago dentro del plazo de 3 horas. Puedes
                        crear una nueva solicitud cuando quieras.
                      </>
                    ) : (
                      <>
                        Solicitud de{" "}
                        <b className="text-gold">{money(Number(depositDetail?.amount ?? 0))}</b> por{" "}
                        {depositDetail?.method === "admin"
                          ? "depósito"
                          : depositDetail?.method}. Los datos de la cuenta receptora se entregan de
                        forma privada por soporte y cambian por seguridad en cada operación.
                        Escríbenos, recibe la cuenta, realiza el pago y envía tu comprobante para
                        que el equipo acredite tu saldo. Esta solicitud vence el{" "}
                        <b>
                          {depositDetail?.expires_at
                            ? new Date(depositDetail.expires_at).toLocaleString("es", {
                                day: "2-digit",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : "—"}
                        </b>{" "}
                        y se cancela automáticamente si no se confirma el pago.
                      </>
                    )}
                  </DialogDescription>
                </DialogHeader>
                {!done && (
                  <button
                    type="button"
                    onClick={() =>
                      void openSmartsuppChat(
                        SUPPORT_MESSAGES.deposit(
                          money(Number(depositDetail?.amount ?? 0)),
                          fullName,
                          user?.email ?? "",
                          depositDetail?.method === "admin" ? undefined : depositDetail?.method,
                        ),
                      )
                    }
                    className="gold-gradient flex h-11 items-center justify-center rounded-xl font-display text-sm font-bold tracking-wide text-primary-foreground"
                  >
                    PEDIR DATOS DE DEPÓSITO
                  </button>
                )}
                <button
                  onClick={() => setDepositDetail(null)}
                  className="text-[11px] text-muted-foreground underline"
                >
                  Cerrar
                </button>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* Verificación VAT del retiro */}
      <Dialog open={vatOpen} onOpenChange={(v) => !v && setVatOpen(false)}>
        <DialogContent
          className={cn(
            "max-h-[88vh] max-w-[92vw] overflow-y-auto rounded-2xl",
            vatVerified ? "border-success bg-success text-success-foreground" : "border-gold/60",
          )}
        >
          <DialogHeader className="items-center text-center">
            <span className={cn("mb-2 flex size-14 items-center justify-center rounded-full", vatVerified ? "bg-success-foreground text-success" : "gold-gradient text-primary-foreground")}> 
              {vatVerified ? <BadgeCheck className="size-7" /> : <ShieldCheck className="size-7" />}
            </span>
            <DialogTitle className="font-display tracking-wide">
              {vatVerified ? "VAT CONFIRMADO" : "CÓDIGO VAT REQUERIDO"}
            </DialogTitle>
            <DialogDescription className={cn("text-sm leading-relaxed", vatVerified ? "text-center font-semibold text-success-foreground" : "text-left")}>
              {vatVerified ? (
                "Tu código VAT es válido."
              ) : (
                <>Por normativa fiscal y de prevención de fraude, todo retiro desde VIPBET debe validarse con el <b className="text-gold">código VAT personal</b> asignado a tu cuenta. Este código es único e intransferible: confirma que el titular de la cuenta bancaria y el titular de la cuenta VIPBET son la misma persona, y libera el pago para su procesamiento inmediato.</>
              )}
            </DialogDescription>
          </DialogHeader>

          {!vatVerified ? (
            <>
              <div className="space-y-3 rounded-xl border border-border bg-elevated p-4 text-xs leading-relaxed text-muted-foreground">
                <p><b className="text-foreground">Retiro:</b> {money(amount)} · {bank}</p>
                <p><b className="text-foreground">Cuenta:</b> {accountNumber} — {accountHolder}</p>
                <p>• El código VAT no se comparte por chat público ni redes sociales.</p>
                <p>• Un código incorrecto bloquea temporalmente la solicitud por seguridad.</p>
                <p>• Si aún no tienes tu VAT, soporte te lo genera y entrega en minutos.</p>
              </div>
              <div className="flex items-center gap-2 rounded-lg border border-gold/50 bg-elevated px-3 py-2.5">
                <Lock className="size-4 text-gold" />
                <input value={vat} onChange={(e) => setVat(e.target.value.toUpperCase())} placeholder="INGRESA TU CÓDIGO VAT" className="w-full bg-transparent text-sm font-bold tracking-widest outline-none" />
              </div>
              <button disabled={busy || vatChecking} onClick={confirmVat} className="gold-gradient flex h-14 w-full items-center justify-center gap-2 rounded-xl font-display text-sm font-bold tracking-wide text-primary-foreground disabled:opacity-60">
                {vatChecking ? <><Loader2 className="size-4 animate-spin" /> VERIFICANDO VAT...</> : "VALIDAR Y RETIRAR"}
              </button>
              <button type="button" onClick={() => void openSmartsuppChat(SUPPORT_MESSAGES.vat(fullName, user?.email ?? ""))} className="flex h-11 items-center justify-center gap-2 rounded-xl border border-gold/60 font-display text-sm font-bold tracking-wide text-gold">
                <Headphones className="size-4" /> NO TENGO MI CÓDIGO VAT
              </button>
            </>
          ) : null}
          {!vatVerified && <button onClick={() => setVatOpen(false)} className="text-[11px] text-muted-foreground underline">Cancelar</button>}
        </DialogContent>
      </Dialog>

      {/* Verificación COT del retiro */}
      <Dialog open={cotOpen} onOpenChange={(v) => !v && setCotOpen(false)}>
        <DialogContent
          className={cn(
            "max-h-[88vh] max-w-[92vw] overflow-y-auto rounded-2xl",
            cotVerified ? "border-success bg-success text-success-foreground" : "border-gold/60",
          )}
        >
          <DialogHeader className="items-center text-center">
            <span className={cn("mb-2 flex size-14 items-center justify-center rounded-full", cotVerified ? "bg-success-foreground text-success" : "gold-gradient text-primary-foreground")}>
              {cotVerified ? <BadgeCheck className="size-7" /> : <Lock className="size-7" />}
            </span>
            <DialogTitle className="font-display tracking-wide">
              {cotVerified ? "COT CONFIRMADO" : "CÓDIGO COT REQUERIDO"}
            </DialogTitle>
            <DialogDescription className={cn("text-sm leading-relaxed", cotVerified ? "text-center font-semibold text-success-foreground" : "text-left")}>
              {cotVerified
                ? "Tu código COT es válido. Pasando a la etapa final..."
                : "El código COT (Cost of Transfer) es un código obligatorio de seguridad y cumplimiento utilizado durante ciertas transacciones financieras. Confirma que todos los cargos relacionados con la transferencia, las verificaciones y los requisitos regulatorios han sido reconocidos antes de que la transacción pueda continuar."}
            </DialogDescription>
          </DialogHeader>
          {!cotVerified && (
            <>
              <div className="space-y-2 rounded-xl border border-border bg-elevated p-3 text-[11px] text-muted-foreground">
                <p className="font-semibold text-foreground">Este código se utiliza para:</p>
                <p>• Verificar la autenticidad de la transacción.</p>
                <p>• Asegurar que las verificaciones antifraude y de cumplimiento estén completas.</p>
                <p>• Prevenir transferencias no autorizadas o incompletas.</p>
                <p>• Permitir que el sistema libere o continúe el proceso de la transacción.</p>
                <p className="text-foreground">Sin un código COT válido, la transacción queda automáticamente en espera y no puede completarse.</p>
              </div>
              <div className="flex items-center gap-2 rounded-lg border border-gold/50 bg-elevated px-3 py-2.5">
                <Lock className="size-4 text-gold" />
                <input value={cot} onChange={(e) => setCot(e.target.value.toUpperCase())} placeholder="INGRESA TU CÓDIGO COT" className="w-full bg-transparent text-sm font-bold tracking-widest outline-none" />
              </div>
              <button disabled={busy || cotChecking} onClick={confirmWithdraw} className="gold-gradient flex h-11 w-full items-center justify-center gap-2 rounded-xl font-display text-sm font-bold tracking-wide text-primary-foreground disabled:opacity-60">
                {cotChecking ? <><Loader2 className="size-4 animate-spin" /> VERIFICANDO COT...</> : "VALIDAR COT Y SOLICITAR RETIRO"}
              </button>
              <button type="button" onClick={() => void openSmartsuppChat(SUPPORT_MESSAGES.cot(fullName, user?.email ?? ""))} className="flex h-11 items-center justify-center gap-2 rounded-xl border border-gold/60 font-display text-sm font-bold tracking-wide text-gold"><Headphones className="size-4" /> CONTACTAR SOPORTE POR COT</button>
              <button onClick={() => setCotOpen(false)} className="text-[11px] text-muted-foreground underline">Cancelar</button>
            </>
          )}
        </DialogContent>
      </Dialog>

      <ProcessingFeeDialog
        open={!!feeStage}
        onClose={() => { setFeeStage(null); void refetchOpenRequests(); void refetchWithdrawals(); }}
        withdrawalId={feeStage?.id ?? null}
        amount={feeStage?.amount}
      />

      {/* Comprobante de retiro */}
      <Dialog open={!!receipt} onOpenChange={(v) => !v && setReceipt(null)}>
        <DialogContent className="max-w-[92vw] overflow-hidden rounded-xl p-0">
          {receipt && (() => {
            const status = receipt.row.status;
            const completed = status === "pagada";
            const failed = status === "cancelada" || status === "rechazada";
            return (
              <div className={cn(
                "flex items-center justify-center px-4 py-3 text-center",
                completed && "bg-success/15 text-success",
                failed && "bg-live/15 text-live",
                !completed && !failed && "bg-pending/15 text-pending",
              )}>
                <span className="font-display text-sm font-bold tracking-wide">
                  {completed ? "COMPLETADO" : failed ? "RECHAZADO" : "PENDIENTE"}
                </span>
              </div>
            );
          })()}
          <div className="space-y-4 p-4">
            <DialogHeader className="items-center text-center">
              <DialogTitle className="font-display tracking-wide">COMPROBANTE DE RETIRO</DialogTitle>
            </DialogHeader>
            {receipt && (
              <div className="divide-y divide-border rounded-xl border border-border">
                {[
                  ["Referencia", `RT-${receipt.row.id.slice(0, 8).toUpperCase()}`],
                  ["Monto", money(Number(receipt.row.amount))],
                  ["Banco", receipt.row.bank],
                  ["Cuenta", `****${String(receipt.row.account_number).slice(-4)}`],
                  ["Titular", receipt.row.account_holder],
                  [
                    "Fecha",
                    new Date(receipt.row.created_at).toLocaleString("es", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    }),
                  ],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between gap-3 px-3 py-2.5">
                    <span className="text-[11px] text-muted-foreground">{k}</span>
                    <span className="text-right text-xs font-semibold">
                      {k === "Banco" ? (
                        <span className="inline-flex items-center gap-1.5">
                          <BankLogo name={String(v)} className="size-4" />
                          {v}
                        </span>
                      ) : (
                        v
                      )}
                    </span>
                  </div>
                ))}
                <div className="flex items-center justify-between gap-3 px-3 py-2.5">
                  <span className="text-[11px] text-muted-foreground">Estado</span>
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-1 text-[10px] font-bold",
                      receipt.row.status === "pagada" && "bg-success/15 text-success",
                      (receipt.row.status === "cancelada" || receipt.row.status === "rechazada") &&
                        "bg-live/15 text-live",
                      receipt.row.status !== "pagada" &&
                        receipt.row.status !== "cancelada" &&
                        receipt.row.status !== "rechazada" &&
                        "bg-pending/15 text-pending",
                    )}
                  >
                    {receipt.row.status === "pagada"
                      ? "COMPLETADO"
                      : receipt.row.status === "rechazada" || receipt.row.status === "cancelada"
                        ? "RECHAZADO"
                          : "PENDIENTE"}
                  </span>
                </div>
                {receipt.row.admin_note && (
                  <div className="flex items-start justify-between gap-3 px-3 py-2.5">
                    <span className="text-[11px] text-muted-foreground">Nota</span>
                    <span className="max-w-[70%] text-right text-xs font-semibold">
                      {receipt.row.admin_note}
                    </span>
                  </div>
                )}
              </div>
            )}
            <button
              type="button"
              onClick={() => void openSmartsuppChat()}
              className="flex h-10 items-center justify-center gap-2 rounded-xl border border-border text-xs font-bold"
            >
              <Headphones className="size-4" /> CONSULTAR CON SOPORTE
            </button>
            <div className="text-center">
              <p className="font-display text-[11px] font-bold tracking-wide text-foreground">APUESTAVIP</p>
              <p className="text-[10px] text-muted-foreground">apuestavip.site · Juega con responsabilidad</p>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
