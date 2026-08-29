import { useEffect, useRef, useState } from "react";
import { TrendingDown, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { useApp, type Selection } from "@/lib/store";

export function OddsButton({
  selection,
  label,
  className,
}: {
  selection: Selection;
  label?: string;
  className?: string;
}) {
  const { toggle, isPicked, refreshSelection } = useApp();
  const active = isPicked(selection.id);
  const previous = useRef(selection.odds);
  const [movement, setMovement] = useState<"up" | "down" | null>(null);

  useEffect(() => {
    const oldPrice = previous.current;
    if (selection.odds !== oldPrice) {
      setMovement(selection.odds > oldPrice ? "up" : "down");
      previous.current = selection.odds;
      if (active) refreshSelection(selection);
      const timer = window.setTimeout(() => setMovement(null), 4500);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [active, refreshSelection, selection]);

  return (
    <button
      type="button"
      onClick={() => toggle(selection)}
      className={cn(
        "flex h-11 flex-1 flex-col items-center justify-center rounded-md border border-border bg-elevated px-2 text-sm font-semibold transition-all active:scale-95",
        active
          ? "gold-gradient border-gold text-primary-foreground"
          : "text-gold hover:border-gold/60",
        className,
      )}
    >
      {label && (
        <span
          className={cn(
            "text-[9px] font-medium uppercase",
            active ? "text-primary-foreground/80" : "text-muted-foreground",
          )}
        >
          {label}
        </span>
      )}
      <span className="inline-flex items-center gap-1">
        {selection.odds.toFixed(2)}
        {movement === "up" && <TrendingUp className="size-3 text-success" aria-label="Cuota aumentó" />}
        {movement === "down" && <TrendingDown className="size-3 text-destructive" aria-label="Cuota bajó" />}
      </span>
    </button>
  );
}
