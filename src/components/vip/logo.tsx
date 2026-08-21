import { Crown } from "lucide-react";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <Crown className="size-7 shrink-0 text-gold" strokeWidth={2.2} />
      <div className="leading-none">
        <div className="font-display text-xl font-bold tracking-wide">
          <span className="gold-text">APUESTA</span>
          <span className="text-foreground">VIP</span>
        </div>
        {!compact && (
          <div className="mt-0.5 text-[8px] tracking-[0.28em] text-muted-foreground">
            APUESTAS DE ÉLITE
          </div>
        )}
      </div>
    </div>
  );
}
