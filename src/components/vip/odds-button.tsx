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
  const { toggle, isPicked } = useApp();
  const active = isPicked(selection.id);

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
      {selection.odds.toFixed(2)}
    </button>
  );
}
