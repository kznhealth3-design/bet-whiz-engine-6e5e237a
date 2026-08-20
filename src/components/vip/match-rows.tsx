import { OddsButton } from "./odds-button";
import type { DemoLive, DemoUpcoming } from "@/lib/demo-data";

export function LiveRow({ m }: { m: DemoLive }) {
  return (
    <div className="border-b border-border/70 px-3 py-3 last:border-b-0">
      <p className="mb-2 pl-10 text-[11px] text-muted-foreground">
        {m.sport} <span className="px-1 text-border">•</span> {m.league}
      </p>
      <div className="flex items-center gap-3">
        <span
          className={`w-9 shrink-0 text-[10px] font-bold ${
            m.minute === "EN VIVO" ? "text-live" : "text-success"
          }`}
        >
          {m.minute}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-sm font-medium">{m.home}</span>
            <span className="text-sm font-bold text-gold">{m.homeScore}</span>
          </div>
          <div className="mt-1 flex items-center justify-between gap-2">
            <span className="truncate text-sm font-medium">{m.away}</span>
            <span className="text-sm font-bold">{m.awayScore}</span>
          </div>
        </div>
        <div className="flex w-[46%] shrink-0 gap-1.5">
          {m.odds.map((o) => (
            <OddsButton
              key={o.label}
              label={o.label}
              selection={{
                id: `${m.id}-${o.label}`,
                eventId: m.id,
                match: `${m.home} vs ${m.away}`,
                league: m.league,
                market: "Ganador",
                pick: o.label === "1" ? m.home : o.label === "2" ? m.away : "Empate",
                odds: o.value,
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export function UpcomingRow({ m }: { m: DemoUpcoming }) {
  return (
    <div className="flex items-center gap-3 border-b border-border/70 px-3 py-3 last:border-b-0">
      <div className="w-12 shrink-0 text-[11px] text-muted-foreground">
        <div>{m.day}</div>
        <div className="text-foreground">{m.time}</div>
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{m.home}</p>
        <p className="truncate text-sm font-medium">{m.away}</p>
      </div>
      <div className="flex w-[52%] shrink-0 items-center gap-1.5">
        {m.odds.map((o) => (
          <OddsButton
            key={o.label}
            label={o.label}
            selection={{
              id: `${m.id}-${o.label}`,
              eventId: m.id,
              match: `${m.home} vs ${m.away}`,
              league: m.league,
              market: "Ganador",
              pick: o.label === "1" ? m.home : o.label === "2" ? m.away : "Empate",
              odds: o.value,
            }}
          />
        ))}
        <span className="flex h-11 items-center rounded-md border border-border bg-elevated px-2 text-[11px] text-muted-foreground">
          +{m.more}
        </span>
      </div>
    </div>
  );
}
