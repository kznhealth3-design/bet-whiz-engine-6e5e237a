import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { getMyBets, settleMyBets } from "@/lib/betting.functions";
import { useApp } from "@/lib/store";
import { money } from "@/lib/sports";
import { isVipMarket } from "@/lib/markets";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/bets")({
  ssr: false,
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
const STATUS_CLS: Record<string, string> = {
  abierta: "text-gold",
  ganada: "text-success",
  perdida: "text-live",
  anulada: "text-muted-foreground",
};

function BetsPage() {
  const { user, refresh } = useApp();
  const [tab, setTab] = useState<(typeof TABS)[number]>("abiertas");
  const [busy, setBusy] = useState(false);
  const { data: bets = [], refetch } = useQuery({
    queryKey: ["bets", user?.id],
    enabled: !!user,
    queryFn: () => getMyBets(),
  });

  if (!user)
    return (
      <div className="px-4 py-20 text-center">
        <p className="text-sm text-muted-foreground">Inicia sesión para ver tus boletos.</p>
        <Link
          to="/auth"
          search={{ redirect: "/bets" }}
          className="gold-gradient mt-4 inline-block rounded-lg px-5 py-2.5 text-sm font-bold text-primary-foreground"
        >
          Entrar / Registrarme
        </Link>
      </div>
    );

  const list = bets.filter((b) =>
    tab === "todas" ? true : tab === "abiertas" ? b.status === "abierta" : b.status !== "abierta",
  );

  async function settle() {
    setBusy(true);
    try {
      const r = await settleMyBets();
      refresh();
      await refetch();
      toast.success(
        r.settled > 0 ? `${r.settled} boleto(s) liquidados` : "Sin resultados finales todavía",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="px-3 pb-4 pt-3">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-lg font-bold">MIS APUESTAS</h1>
        <button
          onClick={settle}
          disabled={busy}
          className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-[11px] font-semibold"
        >
          <RefreshCw className={cn("size-3.5", busy && "animate-spin")} /> Actualizar resultados
        </button>
      </div>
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
          <Link
            key={b.id}
            to="/ticket/$id"
            params={{ id: b.id }}
            className="surface-card block rounded-xl p-3"
          >
            <div className="flex items-center justify-between border-b border-border pb-2">
              <span className="text-xs text-muted-foreground">
                {b.code} ·{" "}
                {new Date(b.created_at).toLocaleString("es", {
                  day: "2-digit",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
              <span
                className={cn(
                  "rounded bg-elevated px-2 py-0.5 text-[10px] font-bold uppercase",
                  STATUS_CLS[b.status],
                )}
              >
                {b.status}
              </span>
            </div>
            <div className="divide-y divide-border/60">
              {b.bet_selections.map((s) => {
                const masked = isVipMarket(s.market) && s.result === "abierta";
                return (
                <div key={s.id} className="flex items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{s.match_name}</p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {s.market}
                      {masked ? "" : `: ${s.pick}${s.point !== null ? ` ${s.point}` : ""}`}
                    </p>
                  </div>
                  <span className={cn("text-sm font-bold", STATUS_CLS[s.result])}>
                    {masked ? "—" : Number(s.odds).toFixed(2)}
                  </span>
                </div>
                );
              })}
            </div>
            <div className="mt-2 flex justify-between border-t border-border pt-2 text-xs">
              <span className="text-muted-foreground">
                {b.bet_type} · Monto {money(Number(b.stake))}
              </span>
              <span className="font-bold text-gold">
                {b.status === "ganada"
                  ? `Pagado ${money(Number(b.payout))}`
                  : `Ganancia ${money(Number(b.potential))}`}
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
