import { useState } from "react";
import { cn } from "@/lib/utils";

type WidgetTab = "marcadores" | "cuotas";

const SOURCES: Record<WidgetTab, { src: string; label: string; note: string }> = {
  marcadores: {
    label: "Marcadores en vivo",
    src: "https://www.scoreaxis.com/widget/live-score-widget/?padding=0&borderRadius=8&removeLink=1",
    note: "Todos los partidos del mundo en directo, actualizados al instante.",
  },
  cuotas: {
    label: "Cuotas globales",
    src: "https://www.scoreaxis.com/widget/live-score-widget/?padding=0&borderRadius=8&removeLink=1&showOdds=1",
    note: "Cuotas de referencia de los partidos de hoy y próximos.",
  },
};

/**
 * Widget externo gratuito e ilimitado: muestra todos los partidos y cuotas del
 * mundo sin gastar créditos de la API de datos.
 */
export function ScoreboardWidget({ className }: { className?: string }) {
  const [tab, setTab] = useState<WidgetTab>("marcadores");
  const cur = SOURCES[tab];

  return (
    <section className={cn("surface-card overflow-hidden rounded-xl", className)}>
      <div className="flex gap-2 border-b border-border p-2">
        {(Object.keys(SOURCES) as WidgetTab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              "flex-1 rounded-lg py-2 text-[11px] font-bold uppercase tracking-wide",
              tab === t
                ? "gold-gradient text-primary-foreground"
                : "border border-border text-muted-foreground",
            )}
          >
            {SOURCES[t].label}
          </button>
        ))}
      </div>
      <p className="px-3 pt-2 text-[11px] text-muted-foreground">{cur.note}</p>
      <div className="p-2">
        <iframe
          key={tab}
          src={cur.src}
          title={cur.label}
          loading="lazy"
          className="h-[70vh] min-h-[420px] w-full rounded-lg border border-border bg-background"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>
    </section>
  );
}
