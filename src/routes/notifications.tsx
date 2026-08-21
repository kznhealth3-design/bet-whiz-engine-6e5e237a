import { useState } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Bell, CheckCheck } from "lucide-react";
import { getNotifications, markNotificationsRead } from "@/lib/notifications.functions";
import { useApp } from "@/lib/store";

export const Route = createFileRoute("/notifications")({
  ssr: false,
  head: () => ({
    meta: [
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
  const { data, isLoading } = useQuery({
    queryKey: ["notifications", user?.id],
    enabled: !!user,
    queryFn: () => getNotifications(),
  });

  useEffect(() => {
    if (!user || !data?.some((n) => !n.read)) return;
    void markNotificationsRead().then(() =>
      qc.invalidateQueries({ queryKey: ["notifications"] }),
    );
  }, [user, data, qc]);

  return (
    <div className="px-3 pb-4 pt-3">
      <h1 className="font-display text-lg font-bold">NOTIFICACIONES</h1>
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
            <div key={n.id} className="flex gap-3 px-3 py-3">
              <Bell className={`mt-0.5 size-4 shrink-0 ${n.read ? "text-muted-foreground" : "text-gold"}`} />
              <div className="min-w-0">
                <p className="text-sm font-medium">{n.title}</p>
                <p className="text-xs text-muted-foreground">{n.body}</p>
                <p className="mt-1 text-[10px] text-muted-foreground">{when(n.created_at)}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
