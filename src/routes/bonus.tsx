import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Gift, Lock, ShieldCheck, Wallet } from "lucide-react";
import { useApp } from "@/lib/store";
import { getTransactions } from "@/lib/betting.functions";
import { money } from "@/lib/sports";
import { MIN_DEPOSIT_USD, useFx } from "@/lib/fx";

export const Route = createFileRoute("/bonus")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Mi bono | APUESTAVIP" },
      {
        name: "description",
        content:
          "Consulta tu saldo de bono APUESTAVIP, cómo se acredita con tu primer depósito y las condiciones de uso.",
      },
      { property: "og:title", content: "Mi bono | APUESTAVIP" },
      {
        property: "og:description",
        content: "Bono de bienvenida y 100% en tu primer depósito.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BonusPage,
});

const RULES = [
  "El bono es un saldo promocional independiente de tu saldo real.",
  "El bono de bienvenida se libera poco a poco: por cada depósito aprobado recibes la misma cantidad en bono, hasta agotarlo.",
  "El bono no se puede retirar, pero sí puedes apostarlo.",
  "Las ganancias de una apuesta pagada con bono se acreditan a tu saldo real y sí son retirables.",
  "No se puede usar para activar la membresía VIP ni el seguro de apuestas.",
  "No se puede usar en los pronósticos VIP que envía el equipo.",
];

const WELCOME_BONUS_USD = 500;

function BonusPage() {
  const { user, balance, bonus, bonusLocked, authReady } = useApp();
  const { toLocal } = useFx();

  const { data: txs = [] } = useQuery({
    queryKey: ["transactions", user?.id],
    enabled: !!user,
    queryFn: () => getTransactions(),
  });

  const bonusTxs = txs.filter((t) => /^bono/i.test(t.label));

  if (authReady && !user)
    return (
      <div className="px-4 py-20 text-center">
        <p className="text-sm text-muted-foreground">Inicia sesión para ver tu bono.</p>
        <Link
          to="/auth"
          search={{ redirect: "/bonus" }}
          className="gold-gradient mt-4 inline-block rounded-lg px-5 py-2.5 text-sm font-bold text-primary-foreground"
        >
          Entrar / Registrarme
        </Link>
      </div>
    );

  const total = bonus + bonusLocked;
  const progress = total > 0 ? Math.min(100, Math.round((bonus / total) * 100)) : 0;

  return (
    <div className="px-3 pb-6 pt-3">
      <div className="surface-card rounded-2xl border border-gold/50 p-4 text-center">
        <span className="gold-gradient mx-auto mb-2 flex size-14 items-center justify-center rounded-full text-primary-foreground">
          <Gift className="size-7" />
        </span>
        <p className="text-xs uppercase tracking-wider text-muted-foreground">
          Bono disponible
        </p>
        <p className="mt-1 font-display text-3xl font-bold text-gold">{money(bonus)}</p>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Saldo real disponible: <b>{money(balance)}</b>
        </p>
      </div>

      <div className="surface-card mt-3 rounded-xl p-4">
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">Bono de bienvenida por liberar</span>
          <b className="text-gold">{money(bonusLocked)}</b>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-elevated">
          <div className="gold-gradient h-full rounded-full" style={{ width: `${progress}%` }} />
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">
          Tu bono de bienvenida ({money(toLocal(WELCOME_BONUS_USD))}) se libera poco a poco: por
          cada depósito aprobado se te acredita la misma cantidad en bono hasta agotarlo. Por
          ejemplo, si depositas {money(toLocal(100))} recibirás {money(toLocal(100))} de bono y
          quedarán {money(toLocal(400))} por liberar.
        </p>
        <Link
          to="/wallet"
          className="gold-gradient mt-3 flex h-11 items-center justify-center gap-2 rounded-xl font-display text-sm font-bold text-primary-foreground"
        >
          <Wallet className="size-4" /> DEPOSITAR Y LIBERAR BONO
        </Link>
      </div>


      <h2 className="mt-5 font-display text-sm font-bold">CONDICIONES DEL BONO</h2>
      <div className="surface-card mt-2 divide-y divide-border rounded-xl">
        {RULES.map((r) => (
          <p key={r} className="flex items-start gap-2 px-3 py-3 text-xs">
            {/no se puede/i.test(r) ? (
              <Lock className="mt-0.5 size-4 shrink-0 text-live" />
            ) : (
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-gold" />
            )}
            {r}
          </p>
        ))}
      </div>

      <h2 className="mt-5 font-display text-sm font-bold">HISTORIAL DE BONOS</h2>
      <div className="surface-card mt-2 divide-y divide-border rounded-xl">
        {bonusTxs.length === 0 && (
          <p className="px-3 py-6 text-center text-xs text-muted-foreground">
            Aún no tienes bonos acreditados.
          </p>
        )}
        {bonusTxs.map((t) => (
          <div key={t.id} className="flex items-center justify-between px-3 py-3">
            <div>
              <p className="text-sm">{t.label}</p>
              <p className="text-[11px] text-muted-foreground">
                {new Date(t.created_at).toLocaleString("es", {
                  day: "2-digit",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
            </div>
            <span className="text-sm font-bold text-gold">+{money(Math.abs(Number(t.amount)))}</span>
          </div>
        ))}
      </div>

      <p className="mt-4 text-center text-[10px] text-muted-foreground">
        Juega con responsabilidad. Prohibido para menores de 18 años.
      </p>
    </div>
  );
}
