import { createFileRoute } from "@tanstack/react-router";
import { SPORTS } from "@/lib/sports";
import { DEMO_UPCOMING } from "@/lib/demo-data";
import { UpcomingRow } from "@/components/vip/match-rows";

export const Route = createFileRoute("/sports")({
  head: () => ({
    meta: [
      { title: "Deportes y ligas | VIPBET" },
      {
        name: "description",
        content:
          "Explora fútbol, baloncesto, tenis, eSports y boxeo con miles de mercados y cuotas premium.",
      },
      { property: "og:title", content: "Deportes | VIPBET" },
      { property: "og:description", content: "Miles de mercados en las ligas más importantes." },
    ],
  }),
  component: SportsPage,
});

const LEAGUES = [
  "Premier League",
  "LaLiga",
  "Serie A",
  "Bundesliga",
  "Champions League",
  "Copa Libertadores",
  "NBA",
  "ATP Tour",
];

function SportsPage() {
  return (
    <div className="px-3 pb-4 pt-3">
      <h1 className="font-display text-lg font-bold">DEPORTES</h1>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {SPORTS.map((s) => (
          <div
            key={s.key}
            className="surface-card flex flex-col items-center gap-2 rounded-xl py-4 text-xs"
          >
            <span className="text-2xl">{s.icon}</span>
            {s.label}
          </div>
        ))}
      </div>

      <h2 className="mt-5 font-display text-sm font-bold">LIGAS POPULARES</h2>
      <div className="surface-card mt-2 divide-y divide-border rounded-xl">
        {LEAGUES.map((l) => (
          <div key={l} className="flex items-center justify-between px-3 py-3 text-sm">
            {l}
            <span className="text-xs text-muted-foreground">
              {20 + Math.round(l.length * 3)} eventos
            </span>
          </div>
        ))}
      </div>

      <h2 className="mt-5 font-display text-sm font-bold">PRÓXIMOS DESTACADOS</h2>
      <div className="surface-card mt-2 overflow-hidden rounded-xl">
        {DEMO_UPCOMING.map((m) => (
          <UpcomingRow key={m.id} m={m} />
        ))}
      </div>
    </div>
  );
}
