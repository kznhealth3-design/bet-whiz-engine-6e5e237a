import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { getMyBets, settleMyBets } from "@/lib/betting.functions";
import { useApp } from "@/lib/store";
import { BetTicket, type TicketBet } from "@/components/vip/bet-ticket";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/bets")({
  ssr: false,
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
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

const TABS = ["abiertas", "ganadas", "liquidadas", "todas"] as const;

function BetsPage() {
  const { user, refresh } = useApp();
  const [tab, setTab] = useState<(typeof TABS)[number]>("abiertas");
  const { data: bets = [], refetch } = useQuery({
    queryKey: ["bets", user?.id],
    enabled: !!user,
    queryFn: () => getMyBets(),
    refetchInterval: 120_000,
  });

  // Al entrar siempre ejecutamos la corrección histórica VIP, incluso cuando
  // ya no quedan apuestas abiertas. Después seguimos consultando cada 2 min
  // únicamente mientras haya partidos pendientes que ya comenzaron.
  const settling = useRef(false);
  const openStarted = bets.some(
    (b) =>
      b.status === "abierta" &&
      (b.bet_selections ?? []).some(
        (s: { commence_time?: string | null }) =>
          !s.commence_time || new Date(s.commence_time).getTime() <= Date.now(),
      ),
  );
  useEffect(() => {
    if (!user) return;
    const run = async () => {
      if (settling.current || document.visibilityState !== "visible") return;
      settling.current = true;
      try {
        const r = await settleMyBets();
        if (r.graded > 0 || r.settled > 0 || (r.backfill?.rewritten ?? 0) > 0) {
          refresh();
          await refetch();
        }
      } catch {
        /* reintentamos en el siguiente ciclo */
      } finally {
        settling.current = false;
      }
    };
    void run();
    if (!openStarted) return;
    const timer = setInterval(() => void run(), 120_000);
    return () => clearInterval(timer);
  }, [user, openStarted, refetch, refresh]);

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

  const list = bets.filter((b) => {
    if (tab === "todas") return true;
    if (tab === "abiertas") return b.status === "abierta";
    if (tab === "ganadas") return b.status === "ganada";
    return b.status !== "abierta";
  });

  return (
    <div className="px-3 pb-4 pt-3">
      <h1 className="font-display text-lg font-bold">MIS APUESTAS</h1>
      <div className="mt-3 grid grid-cols-4 gap-1.5">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              "min-w-0 rounded-lg border border-border px-1 py-2 text-[11px] font-semibold capitalize",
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
          <BetTicket key={b.id} bet={b as unknown as TicketBet} defaultOpen={list.length <= 2} />
        ))}
      </div>
    </div>
  );
}
