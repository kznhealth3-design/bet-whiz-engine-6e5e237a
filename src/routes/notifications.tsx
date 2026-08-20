import { createFileRoute } from "@tanstack/react-router";
import { Bell } from "lucide-react";

export const Route = createFileRoute("/notifications")({
  head: () => ({
    meta: [
      { title: "Notificaciones | VIPBET" },
      {
        name: "description",
        content: "Avisos de resultados, bonos disponibles y movimientos de tu cuenta VIPBET.",
      },
      { property: "og:title", content: "Notificaciones | VIPBET" },
      { property: "og:description", content: "Todo lo que pasa en tu cuenta, en un solo lugar." },
    ],
  }),
  component: NotificationsPage,
});

const ITEMS = [
  { t: "Bono de bienvenida disponible", d: "Reclama hasta 100% en tu primer depósito", when: "Hoy" },
  { t: "Flamengo 2 - 1 Palmeiras", d: "Tu evento seguido va ganando", when: "Hace 12 min" },
  { t: "Cuota mejorada VIP", d: "Real Madrid vs Barcelona ahora a 2.30", when: "Ayer" },
];

function NotificationsPage() {
  return (
    <div className="px-3 pb-4 pt-3">
      <h1 className="font-display text-lg font-bold">NOTIFICACIONES</h1>
      <div className="surface-card mt-3 divide-y divide-border rounded-xl">
        {ITEMS.map((n) => (
          <div key={n.t} className="flex gap-3 px-3 py-3">
            <Bell className="mt-0.5 size-4 shrink-0 text-gold" />
            <div className="min-w-0">
              <p className="text-sm font-medium">{n.t}</p>
              <p className="text-xs text-muted-foreground">{n.d}</p>
              <p className="mt-1 text-[10px] text-muted-foreground">{n.when}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
