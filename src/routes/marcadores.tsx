import { createFileRoute } from "@tanstack/react-router";
import { ScoreboardWidget } from "@/components/vip/scoreboard-widget";

export const Route = createFileRoute("/marcadores")({
  head: () => ({
    meta: [
      { title: "Marcadores y cuotas globales | APUESTAVIP" },
      {
        name: "description",
        content:
          "Todos los partidos del mundo en directo y próximos, con marcadores y cuotas actualizadas al instante.",
      },
      { property: "og:title", content: "Marcadores globales en vivo | APUESTAVIP" },
      {
        property: "og:description",
        content: "Sigue todos los partidos y cuotas del mundo en una sola pantalla.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ScoresPage,
});

function ScoresPage() {
  return (
    <div className="px-3 pb-6 pt-3">
      <h1 className="font-display text-lg font-bold">MARCADORES GLOBALES</h1>
      <p className="mt-1 text-xs text-muted-foreground">
        Todos los partidos del mundo, en vivo y próximos, con sus cuotas de referencia.
      </p>
      <ScoreboardWidget className="mt-3" />
    </div>
  );
}
