import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useApp } from "@/lib/store";
import { getTransactions } from "@/lib/betting.functions";
import { money } from "@/lib/sports";

export const Route = createFileRoute("/bonus")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Historial de bonos | APUESTAVIP" },
      { name: "description", content: "Los bonos de depósito de APUESTAVIP han finalizado. Consulta tus movimientos históricos." },
      { property: "og:title", content: "Historial de bonos | APUESTAVIP" },
      { property: "og:description", content: "Historial de operaciones promocionales de APUESTAVIP; no se conceden nuevos bonos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BonusPage,
});

function BonusPage() {
  const { user } = useApp();
  const { data: txs = [], isError } = useQuery({
    queryKey: ["transactions", user?.id],
    enabled: !!user,
    queryFn: () => getTransactions(),
  });
  const bonusTxs = txs.filter((t) => /^bono/i.test(t.label));
  return (
    <div className="px-4 py-6">
      <h1 className="font-display text-lg font-bold">HISTORIAL DE BONOS</h1>
      <p className="mt-3 text-sm text-muted-foreground">
        Los bonos de depósito y de bienvenida han finalizado para todas las cuentas.
        No se conceden nuevos bonos ni se aceptan apuestas con saldo promocional.
      </p>
      {!user ? (
        <Link to="/auth" search={{ redirect: "/bonus" }} className="mt-5 inline-block text-sm font-semibold text-gold">Iniciar sesión para ver el historial</Link>
      ) : (
        <div className="mt-5 divide-y divide-border">
          {isError && <p className="py-4 text-sm text-destructive">No se pudo cargar el historial.</p>}
          {!isError && bonusTxs.length === 0 && <p className="py-4 text-sm text-muted-foreground">No hay movimientos de bono en el historial reciente.</p>}
          {bonusTxs.map((t) => (
            <div key={t.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="text-sm">{t.label}</p>
                <p className="text-xs text-muted-foreground">{new Date(t.created_at).toLocaleString("es")}</p>
              </div>
              <span className="shrink-0 text-sm font-bold text-foreground">{money(Number(t.amount))}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}