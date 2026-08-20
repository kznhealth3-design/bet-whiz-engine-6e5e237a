import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Crown, Loader2, ShieldCheck, Trash2, Wrench, X } from "lucide-react";
import {
  adminActivateMembership,
  adminCreatePick,
  adminDecideDeposit,
  adminDeletePick,
  adminDeleteUser,
  adminListPicks,
  adminSetPickActive,
  adminGetUser,
  adminListDeposits,
  adminListUsers,
  adminSetVipMaintenance,
  amIAdmin,
} from "@/lib/admin.functions";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useApp } from "@/lib/store";
import { MEMBERSHIP_PLANS } from "@/lib/vip";
import { cn } from "@/lib/utils";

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
  const [tab, setTab] = useState<"users" | "deposits" | "picks">("deposits");
  const [openUser, setOpenUser] = useState<string | null>(null);

  const { data: admin, isLoading: checking } = useQuery({
    queryKey: ["is-admin", user?.id],
    enabled: !!user,
    queryFn: () => amIAdmin(),
  });

  if (!authReady || checking)
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="size-6 animate-spin text-gold" />
      </div>
    );

  if (!admin?.isAdmin)
    return (
      <div className="px-4 py-24 text-center">
        <p className="font-display text-sm font-bold">ACCESO RESTRINGIDO</p>
        <p className="mt-2 text-sm text-muted-foreground">
          Esta sección es exclusiva del equipo de administración.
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
        {(["deposits", "users", "picks"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              "flex-1 rounded-lg border border-border py-2 text-xs font-bold",
              tab === t ? "gold-gradient text-primary-foreground" : "text-muted-foreground",
            )}
          >
            {t === "deposits" ? "DEPÓSITOS" : t === "users" ? "USUARIOS" : "PRONÓSTICOS"}
          </button>
        ))}
      </div>

      {tab === "deposits" && <Deposits />}
      {tab === "users" && <Users onOpen={setOpenUser} />}
      {tab === "picks" && <Picks />}

      <UserDialog userId={openUser} onClose={() => setOpenUser(null)} />
    </div>
  );
}

function Deposits() {
  const { data: rows = [], refetch, isLoading } = useQuery({
    queryKey: ["admin-deposits"],
    queryFn: () => adminListDeposits(),
    refetchInterval: 30_000,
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
                {Number(r.amount).toFixed(2)}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                {r.method} · {fmtDate(r.created_at)}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">ID usuario: {r.user_id}</p>
            </div>
            <span
              className={cn(
                "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold",
                r.status === "pendiente" && "bg-gold/20 text-gold",
                r.status === "aprobada" && "bg-success text-success-foreground",
                r.status === "cancelada" && "bg-live/20 text-live",
              )}
            >
              {r.status.toUpperCase()}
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
                  onChange={(e) =>
                    setAmounts((p) => ({ ...p, [r.id]: Number(e.target.value) }))
                  }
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
        </div>
      ))}
    </div>
  );
}

function Users({ onOpen }: { onOpen: (id: string) => void }) {
  const [filter, setFilter] = useState<"todos" | "activos" | "pendientes">("todos");
  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["admin-users"],
    queryFn: () => adminListUsers(),
  });

  if (isLoading)
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="size-5 animate-spin text-gold" />
      </div>
    );

  const isActive = (u: { membership_status: string; membership_expires_at: string | null }) =>
    u.membership_status === "activa" &&
    (!u.membership_expires_at || new Date(u.membership_expires_at).getTime() > Date.now());

  const list = rows.filter((u) =>
    filter === "todos" ? true : filter === "activos" ? isActive(u) : !isActive(u),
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
            {f} ({f === "todos" ? rows.length : rows.filter((u) => (f === "activos" ? isActive(u) : !isActive(u))).length})
          </button>
        ))}
      </div>

      <div className="surface-card mt-2 divide-y divide-border rounded-xl">
        {list.length === 0 && (
          <p className="px-3 py-8 text-center text-sm text-muted-foreground">Sin usuarios.</p>
        )}
        {list.map((u) => (
          <button
            key={u.id}
            onClick={() => onOpen(u.id)}
            className="flex w-full items-center gap-3 px-3 py-3 text-left"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">
                {[u.first_name, u.last_name].filter(Boolean).join(" ") || u.display_name || "Usuario"}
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

function Picks() {
  const { data: rows = [], refetch, isLoading } = useQuery({
    queryKey: ["admin-picks"],
    queryFn: () => adminListPicks(),
  });
  const [form, setForm] = useState({
    league: "",
    match: "",
    market: "1X2",
    pick: "",
    odds: 1.9,
    minStakeUsd: 30,
    note: "",
    commenceTime: "",
  });
  const [busy, setBusy] = useState(false);

  async function create() {
    setBusy(true);
    try {
      await adminCreatePick({
        data: {
          ...form,
          odds: Number(form.odds),
          minStakeUsd: Number(form.minStakeUsd),
          commenceTime: form.commenceTime ? new Date(form.commenceTime).toISOString() : null,
        },
      });
      toast.success("Pronóstico enviado a las cuentas en mantenimiento");
      setForm({ ...form, match: "", pick: "", note: "" });
      await refetch();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo publicar");
    } finally {
      setBusy(false);
    }
  }

  const field = (k: keyof typeof form, label: string, type = "text") => (
    <label className="block">
      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</span>
      <input
        type={type}
        value={form[k] as string | number}
        onChange={(e) => setForm((p) => ({ ...p, [k]: e.target.value }))}
        className="mt-0.5 w-full rounded-md border border-border bg-elevated px-2 py-2 text-sm outline-none focus:border-gold"
      />
    </label>
  );

  return (
    <div className="mt-3 space-y-3">
      <div className="surface-card space-y-2 rounded-xl p-3">
        <p className="font-display text-sm font-bold">NUEVO PRONÓSTICO VIP</p>
        <p className="text-[11px] text-muted-foreground">
          Solo lo reciben las cuentas con VIP en mantenimiento. El monto mínimo se define en USD y
          se convierte a la moneda de cada usuario.
        </p>
        {field("league", "Liga")}
        {field("match", "Partido (Equipo A vs Equipo B)")}
        <div className="grid grid-cols-2 gap-2">
          {field("market", "Mercado")}
          {field("pick", "Pronóstico")}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {field("odds", "Cuota", "number")}
          {field("minStakeUsd", "Monto mínimo (USD)", "number")}
        </div>
        {field("commenceTime", "Inicio", "datetime-local")}
        {field("note", "Nota para el usuario")}
        <button
          disabled={busy}
          onClick={create}
          className="gold-gradient flex w-full items-center justify-center gap-2 rounded-lg py-2.5 font-display text-sm font-bold text-primary-foreground disabled:opacity-60"
        >
          <Crown className="size-4" /> PUBLICAR PRONÓSTICO
        </button>
      </div>

      {isLoading && <Loader2 className="mx-auto size-5 animate-spin text-gold" />}
      {rows.map((p) => (
        <div key={p.id} className="surface-card rounded-xl p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-[11px] text-muted-foreground">{p.league || "VIP"}</p>
              <p className="truncate text-sm font-semibold">{p.match_name}</p>
              <p className="text-xs text-gold">
                {p.market}: {p.pick} · {Number(p.odds).toFixed(2)}
              </p>
              <p className="text-[11px] text-muted-foreground">
                Mínimo {Number(p.min_stake_usd)} USD
              </p>
            </div>
            <div className="flex shrink-0 flex-col gap-1">
              <button
                onClick={async () => {
                  await adminSetPickActive({ data: { id: p.id, active: !p.active } });
                  await refetch();
                }}
                className={cn(
                  "rounded-md px-2 py-1 text-[10px] font-bold",
                  p.active ? "bg-success text-success-foreground" : "border border-border text-muted-foreground",
                )}
              >
                {p.active ? "ACTIVO" : "OCULTO"}
              </button>
              <button
                onClick={async () => {
                  await adminDeletePick({ data: { id: p.id } });
                  await refetch();
                }}
                className="rounded-md border border-live/60 px-2 py-1 text-[10px] font-bold text-live"
              >
                BORRAR
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function UserDialog({ userId, onClose }: { userId: string | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["admin-user", userId],
    enabled: !!userId,
    queryFn: () => adminGetUser({ data: { userId: userId! } }),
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
              <Row label="Membresía" value={`${p.membership_plan} · ${p.membership_status}`} />
              <Row label="Vence" value={fmtDate(p.membership_expires_at)} />
              <Row label="Seguro" value={p.insurance_status} />
              <Row label="Registro" value={fmtDate(p.created_at)} />
            </div>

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
                  <div key={b.id} className="flex justify-between px-2 py-2 text-[11px]">
                    <span>{b.code}</span>
                    <span className="font-bold">
                      {Number(b.stake).toFixed(2)} · {b.status}
                    </span>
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

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-elevated px-2 py-1.5">
      <p className="text-[9px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="truncate text-xs">{value}</p>
    </div>
  );
}
