import { useState } from "react";
import { Link, createFileRoute, useRouter } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Bell, CheckCheck } from "lucide-react";
import { getNotifications, markNotificationsRead } from "@/lib/notifications.functions";
import { useApp } from "@/lib/store";

export const Route = createFileRoute("/notifications")({
  ssr: false,
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Notificaciones | APUESTAVIP" },
      {
        name: "description",
        content: "Avisos de depósitos, retiros, membresía, seguro y pronósticos VIP de tu cuenta.",
      },
      { property: "og:title", content: "Notificaciones | APUESTAVIP" },
      { property: "og:description", content: "Todo lo que pasa en tu cuenta, en un solo lugar." },
    ],
  }),
  component: NotificationsPage,
});

function when(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60_000);
  if (min < 1) return "Ahora";
  if (min < 60) return `Hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `Hace ${h} h`;
  return new Date(iso).toLocaleDateString("es-ES", { day: "2-digit", month: "short" });
}

function NotificationsPage() {
  const { user } = useApp();
  const qc = useQueryClient();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const { data, isLoading } = useQuery({
    queryKey: ["notifications", user?.id],
    enabled: !!user,
    queryFn: () => getNotifications(),
  });

  const unread = (data ?? []).filter((n) => !n.read).length;

  async function markAll() {
    setBusy(true);
    try {
      await markNotificationsRead();
      await qc.invalidateQueries({ queryKey: ["notifications"] });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="px-3 pb-4 pt-3">
      <div className="flex items-center gap-2">
        <button
          aria-label="Volver"
          onClick={() => router.history.back()}
          className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border text-foreground active:bg-muted"
        >
          <ArrowLeft className="size-4" />
        </button>
        <h1 className="font-display text-lg font-bold">
          NOTIFICACIONES
          {unread > 0 && (
            <span className="ml-2 rounded-full bg-gold px-2 py-0.5 align-middle text-[10px] font-bold text-primary-foreground">
              {unread}
            </span>
          )}
        </h1>
        {user && unread > 0 && (
          <button
            onClick={() => void markAll()}
            disabled={busy}
            className="ml-auto flex shrink-0 items-center gap-1 rounded-full border border-gold/60 px-3 py-1.5 text-[11px] font-bold text-gold disabled:opacity-60"
          >
            <CheckCheck className="size-3.5" /> Marcar todas
          </button>
        )}
      </div>
      {!user ? (
        <p className="mt-4 text-sm text-muted-foreground">
          Inicia sesión para ver los avisos de tu cuenta.
        </p>
      ) : isLoading ? (
        <p className="mt-4 text-sm text-muted-foreground">Cargando…</p>
      ) : (data ?? []).length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">Todavía no tienes notificaciones.</p>
      ) : (
        <div className="surface-card mt-3 divide-y divide-border rounded-xl">
          {(data ?? []).map((n) => (
            <Link
              key={n.id}
              to="/notification/$id"
              params={{ id: n.id }}
              className={`flex gap-3 px-3 py-3 ${
                n.read ? "opacity-70" : "border-l-2 border-l-gold bg-gold/5"
              }`}
            >
              <Bell
                className={`mt-0.5 size-4 shrink-0 ${n.read ? "text-muted-foreground" : "text-gold"}`}
              />
              <div className="min-w-0 flex-1">
                <p
                  className={`text-sm ${n.read ? "font-normal text-muted-foreground" : "font-bold text-foreground"}`}
                >
                  {n.title}
                </p>
                <p className="text-xs text-muted-foreground">{n.body}</p>
                <p className="mt-1 text-[10px] text-muted-foreground">{when(n.created_at)}</p>
              </div>
              {!n.read && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-gold" />}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
