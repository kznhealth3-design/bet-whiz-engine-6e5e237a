import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Loader2, ShieldCheck, Wrench, X } from "lucide-react";
import {
  adminDecideDeposit,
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
  const [tab, setTab] = useState<"users" | "deposits">("deposits");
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
        {(["deposits", "users"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              "flex-1 rounded-lg border border-border py-2 text-xs font-bold",
              tab === t ? "gold-gradient text-primary-foreground" : "text-muted-foreground",
            )}
          >
            {t === "deposits" ? "DEPÓSITOS" : "USUARIOS"}
          </button>
        ))}
      </div>

      {tab === "deposits" ? <Deposits /> : <Users onOpen={setOpenUser} />}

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

  return (
    <div className="surface-card mt-3 divide-y divide-border rounded-xl">
      {rows.length === 0 && (
        <p className="px-3 py-8 text-center text-sm text-muted-foreground">Sin usuarios.</p>
      )}
      {rows.map((u) => (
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
          </div>
          {u.vip_maintenance && (
            <span className="shrink-0 rounded-full bg-live/20 px-2 py-0.5 text-[10px] font-bold text-live">
              VIP MANT.
            </span>
          )}
          <span className="shrink-0 font-display text-sm font-bold text-gold">
            {Number(u.balance).toFixed(2)}
          </span>
        </button>
      ))}
    </div>
  );
}

function UserDialog({ userId, onClose }: { userId: string | null; onClose: () => void }) {
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["admin-user", userId],
    enabled: !!userId,
    queryFn: () => adminGetUser({ data: { userId: userId! } }),
  });
  const [busy, setBusy] = useState(false);
  const p = data?.profile;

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
