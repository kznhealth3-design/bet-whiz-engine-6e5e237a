import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Banknote,
  Check,
  Crown,
  Loader2,
  Search,
  ShieldCheck,
  Ticket,
  Trash2,
  Wrench,
  X,
  BadgeCheck,
} from "lucide-react";
import {
  adminActivateMembership,
  adminCreatePick,
  adminDecideDeposit,
  adminDecideWithdrawal,
  adminDeletePick,
  adminDeleteUser,
  adminListPicks,
  adminListWithdrawals,
  adminDeleteDeposit,
  adminDeleteWithdrawal,
  adminSetPickActive,
  adminSetVat,
  adminGetUser,
  adminListDeposits,
  adminListUsers,
  adminSetVipMaintenance,
  adminSetProcessingFeeCleared,
  adminListKyc,
  adminDecideKyc,
  adminGenerateCot,
  adminCreditUser,
} from "@/lib/admin.functions";

import type { PickLegInput } from "@/lib/admin.functions";
import { getOddsMulti } from "@/lib/odds.functions";
import type { NormalizedEvent, Outcome } from "@/lib/odds.server";
import { ALL_LEAGUE_KEYS } from "@/lib/sports";
import { marketName, orderOutcomes, outcomeLabel } from "@/lib/markets";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useApp } from "@/lib/store";
import { MEMBERSHIP_PLANS } from "@/lib/vip";
import { cn } from "@/lib/utils";
import { useIsAdmin } from "@/lib/use-is-admin";
import { Button } from "@/components/ui/button";
import { withdrawalActions } from "@/lib/withdrawal-actions";

export const Route = createFileRoute("/admin")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Panel de administración | VIPBET" },
      {
        name: "description",
        content:
          "Panel interno de VIPBET para gestionar usuarios, depósitos pendientes y el estado del acceso VIP.",
      },
      { property: "og:title", content: "Panel de administración | VIPBET" },
      { property: "og:description", content: "Gestión de usuarios y depósitos VIPBET." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminPage,
});

const fmtDate = (v?: string | null) =>
  v
    ? new Date(v).toLocaleString("es", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

function AdminPage() {
  const { user, authReady } = useApp();
  const [tab, setTab] = useState<"users" | "deposits" | "withdrawals" | "picks" | "kyc">(
    "deposits",
  );
  const [openUser, setOpenUser] = useState<string | null>(null);

  const { data: isAdmin, isLoading: checking, error: adminError } = useIsAdmin(user?.id);

  if (!authReady || checking)
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="size-6 animate-spin text-gold" />
      </div>
    );

  if (!isAdmin)
    return (
      <div className="px-4 py-24 text-center">
        <p className="font-display text-sm font-bold">ACCESO RESTRINGIDO</p>
        <p className="mt-2 text-sm text-muted-foreground">
          {adminError
            ? "No se pudo verificar el acceso. Cierra sesión, vuelve a entrar e inténtalo de nuevo."
            : "Esta sección es exclusiva del equipo de administración."}
        </p>
        <Link to="/" className="mt-4 inline-block text-xs text-gold underline">
          Volver al inicio
        </Link>
      </div>
    );

  return (
    <div className="px-3 pb-6 pt-3">
      <div className="surface-card flex items-center gap-3 rounded-xl border border-gold/50 p-3">
        <span className="gold-gradient flex size-10 items-center justify-center rounded-lg text-primary-foreground">
          <ShieldCheck className="size-5" />
        </span>
        <div>
          <p className="font-display text-sm font-bold">PANEL DE ADMINISTRACIÓN</p>
          <p className="text-[11px] text-muted-foreground">{user?.email}</p>
        </div>
      </div>

      <div className="mt-3 flex gap-2">
        {(["deposits", "withdrawals", "users", "picks", "kyc"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              "flex-1 rounded-lg border border-border py-2 text-[10px] font-bold",
              tab === t ? "gold-gradient text-primary-foreground" : "text-muted-foreground",
            )}
          >
            {t === "deposits"
              ? "DEPÓSITOS"
              : t === "withdrawals"
                ? "RETIROS"
                : t === "users"
                  ? "USUARIOS"
                  : t === "kyc"
                    ? "KYC"
                    : "PRONÓSTICOS"}
          </button>
        ))}
      </div>

      {tab === "deposits" && <Deposits />}
      {tab === "withdrawals" && <Withdrawals />}
      {tab === "users" && <Users onOpen={setOpenUser} />}
      {tab === "picks" && <Picks />}
      {tab === "kyc" && <KycInbox />}

      <UserDialog userId={openUser} onClose={() => setOpenUser(null)} />
    </div>
  );
}

function Withdrawals() {
  const {
    data: rows = [],
    refetch,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["admin-withdrawals"],
    queryFn: () => adminListWithdrawals(),
    refetchInterval: 60_000,
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  async function decide(id: string, approve: boolean) {
    setBusy(id);
    try {
      await adminDecideWithdrawal({ data: { id, approve, note: notes[id]?.trim() || "" } });
      toast.success(approve ? "Retiro marcado como pagado" : "Retiro rechazado y reembolsado");
      await refetch();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo procesar");
    } finally {
      setBusy(null);
    }
  }

  async function remove(id: string) {
    setBusy(id);
    try {
      await adminDeleteWithdrawal({ data: { id } });
      toast.success("Solicitud eliminada");
      await refetch();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo eliminar");
    } finally {
      setBusy(null);
    }
  }

  if (isLoading)
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="size-5 animate-spin text-gold" />
      </div>
    );

  if (error)
    return (
      <div className="surface-card mt-3 rounded-xl px-3 py-8 text-center">
        <p className="text-sm font-semibold text-live">No se pudieron cargar los retiros.</p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-3 text-xs font-bold text-gold underline"
        >
          INTENTAR DE NUEVO
        </button>
      </div>
    );

  return (
    <div className="mt-3 space-y-2">
      {rows.length === 0 && (
        <p className="surface-card rounded-xl px-3 py-8 text-center text-sm text-muted-foreground">
          Sin solicitudes de retiro.
        </p>
      )}
      {rows.map((r) => (
        <div key={r.id} className="surface-card rounded-xl p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="flex items-center gap-1 font-display text-base font-bold text-gold">
                <Banknote className="size-4" /> {Number(r.amount).toFixed(2)}
              </p>
              <p className="text-[11px] text-muted-foreground">
                ≈ {Number(r.amount_usd).toFixed(2)} USD · {fmtDate(r.created_at)}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                {r.bank} · {r.account_number}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                Titular: {r.account_holder}
                {r.doc_id ? ` · ${r.doc_id}` : ""}
              </p>
              <p className="truncate text-[11px] font-semibold text-foreground">{r.user_name}</p>
              <p className="truncate text-[11px] text-muted-foreground">{r.user_email}</p>
            </div>
            <span
              className={cn(
                "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold",
                (r.status === "pendiente" || r.status === "procesando") && "bg-pending/15 text-pending",
                r.status === "pagada" && "bg-success/15 text-success",
                (r.status === "cancelada" || r.status === "rechazada") &&
                  "bg-live/15 text-live",
              )}
            >
              {r.status === "pagada"
                ? "COMPLETADO"
                : r.status === "rechazada"
                  ? "RECHAZADO"
                  : r.status === "cancelada"
                    ? "CANCELADO"
                    : r.status === "procesando"
                      ? "PROCESANDO"
                      : r.status === "pendiente"
                        ? "PENDIENTE"
                        : r.status.toUpperCase()}
            </span>
          </div>
          {r.status === "pendiente" && (
            <textarea
              value={notes[r.id] ?? ""}
              onChange={(e) => setNotes((n) => ({ ...n, [r.id]: e.target.value }))}
              placeholder="Nota para el usuario (opcional)"
              maxLength={500}
              rows={2}
              className="mt-2 w-full rounded-md border border-border bg-elevated px-3 py-2 text-xs outline-none focus:border-gold"
            />
          )}
          {r.status !== "pendiente" && r.admin_note && (
            <p className="mt-2 text-[11px] text-muted-foreground">Nota: {r.admin_note}</p>
          )}
          {withdrawalActions(r.status).visible && (
            <div className="mt-2 flex gap-2">
              <Button
                size="sm"
                disabled={busy !== null || !withdrawalActions(r.status).enabled}
                onClick={() => decide(r.id, true)}
                className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-success py-2 text-xs font-bold text-success-foreground disabled:opacity-60"
              >
                {busy === r.id ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} APROBAR
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={busy !== null || !withdrawalActions(r.status).enabled}
                onClick={() => decide(r.id, false)}
                className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-live/60 py-2 text-xs font-bold text-live disabled:opacity-60"
              >
                <X className="size-4" /> CANCELAR
              </Button>
            </div>
          )}
          {withdrawalActions(r.status).processing && (
            <p className="mt-2 text-xs text-pending">En procesamiento. Las acciones estarán disponibles cuando el retiro pase a pendiente de revisión.</p>
          )}
          <button
            disabled={busy === r.id}
            onClick={() => remove(r.id)}
            className="mt-2 flex w-full items-center justify-center gap-1 rounded-lg border border-border py-2 text-xs font-bold text-muted-foreground disabled:opacity-60"
          >
            <Trash2 className="size-4" /> OCULTAR SOLICITUD
          </button>
        </div>
      ))}
    </div>
  );
}

function Deposits() {
  const {
    data: rows = [],
    refetch,
    isLoading,
  } = useQuery({
    queryKey: ["admin-deposits"],
    queryFn: () => adminListDeposits(),
    refetchInterval: 60_000,
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [amounts, setAmounts] = useState<Record<string, number>>({});

  async function decide(id: string, approve: boolean, fallback: number) {
    setBusy(id);
    try {
      await adminDecideDeposit({
        data: { id, approve, amount: amounts[id] ?? fallback },
      });
      toast.success(approve ? "Depósito aprobado y acreditado" : "Depósito cancelado");
      await refetch();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo procesar");
    } finally {
      setBusy(null);
    }
  }

  async function remove(id: string) {
    setBusy(id);
    try {
      await adminDeleteDeposit({ data: { id } });
      toast.success("Solicitud ocultada del panel");
      await refetch();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo ocultar");
    } finally {
      setBusy(null);
    }
  }

  if (isLoading)
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="size-5 animate-spin text-gold" />
      </div>
    );

  return (
    <div className="mt-3 space-y-2">
      {rows.length === 0 && (
        <p className="surface-card rounded-xl px-3 py-8 text-center text-sm text-muted-foreground">
          Sin solicitudes de depósito.
        </p>
      )}
      {rows.map((r) => (
        <div key={r.id} className="surface-card rounded-xl p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-display text-base font-bold text-gold">
                {Number(r.amount).toFixed(2)} {r.user_currency}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                {r.method} · {fmtDate(r.created_at)}
              </p>
              <p className="truncate text-[11px] font-semibold text-foreground">{r.user_name}</p>
              <p className="truncate text-[11px] text-muted-foreground">{r.user_email}</p>
            </div>
            <span
              className={cn(
                "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold",
                r.status === "pendiente" && "bg-pending text-background",
                r.status === "aprobada" && "bg-success text-success-foreground",
                (r.status === "cancelada" || r.status === "rechazada") &&
                  "bg-live text-destructive-foreground",
              )}
            >
              {r.status === "aprobada"
                ? "COMPLETADO"
                : r.status === "rechazada"
                  ? "RECHAZADO"
                  : r.status === "cancelada"
                    ? "CANCELADO"
                    : "PENDIENTE"}
            </span>
          </div>
          {r.status === "pendiente" && (
            <>
              <p className="mt-2 text-[11px] text-muted-foreground">
                Expira automáticamente: {fmtDate(r.expires_at)}
              </p>
              <div className="mt-2 flex items-center gap-2">
                <input
                  type="number"
                  defaultValue={Number(r.amount)}
                  onChange={(e) => setAmounts((p) => ({ ...p, [r.id]: Number(e.target.value) }))}
                  className="w-24 rounded-md border border-border bg-elevated px-2 py-2 text-sm outline-none focus:border-gold"
                />
                <button
                  disabled={busy === r.id}
                  onClick={() => decide(r.id, true, Number(r.amount))}
                  className="flex flex-1 items-center justify-center gap-1 rounded-md bg-success py-2 text-xs font-bold text-success-foreground disabled:opacity-60"
                >
                  <Check className="size-4" /> APROBAR
                </button>
                <button
                  disabled={busy === r.id}
                  onClick={() => decide(r.id, false, Number(r.amount))}
                  className="flex flex-1 items-center justify-center gap-1 rounded-md border border-live/60 py-2 text-xs font-bold text-live disabled:opacity-60"
                >
                  <X className="size-4" /> CANCELAR
                </button>
              </div>
            </>
          )}
          <button
            disabled={busy === r.id}
            onClick={() => remove(r.id)}
            className="mt-2 flex w-full items-center justify-center gap-1 rounded-lg border border-border py-2 text-xs font-bold text-muted-foreground disabled:opacity-60"
          >
            <Trash2 className="size-4" /> ELIMINAR SOLICITUD
          </button>
        </div>
      ))}
    </div>
  );
}

function Users({ onOpen }: { onOpen: (id: string) => void }) {
  const [filter, setFilter] = useState<"todos" | "activos" | "pendientes">("todos");
  const [search, setSearch] = useState("");
  const {
    data: rows = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: ["admin-users"],
    queryFn: () => adminListUsers(),
  });

  if (isLoading)
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="size-5 animate-spin text-gold" />
      </div>
    );

  if (error)
    return (
      <p className="surface-card mt-3 rounded-xl px-3 py-8 text-center text-sm text-live">
        {error instanceof Error ? error.message : "No se pudieron cargar los usuarios."}
      </p>
    );

  const isActive = (u: { membership_status: string; membership_expires_at: string | null }) =>
    u.membership_status === "activa" &&
    (!u.membership_expires_at || new Date(u.membership_expires_at).getTime() > Date.now());

  // Búsqueda insensible a mayúsculas, tildes y espacios por correo, nombre y teléfono.
  const norm = (v: string | null | undefined) =>
    (v ?? "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim();
  const q = norm(search);
  const matches = (u: (typeof rows)[number]) => {
    if (!q) return true;
    const haystack = norm(
      [
        u.email,
        u.first_name,
        u.middle_name,
        u.last_name,
        u.display_name,
        u.phone,
        [u.first_name, u.last_name].filter(Boolean).join(" "),
      ]
        .filter(Boolean)
        .join(" "),
    );
    return q
      .split(/\s+/)
      .every((term) => haystack.includes(term));
  };

  const list = rows.filter(
    (u) =>
      matches(u) && (filter === "todos" ? true : filter === "activos" ? isActive(u) : !isActive(u)),
  );

  return (
    <div className="mt-3">
      <div className="flex gap-2">
        {(["todos", "activos", "pendientes"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={cn(
              "flex-1 rounded-lg border border-border py-1.5 text-[11px] font-bold uppercase",
              filter === f ? "border-gold text-gold" : "text-muted-foreground",
            )}
          >
            {f} (
            {f === "todos"
              ? rows.length
              : rows.filter((u) => (f === "activos" ? isActive(u) : !isActive(u))).length}
            )
          </button>
        ))}
      </div>

      <div className="relative mt-2">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar correo, nombre o teléfono..."
          className="h-10 w-full rounded-lg border border-border bg-elevated pl-9 pr-8 text-sm placeholder:text-muted-foreground focus-visible:border-gold focus-visible:outline-none"
        />
        {search && (
          <button
            onClick={() => setSearch("")}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:text-foreground"
            aria-label="Limpiar búsqueda"
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>

      <div className="surface-card mt-2 divide-y divide-border rounded-xl">
        {list.length === 0 && (
          <p className="px-3 py-8 text-center text-sm text-muted-foreground">
            {q ? "Ningún usuario coincide con la búsqueda." : "Sin usuarios."}
          </p>
        )}
        {list.map((u) => (
          <button
            key={u.id}
            onClick={() => onOpen(u.id)}
            className="flex w-full items-center gap-3 px-3 py-3 text-left"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">
                {[u.first_name, u.last_name].filter(Boolean).join(" ") ||
                  u.display_name ||
                  "Usuario"}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">{u.email ?? u.id}</p>
              <div className="mt-1 flex flex-wrap gap-1">
                <StatusPill
                  ok={isActive(u)}
                  label={isActive(u) ? "MEMBRESÍA ACTIVA" : "MEMBRESÍA PENDIENTE"}
                />
                {u.insurance_status === "activa" && <StatusPill ok label="SEGURO ACTIVO" />}
                {u.vip_maintenance && <StatusPill ok={false} label="VIP MANT." />}
              </div>
            </div>
            <span className="shrink-0 font-display text-sm font-bold text-gold">
              {Number(u.balance).toFixed(2)}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function StatusPill({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 text-[9px] font-bold",
        ok ? "bg-success text-success-foreground" : "bg-live/20 text-live",
      )}
    >
      {label}
    </span>
  );
}

type Leg = PickLegInput & { key: string };

function Picks() {
  const {
    data: rows = [],
    refetch,
    isLoading,
  } = useQuery({
    queryKey: ["admin-picks"],
    queryFn: () => adminListPicks(),
  });
  const { data: events = [], isFetching: loadingEvents } = useQuery({
    queryKey: ["admin-events"],
    queryFn: () => getOddsMulti({ data: { sportKeys: ALL_LEAGUE_KEYS, limit: 400 } }),
    staleTime: 5 * 60_000,
  });

  const [q, setQ] = useState("");
  const [openEvent, setOpenEvent] = useState<string | null>(null);
  const [legs, setLegs] = useState<Leg[]>([]);
  const [minStakeUsd, setMinStakeUsd] = useState(30);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const term = q.trim().toLowerCase();
  const results = term
    ? events
        .filter((e) => `${e.home} ${e.away} ${e.league}`.toLowerCase().includes(term))
        .slice(0, 12)
    : [];

  const addLeg = (e: NormalizedEvent, marketKey: string, o: Outcome, outcomes: Outcome[]) => {
    const key = `${e.id}-${marketKey}-${o.name}-${o.point ?? ""}`;
    setLegs((p) =>
      p.some((l) => l.key === key)
        ? p.filter((l) => l.key !== key)
        : [
            ...p.filter((l) => !(l.eventId === e.id && l.marketKey === marketKey)),
            {
              key,
              eventId: e.id,
              sportKey: e.sportKey,
              league: e.league,
              match: `${e.home} vs ${e.away}`,
              market: marketName(marketKey),
              marketKey,
              pick: o.name,
              point: o.point ?? null,
              odds: o.price,
              marketOutcomes: outcomes.map((outcome) => ({
                name: outcome.name,
                price: outcome.price,
                point: outcome.point ?? null,
              })),
              commenceTime: e.commenceTime,
            },
          ],
    );
  };

  async function create() {
    setBusy(true);
    try {
      await adminCreatePick({
        data: {
          legs: legs.map(({ key: _k, ...l }) => l),
          minStakeUsd: Number(minStakeUsd),
          note: note,
        },
      });
      toast.success("Pronóstico enviado a las cuentas en mantenimiento");
      setLegs([]);
      setNote("");
      setQ("");
      setOpenEvent(null);
      await refetch();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo publicar");
    } finally {
      setBusy(false);
    }
  }

  const groups = Object.values(
    rows.reduce<Record<string, typeof rows>>((acc, r) => {
      const g = (r as { group_id?: string }).group_id ?? r.id;
      (acc[g] ??= []).push(r);
      return acc;
    }, {}),
  );

  const comboOdds = legs.reduce((a, l) => a * l.odds, 1);

  return (
    <div className="mt-3 space-y-3">
      <div className="surface-card space-y-3 rounded-xl p-3">
        <p className="font-display text-sm font-bold">NUEVO PRONÓSTICO VIP</p>
        <p className="text-[11px] text-muted-foreground">
          Busca los partidos de la app, elige el mercado y la selección. El usuario solo verá el
          tipo de apuesta; el pronóstico y la cuota permanecen ocultos hasta que se juegue.
        </p>

        <label className="block">
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
            Buscar equipo o liga
          </span>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Ej. Real Madrid"
            className="mt-0.5 w-full rounded-md border border-border bg-elevated px-2 py-2 text-sm outline-none focus:border-gold"
          />
        </label>
        {loadingEvents && !events.length && (
          <p className="text-[11px] text-muted-foreground">Cargando partidos…</p>
        )}
        {term && results.length === 0 && !loadingEvents && (
          <p className="text-[11px] text-muted-foreground">Sin partidos para “{q}”.</p>
        )}

        <div className="space-y-2">
          {results.map((e) => {
            const open = openEvent === e.id;
            const entries = Object.entries(e.markets) as [string, Outcome[]][];
            return (
              <div key={e.id} className="rounded-lg border border-border">
                <button
                  onClick={() => setOpenEvent(open ? null : e.id)}
                  className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[10px] text-muted-foreground">
                      {e.league}
                    </span>
                    <span className="block truncate text-sm font-semibold">
                      {e.home} vs {e.away}
                    </span>
                  </span>
                  <span className="shrink-0 text-[10px] text-gold">{entries.length} mercados</span>
                </button>
                {open && (
                  <div className="space-y-2 border-t border-border px-3 py-2">
                    {entries.length === 0 && (
                      <p className="text-[11px] text-muted-foreground">
                        Cuotas aún no disponibles para este partido.
                      </p>
                    )}
                    {entries.map(([mk, outs]) => (
                      <div key={mk}>
                        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                          {marketName(mk)}
                        </p>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {orderOutcomes(outs, e).map((o) => {
                            const key = `${e.id}-${mk}-${o.name}-${o.point ?? ""}`;
                            const on = legs.some((l) => l.key === key);
                            return (
                              <button
                                key={key}
                                onClick={() => addLeg(e, mk, o, outs)}
                                className={cn(
                                  "rounded-md border px-2 py-1 text-[11px] font-semibold",
                                  on
                                    ? "border-gold bg-gold/15 text-gold"
                                    : "border-border text-foreground",
                                )}
                              >
                                {outcomeLabel(mk, o, e)} · {o.price.toFixed(2)}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {legs.length > 0 && (
          <div className="rounded-xl border border-gold/50 bg-elevated/40">
            <div className="border-b border-border px-3 py-3 text-center">
              <Ticket className="mx-auto size-8 text-gold" />
              <p className="mt-1 font-display text-base font-bold text-gold">BOLETO VIP</p>
              <p className="text-[11px] text-muted-foreground">
                Vista previa como la verá el boleto del usuario
              </p>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div>
                  <p className="text-[10px] uppercase text-muted-foreground">Tipo</p>
                  <p className="text-sm font-bold">
                    {legs.length > 1 ? `Combi ${legs.length}` : "Simple"}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-muted-foreground">Cuota</p>
                  <p className="text-sm font-bold">{comboOdds.toFixed(2)}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-muted-foreground">Monto fijo</p>
                  <p className="text-sm font-bold text-gold">{Number(minStakeUsd) || 0} USD</p>
                </div>
              </div>
            </div>
            <div className="divide-y divide-border">
              {legs.map((l) => (
                <div key={l.key} className="flex items-start justify-between gap-2 px-3 py-3">
                  <div className="min-w-0">
                    <p className="text-[11px] text-muted-foreground">{l.league}</p>
                    <p className="truncate text-sm font-medium">{l.match}</p>
                    <p className="text-xs text-gold">
                      {l.market}: {l.pick}
                      {l.point !== null && l.point !== undefined ? ` ${l.point}` : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-sm font-bold text-gold">{l.odds.toFixed(2)}</span>
                    <button
                      onClick={() => setLegs((p) => p.filter((x) => x.key !== l.key))}
                      className="text-muted-foreground"
                      aria-label="Quitar"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <p className="border-t border-border px-3 py-2 text-[10px] text-muted-foreground">
              El usuario en mantenimiento verá solo el tipo de mercado; pronóstico y cuotas se
              revelan al liquidarse el partido.
            </p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
              Monto fijo (USD)
            </span>
            <input
              type="number"
              value={minStakeUsd}
              onChange={(e) => setMinStakeUsd(Number(e.target.value))}
              className="mt-0.5 w-full rounded-md border border-border bg-elevated px-2 py-2 text-sm outline-none focus:border-gold"
            />
          </label>
          <label className="block">
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Nota</span>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="mt-0.5 w-full rounded-md border border-border bg-elevated px-2 py-2 text-sm outline-none focus:border-gold"
            />
          </label>
        </div>

        <button
          disabled={busy || legs.length === 0}
          onClick={create}
          className="gold-gradient flex w-full items-center justify-center gap-2 rounded-lg py-2.5 font-display text-sm font-bold text-primary-foreground disabled:opacity-60"
        >
          <Crown className="size-4" /> PUBLICAR PRONÓSTICO
        </button>
      </div>

      {isLoading && <Loader2 className="mx-auto size-5 animate-spin text-gold" />}
      {groups.map((g) => {
        const head = g[0]!;
        const groupId = (head as { group_id?: string }).group_id ?? head.id;
        const odds = g.reduce((a, r) => a * Number(r.odds), 1);
        return (
          <div
            key={groupId}
            className="surface-card overflow-hidden rounded-xl border border-gold/40"
          >
            <div className="flex items-start justify-between gap-2 border-b border-border px-3 py-2">
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-gold">
                  {g.length > 1 ? `COMBINADA DE ${g.length}` : "BOLETO SIMPLE"}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Cuota total {odds.toFixed(2)} · monto fijo {Number(head.min_stake_usd)} USD
                </p>
              </div>
              <div className="flex shrink-0 flex-col gap-1">
                <button
                  onClick={async () => {
                    await adminSetPickActive({ data: { groupId, active: !head.active } });
                    await refetch();
                  }}
                  className={cn(
                    "rounded-md px-2 py-1 text-[10px] font-bold",
                    head.active
                      ? "bg-success text-success-foreground"
                      : "border border-border text-muted-foreground",
                  )}
                >
                  {head.active ? "ACTIVO" : "OCULTO"}
                </button>
                <button
                  onClick={async () => {
                    await adminDeletePick({ data: { groupId } });
                    await refetch();
                  }}
                  className="rounded-md border border-live/60 px-2 py-1 text-[10px] font-bold text-live"
                >
                  BORRAR
                </button>
              </div>
            </div>
            <div className="divide-y divide-border">
              {g.map((r) => (
                <div key={r.id} className="flex items-start justify-between gap-2 px-3 py-2">
                  <div className="min-w-0">
                    <p className="text-[11px] text-muted-foreground">{r.league || "VIP"}</p>
                    <p className="truncate text-sm font-medium">{r.match_name}</p>
                    <p className="text-xs text-gold">
                      {r.market}: {r.pick}
                      {r.point !== null && r.point !== undefined ? ` ${r.point}` : ""}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-bold text-gold">
                    {Number(r.odds).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
            {head.note && (
              <p className="border-t border-border px-3 py-2 text-[11px] text-muted-foreground">
                {head.note}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}

function UserDialog({ userId, onClose }: { userId: string | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin-user", userId],
    enabled: !!userId,
    queryFn: () => {
      if (!userId) throw new Error("Selecciona un usuario");
      return adminGetUser({ data: { userId } });
    },
    refetchInterval: 60_000,
  });
  const [busy, setBusy] = useState(false);
  const p = data?.profile;

  const membershipActive =
    p?.membership_status === "activa" &&
    (!p?.membership_expires_at || new Date(p.membership_expires_at).getTime() > Date.now());
  const insuranceActive =
    p?.insurance_status === "activa" &&
    (!p?.insurance_expires_at || new Date(p.insurance_expires_at).getTime() > Date.now());

  async function activate(plan: string) {
    if (!p) return;
    setBusy(true);
    try {
      await adminActivateMembership({ data: { userId: p.id, plan } });
      toast.success("Membresía activada");
      await refetch();
      await queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo activar");
    } finally {
      setBusy(false);
    }
  }

  async function removeUser() {
    if (!p) return;
    if (!confirm("¿Eliminar esta cuenta de forma permanente? No se puede deshacer.")) return;
    setBusy(true);
    try {
      await adminDeleteUser({ data: { userId: p.id } });
      toast.success("Cuenta eliminada permanentemente");
      await queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo eliminar");
    } finally {
      setBusy(false);
    }
  }

  async function toggleFee() {
    if (!p) return;
    const cleared = !(p as { processing_fee_cleared?: boolean }).processing_fee_cleared;
    setBusy(true);
    try {
      await adminSetProcessingFeeCleared({ data: { userId: p.id, cleared } });
      toast.success(cleared ? "Tarifa de procesamiento liquidada" : "Tarifa marcada como pendiente");
      await refetch();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo actualizar");
    } finally {
      setBusy(false);
    }
  }

  async function toggleMaintenance() {
    if (!p) return;
    setBusy(true);
    try {
      await adminSetVipMaintenance({ data: { userId: p.id, on: !p.vip_maintenance } });
      toast.success(!p.vip_maintenance ? "VIP en mantenimiento" : "VIP restablecido");
      await refetch();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo actualizar");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={!!userId} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[85vh] max-w-[94vw] overflow-y-auto rounded-2xl border-gold/50">
        <DialogHeader>
          <DialogTitle className="font-display tracking-wide">FICHA DEL USUARIO</DialogTitle>
        </DialogHeader>
        {isLoading && <Loader2 className="mx-auto size-5 animate-spin text-gold" />}
        {error && <p role="alert" className="text-sm text-destructive">{error.message}</p>}
        {p && (
          <div className="space-y-3 text-left">
            <div className="grid grid-cols-2 gap-2">
              <Row label="Nombre" value={p.first_name ?? "—"} />
              <Row label="Segundo nombre" value={p.middle_name ?? "—"} />
              <Row label="Apellido" value={p.last_name ?? "—"} />
              <Row label="Correo" value={p.email ?? "—"} />
              <Row label="Teléfono" value={p.phone ?? "—"} />
              <Row label="Nacimiento" value={p.date_of_birth ?? "—"} />
              <Row label="País" value={p.country ?? "—"} />
              <Row label="Moneda" value={p.currency} />
              <Row label="Saldo" value={Number(p.balance).toFixed(2)} />
              <Row label="Bono" value={Number(p.bonus).toFixed(2)} />
              <Row
                label="Bono por liberar"
                value={Number(
                  (p as { bonus_locked?: number }).bonus_locked ?? 0,
                ).toFixed(2)}
              />
              <Row label="Membresía" value={`${p.membership_plan} · ${p.membership_status}`} />
              <Row label="Vence" value={fmtDate(p.membership_expires_at)} />
              <Row label="Seguro" value={p.insurance_status} />
              <Row label="Código VAT" value={p.vat_code ?? "—"} />
              <Row label="Código COT" value={p.cot_code ?? "—"} />
              <Row label="Registro" value={fmtDate(p.created_at)} />
            </div>

            <VatSetter userId={p.id} current={p.vat_code ?? ""} onSaved={() => void refetch()} />
            <CotSetter userId={p.id} current={p.cot_code ?? ""} onSaved={() => void refetch()} />

            <CreditUser
              userId={p.id}
              currency={p.currency}
              onDone={async () => {
                await refetch();
                await queryClient.invalidateQueries({ queryKey: ["admin-users"] });
                await queryClient.invalidateQueries({ queryKey: ["admin-deposits"] });
              }}
            />

            <div className="flex flex-wrap gap-1">
              <StatusPill
                ok={membershipActive}
                label={membershipActive ? "MEMBRESÍA ACTIVA" : "MEMBRESÍA PENDIENTE"}
              />
              <StatusPill
                ok={insuranceActive}
                label={insuranceActive ? "SEGURO ACTIVO" : "SIN SEGURO"}
              />
              {p.vip_maintenance && <StatusPill ok={false} label="VIP EN MANTENIMIENTO" />}
            </div>

            {!membershipActive && (
              <div>
                <p className="font-display text-xs font-bold">ACTIVAR MEMBRESÍA</p>
                <div className="mt-1 flex gap-1">
                  {MEMBERSHIP_PLANS.map((pl) => (
                    <button
                      key={pl.key}
                      disabled={busy}
                      onClick={() => activate(pl.key)}
                      className="flex-1 rounded-md border border-gold/60 py-2 text-[11px] font-bold text-gold disabled:opacity-60"
                    >
                      {pl.label.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <button
              disabled={busy}
              onClick={toggleFee}
              className={cn(
                "flex h-11 w-full items-center justify-center gap-2 rounded-xl font-display text-sm font-bold disabled:opacity-60",
                (p as { processing_fee_cleared?: boolean }).processing_fee_cleared
                  ? "bg-success text-success-foreground"
                  : "border border-gold/60 text-gold",
              )}
            >
              {(p as { processing_fee_cleared?: boolean }).processing_fee_cleared
                ? "TARIFA DE PROCESAMIENTO LIQUIDADA ✓"
                : "MARCAR TARIFA DE PROCESAMIENTO LIQUIDADA"}
            </button>

            <button
              disabled={busy}
              onClick={toggleMaintenance}
              className={cn(
                "flex h-11 w-full items-center justify-center gap-2 rounded-xl font-display text-sm font-bold disabled:opacity-60",
                p.vip_maintenance
                  ? "bg-success text-success-foreground"
                  : "border border-live/60 text-live",
              )}
            >
              <Wrench className="size-4" />
              {p.vip_maintenance ? "QUITAR MANTENIMIENTO VIP" : "VIP EN MANTENIMIENTO"}
            </button>

            <button
              disabled={busy}
              onClick={removeUser}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-live font-display text-sm font-bold text-primary-foreground disabled:opacity-60"
            >
              <Trash2 className="size-4" /> ELIMINAR CUENTA PERMANENTEMENTE
            </button>

            <div>
              <p className="font-display text-xs font-bold">DEPÓSITOS</p>
              <div className="mt-1 divide-y divide-border rounded-lg border border-border">
                {data.deposits.length === 0 && (
                  <p className="px-2 py-3 text-center text-[11px] text-muted-foreground">
                    Sin depósitos.
                  </p>
                )}
                {data.deposits.map((d) => (
                  <div key={d.id} className="flex justify-between px-2 py-2 text-[11px]">
                    <span>{fmtDate(d.created_at)}</span>
                    <span className="font-bold">
                      {Number(d.amount).toFixed(2)} · {d.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <p className="font-display text-xs font-bold">ÚLTIMAS APUESTAS</p>
              <div className="mt-1 divide-y divide-border rounded-lg border border-border">
                {data.bets.length === 0 && (
                  <p className="px-2 py-3 text-center text-[11px] text-muted-foreground">
                    Sin apuestas.
                  </p>
                )}
                {data.bets.map((b) => (
                  <div key={b.id} className="space-y-2 px-2 py-3 text-[11px]">
                    <div className="flex flex-wrap justify-between gap-2">
                      <span className="font-bold">{b.code}</span>
                      <span>{fmtDate(b.created_at)} · {b.status}</span>
                    </div>
                    {b.bet_selections.map((selection, index) => (
                      <div key={`${b.id}-${index}`}>
                        <p className="font-medium">{selection.match_name}</p>
                        <p className="text-muted-foreground">{selection.market}: {selection.pick} · {Number(selection.odds).toFixed(2)} · {selection.result}</p>
                      </div>
                    ))}
                    <div className="flex flex-wrap justify-between gap-2 font-bold">
                      <span>Monto: {Number(b.stake).toFixed(2)} {p.currency}{Number(b.bonus_used) > 0 ? " · Bono" : ""}</span>
                      <span>Cuota: {Number(b.total_odds).toFixed(2)}</span>
                      <span>Pago: {Number(b.payout).toFixed(2)} {p.currency}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function CreditUser({
  userId,
  currency,
  onDone,
}: {
  userId: string;
  currency: string;
  onDone: () => void | Promise<void>;
}) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function credit() {
    const value = Number(amount.replace(",", "."));
    if (!(value > 0)) {
      toast.error("Ingresa un monto válido");
      return;
    }
    setBusy(true);
    try {
      await adminCreditUser({ data: { userId, amount: value, ...(note.trim() ? { note } : {}) } });
      toast.success(`Saldo acreditado: ${value.toFixed(2)} ${currency}`);
      setAmount("");
      setNote("");
      await onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo acreditar");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-lg border border-gold/50 p-2">
      <p className="font-display text-xs font-bold text-gold">ACREDITAR SALDO ({currency})</p>
      <div className="mt-1 flex gap-2">
        <input
          value={amount}
          inputMode="decimal"
          onChange={(e) => setAmount(e.target.value)}
          placeholder={`Monto en ${currency}`}
          className="flex-1 rounded-lg border border-border bg-elevated px-3 py-2 text-xs font-bold outline-none"
        />
        <button
          disabled={busy}
          onClick={() => void credit()}
          className="rounded-lg bg-gold px-3 py-2 font-display text-[11px] font-bold text-primary-foreground disabled:opacity-60"
        >
          {busy ? "..." : "ACREDITAR"}
        </button>
      </div>
      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Nota (opcional)"
        className="mt-2 w-full rounded-lg border border-border bg-elevated px-3 py-2 text-xs outline-none"
      />
    </div>
  );
}


function VatSetter({
  userId,
  current,
  onSaved,
}: {
  userId: string;
  current: string;
  onSaved: () => void;
}) {
  const [code, setCode] = useState(current);
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!code.trim()) {
      toast.error("Ingresa un código VAT");
      return;
    }
    setBusy(true);
    try {
      await adminSetVat({ data: { userId, code } });
      toast.success("Código VAT actualizado");
      onSaved();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo guardar");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <p className="font-display text-xs font-bold">CÓDIGO VAT DEL USUARIO</p>
      <div className="mt-1 flex gap-2">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="EJ. VAT-4821-CO"
          className="flex-1 rounded-lg border border-border bg-elevated px-3 py-2 text-xs font-bold tracking-widest outline-none"
        />
        <button
          disabled={busy}
          onClick={save}
          className="gold-gradient rounded-lg px-4 text-xs font-bold text-primary-foreground disabled:opacity-60"
        >
          GUARDAR
        </button>
      </div>
      <p className="mt-1 text-[10px] text-muted-foreground">
        Solo este código validará los retiros de esta cuenta.
      </p>
    </div>
  );
}

function CotSetter({
  userId,
  current,
  onSaved,
}: {
  userId: string;
  current: string;
  onSaved: () => void;
}) {
  const [busy, setBusy] = useState(false);

  async function generate() {
    setBusy(true);
    try {
      const result = await adminGenerateCot({ data: { userId } });
      toast.success(`Código COT generado: ${result.code}`);
      onSaved();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo generar el código COT");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <p className="font-display text-xs font-bold">CÓDIGO COT DEL USUARIO</p>
      <div className="mt-1 flex items-center gap-2">
        <div className="min-w-0 flex-1 rounded-lg border border-border bg-elevated px-3 py-2 text-xs font-bold tracking-widest">
          {current || "NO GENERADO"}
        </div>
        <button
          disabled={busy}
          onClick={generate}
          className="gold-gradient rounded-lg px-3 py-2 text-xs font-bold text-primary-foreground disabled:opacity-60"
        >
          {current ? "NUEVO" : "GENERAR"}
        </button>
      </div>
      <p className="mt-1 text-[10px] text-muted-foreground">
        Genera o reemplaza el código que el usuario necesitará para confirmar el retiro.
      </p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-elevated px-2 py-1.5">
      <p className="text-[9px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="truncate text-xs">{value}</p>
    </div>
  );
}

/** Bandeja de verificaciones de identidad pendientes de aprobación. */
function KycInbox() {
  const {
    data: rows = [],
    refetch,
    isLoading,
  } = useQuery({
    queryKey: ["admin-kyc"],
    queryFn: () => adminListKyc(),
    refetchInterval: 60_000,
  });
  const [busy, setBusy] = useState<string | null>(null);

  async function decide(id: string, approve: boolean) {
    setBusy(id);
    try {
      await adminDecideKyc({ data: { id, approve } });
      toast.success(approve ? "Identidad verificada" : "Verificación rechazada");
      await refetch();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo procesar");
    } finally {
      setBusy(null);
    }
  }

  if (isLoading)
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="size-5 animate-spin text-gold" />
      </div>
    );

  return (
    <div className="mt-3 space-y-2">
      {rows.length === 0 && (
        <p className="surface-card rounded-xl px-3 py-8 text-center text-sm text-muted-foreground">
          Sin solicitudes de verificación.
        </p>
      )}
      {rows.map((r) => (
        <div key={r.id} className="surface-card rounded-xl p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="flex items-center gap-1 font-display text-sm font-bold text-gold">
                <BadgeCheck className="size-4" /> {r.full_name}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {r.doc_type} · {r.doc_id}
              </p>
              <p className="text-[11px] text-muted-foreground">{fmtDate(r.created_at)}</p>
              <p className="truncate text-[11px] font-semibold text-foreground">{r.user_name}</p>
              <p className="truncate text-[11px] text-muted-foreground">{r.user_email}</p>
            </div>
            <span
              className={cn(
                "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold",
                r.status === "pendiente" && "bg-gold/20 text-gold",
                r.status === "aprobada" && "bg-success text-success-foreground",
                r.status === "rechazada" && "bg-live/20 text-live",
              )}
            >
              {r.status.toUpperCase()}
            </span>
          </div>
          {r.status === "pendiente" && (
            <div className="mt-3 flex gap-2">
              <button
                disabled={busy === r.id}
                onClick={() => void decide(r.id, true)}
                className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-success py-2 text-xs font-bold text-success-foreground disabled:opacity-60"
              >
                <Check className="size-4" /> APROBAR
              </button>
              <button
                disabled={busy === r.id}
                onClick={() => void decide(r.id, false)}
                className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-live py-2 text-xs font-bold text-live disabled:opacity-60"
              >
                <X className="size-4" /> RECHAZAR
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
