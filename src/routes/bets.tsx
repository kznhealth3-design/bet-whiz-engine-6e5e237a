import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useApp } from "@/lib/store";
import { money } from "@/lib/sports";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/bets")({
  head: () => ({
    meta: [
      { title: "Mis Apuestas | VIPBET" },
      {
        name: "description",
        content: "Consulta tus apuestas abiertas, liquidadas y tu historial completo en VIPBET.",
      },
      { property: "og:title", content: "Mis Apuestas | VIPBET" },
      { property: "og:description", content: "Historial y seguimiento de todas tus apuestas." },
    ],
  }),
  component: BetsPage,
});

const TABS = ["abiertas", "liquidadas", "todas"] as const;

function BetsPage() {
  const { bets } = useApp();
  const [tab, setTab] = useState<(typeof TABS)[number]>("abiertas");

  const list = bets.filter((b) =>
    tab === "todas" ? true : tab === "abiertas" ? b.status === "abierta" : b.status !== "abierta",
  );

  return (
    <div className="px-3 pb-4 pt-3">
      <h1 className="font-display text-lg font-bold">MIS APUESTAS</h1>
      <div className="mt-3 flex gap-2">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              "flex-1 rounded-lg border border-border py-2 text-xs font-semibold capitalize",
              tab === t ? "gold-gradient text-primary-foreground" : "text-muted-foreground",
            )}
          >
            {t}
          </button>
        ))}
      </div>

      {list.length === 0 && (
        <p className="mt-10 text-center text-sm text-muted-foreground">
          Aún no tienes apuestas {tab === "todas" ? "" : tab}.
        </p>
      )}

      <div className="mt-3 space-y-3">
        {list.map((b) => (
          <div key={b.id} className="surface-card rounded-xl p-3">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <span className="text-xs text-muted-foreground">
                {new Date(b.createdAt).toLocaleString("es", {
                  day: "2-digit",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
              <span className="rounded bg-elevated px-2 py-0.5 text-[10px] font-bold uppercase text-gold">
                {b.status}
              </span>
            </div>
            <div className="divide-y divide-border/60">
              {b.selections.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{s.match}</p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {s.market}: {s.pick}
                    </p>
                  </div>
                  <span className="text-sm font-bold text-gold">{s.odds.toFixed(2)}</span>
                </div>
              ))}
            </div>
            <div className="mt-2 flex justify-between border-t border-border pt-2 text-xs">
              <span className="text-muted-foreground">Monto {money(b.stake)}</span>
              <span className="font-bold text-gold">Ganancia {money(b.potential)}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
