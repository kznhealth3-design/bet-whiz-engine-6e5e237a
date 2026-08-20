import { useQuery } from "@tanstack/react-query";
import { AlertTriangle } from "lucide-react";
import { getOddsApiStatus } from "@/lib/odds.functions";

/** Warns when the odds provider stops returning events (quota / bad key). */
export function ApiBanner({ show }: { show: boolean }) {
  const { data } = useQuery({
    queryKey: ["odds-api-status"],
    queryFn: () => getOddsApiStatus(),
    enabled: show,
    staleTime: 60_000,
  });

  if (!show || !data || data.ok) return null;

  return (
    <div className="mx-3 mt-3 flex items-start gap-2 rounded-xl border border-destructive/50 bg-destructive/10 p-3">
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
      <p className="text-xs leading-snug text-foreground">
        {data.message}{" "}
        <span className="text-muted-foreground">
          Las cuotas y los partidos volverán en cuanto la clave tenga créditos disponibles.
        </span>
      </p>
    </div>
  );
}
