import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Check,
  ChevronRight,
  Crown,
  Shield,
} from "lucide-react";
import heroImage from "@/assets/hero-sports.jpg";
import { SPORTS, type Sport } from "@/lib/sports";
import { PROMOS } from "@/lib/demo-data";
import { getLiveScoresMulti, getOddsMulti } from "@/lib/odds.functions";
import { oddsQueryKey } from "@/lib/fixture-selection";
import { EventCard } from "@/components/vip/event-card";
import { Section } from "@/components/vip/section";
import { ApiBanner } from "@/components/vip/api-banner";
import { VipPicks } from "@/components/vip/vip-picks";
import { useApp } from "@/lib/store";
import { SiteFooter } from "@/components/vip/site-footer";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { money } from "@/lib/sports";
import { INSURANCE_MAX_REFUND, INSURANCE_PRICE, planPriceLocal } from "@/lib/vip";
import { useFx } from "@/lib/fx";


export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "VIPBET — Apuestas deportivas en vivo con las mejores cuotas" },
      {
        name: "description",
        content:
          "Apuesta en vivo en fútbol, baloncesto, tenis, eSports y boxeo con cuotas premium, cashout instantáneo y membresía VIP.",
      },
      { property: "og:title", content: "VIPBET — Apuestas de élite" },
      {
        property: "og:description",
        content: "Cuotas premium en vivo, cashout instantáneo y membresía VIP.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function InsuranceBanner() {
  const { insuranceActive } = useApp();
  const { toLocal } = useFx();
  const price = money(toLocal(INSURANCE_PRICE));
  const maxRefund = money(toLocal(INSURANCE_MAX_REFUND));

  return (
    <Link
      to="/insurance"
      className="surface-card mx-3 mt-3 block overflow-hidden rounded-xl border border-gold/50"
    >
      <div className="flex items-start gap-3 p-4">
        <span className="gold-gradient flex size-14 shrink-0 items-center justify-center rounded-xl text-primary-foreground">
          <Shield className="size-7" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="font-display text-base font-bold">SEGURO DE APUESTAS</p>
            <span
              className={cn(
                "shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold",
                insuranceActive
                  ? "bg-success text-success-foreground"
                  : "bg-orange-500 text-white",
              )}
            >
              {insuranceActive ? "ACTIVO" : "INACTIVO"}
            </span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Recupera el importe apostado de boletos perdidos, hasta{" "}
            <span className="font-bold text-gold">{maxRefund}</span> durante el año de cobertura.
          </p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-2 border-y border-border bg-elevated/30 px-4 py-3 text-[11px]">
        <span className="flex items-center gap-1.5"><Check className="size-3.5 text-gold" /> Simples y combinadas</span>
        <span className="flex items-center gap-1.5"><Check className="size-3.5 text-gold" /> Reembolso en 24 h</span>
        <span className="flex items-center gap-1.5"><Check className="size-3.5 text-gold" /> Sin rollover</span>
        <span className="flex items-center gap-1.5"><Check className="size-3.5 text-gold" /> Cobertura por 12 meses</span>
      </div>
      <div className="flex items-center justify-between px-4 py-3">
        <div>
          <p className="font-display text-xl font-bold text-gold">{price}</p>
          <p className="text-[10px] text-muted-foreground">pago único · 1 año</p>
        </div>
        <span className="flex items-center gap-1 font-display text-xs font-bold text-gold">
          VER DETALLES <ChevronRight className="size-4" />
        </span>
      </div>
    </Link>
  );
}

function MembershipDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { plan, country } = useApp();
  const { toLocal } = useFx();
  const price = money(planPriceLocal(plan.key, plan.price, country, toLocal));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[92vw] rounded-2xl border-gold/60 text-center">
        <DialogHeader className="items-center">
          <span className="gold-gradient mb-2 flex size-14 items-center justify-center rounded-full text-primary-foreground">
            <Crown className="size-8" />
          </span>
          <DialogTitle className="font-display tracking-wide">ACTIVA TU MEMBRESÍA VIP</DialogTitle>
          <DialogDescription>
            Tu cuenta está creada, pero la membresía sigue <b className="text-live">pendiente</b>.
            Sin activarla no recibirás los pronósticos VIP ni entrarás al grupo privado de Telegram.
          </DialogDescription>
        </DialogHeader>
        <div className="rounded-xl border border-gold/40 bg-gold/10 p-3 text-left">
          <p className="text-xs font-bold text-gold">LA APUESTA VIP DE HOY ESTÁ LISTA</p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            Ve a <b className="text-foreground">Club VIP</b> para ver la combinada de tres partidos
            con cuota total mínima de <b className="text-gold">75.00</b>. Allí también encontrarás
            el enlace para unirte a Telegram VIP, donde está disponible la misma apuesta de hoy.
          </p>
          <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
            <b className="text-gold">NOTA:</b> Activa tu membresía VIP para recibir los pronósticos
            y acceder a estos beneficios. El acceso al grupo VIP de Telegram y a las apuestas VIP
            también requiere el seguro de apuestas activo.
          </p>
        </div>
        <p className="font-display text-3xl font-bold text-gold">
          {price}{" "}
          <span className="font-sans text-xs font-normal text-muted-foreground">
            / {plan.days} días · {plan.label}
          </span>
        </p>
        <Link
          to="/club-vip"
          onClick={() => onOpenChange(false)}
          className="gold-gradient flex h-11 items-center justify-center rounded-xl font-display text-sm font-bold tracking-wide text-primary-foreground"
        >
          ACTIVAR MEMBRESÍA
        </Link>
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          className="text-[11px] text-muted-foreground underline"
        >
          Ahora no
        </button>
      </DialogContent>
    </Dialog>
  );
}

function PromoCarousel() {
  const [i, setI] = useState(0);
  const promo = PROMOS[i]!;

  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % PROMOS.length), 5000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="mx-3 mt-3">
      <div className="dark surface-card relative overflow-hidden rounded-xl text-foreground">
        <img
          key={`img-${promo.id}`}
          src={promo.image ?? heroImage}
          alt={`${promo.title} ${promo.highlight}`}
          width={1200}
          height={704}
          className="absolute inset-y-0 right-0 h-full w-[62%] object-cover object-center opacity-90"
        />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,var(--card)_28%,transparent_75%)]" />
        <div key={promo.id} className="relative w-[62%] animate-fade-in p-4">
          <h3 className="font-display text-xl font-bold leading-tight">{promo.title}</h3>
          <h3 className="font-display text-2xl font-bold leading-tight text-gold">
            {promo.highlight}
          </h3>
          <p className="mt-2 whitespace-pre-line text-[11px] font-semibold leading-tight">
            {promo.subtitle}
          </p>
          <Link
            to={promo.to}
            className="gold-gradient mt-4 inline-block rounded-lg px-4 py-2.5 font-display text-xs font-bold tracking-wide text-primary-foreground"
          >
            {promo.cta}
          </Link>
        </div>
      </div>
      <div className="mt-2 flex justify-center gap-1.5">
        {PROMOS.map((p, idx) => (
          <button
            key={p.id}
            aria-label={`Promoción ${idx + 1}`}
            onClick={() => setI(idx)}
            className={cn(
              "size-1.5 rounded-full transition-all",
              idx === i ? "w-4 bg-gold" : "bg-muted-foreground/50",
            )}
          />
        ))}
      </div>
    </div>
  );
}

function SportChips({
  active,
  setActive,
}: {
  active: Sport;
  setActive: (s: Sport) => void;
}) {
  return (
    <div className="hide-scrollbar mt-3 flex gap-2 overflow-x-auto px-3">
      {SPORTS.map((s) => (
        <button
          key={s.key}
          onClick={() => setActive(s)}
          className={cn(
            "surface-card flex w-[86px] shrink-0 flex-col items-center gap-2 rounded-xl px-2 py-3",
            active.key === s.key && "border-gold/70",
          )}
        >
          <span className="flex size-11 items-center justify-center rounded-full bg-elevated text-2xl">
            {s.icon}
          </span>
          <span
            className={cn(
              "text-xs font-medium",
              active.key === s.key ? "text-gold" : "text-muted-foreground",
            )}
          >
            {s.label}
          </span>
          <span
            className={cn(
              "h-0.5 w-8 rounded-full",
              active.key === s.key ? "bg-gold" : "bg-transparent",
            )}
          />
        </button>
      ))}
    </div>
  );
}

function Index() {
  const [sport, setSport] = useState<Sport>(SPORTS[0]!);
  const { user, membershipActive, profileReady } = useApp();
  const [membershipPromptOpen, setMembershipPromptOpen] = useState(false);
  const keys = sport.leagues.map((l) => l.key);

  useEffect(() => {
    if (!user || !profileReady || membershipActive) {
      setMembershipPromptOpen(false);
      return;
    }
    setMembershipPromptOpen(true);
  }, [user, profileReady, membershipActive]);

  const { data: events = [], isLoading } = useQuery({
    queryKey: oddsQueryKey(keys, 60),
    queryFn: () => getOddsMulti({ data: { sportKeys: keys, limit: 60 } }),
    staleTime: 90_000,
    refetchInterval: 90_000,
  });
  const { data: scores = [] } = useQuery({
    queryKey: ["scores", keys],
    queryFn: () => getLiveScoresMulti({ data: { sportKeys: keys } }),
    refetchInterval: 90_000,
  });

  const scoreMap = new Map(scores.map((s) => [s.id, s]));
  const liveEvents = events.filter((e) => scoreMap.has(e.id)).slice(0, 5);
  const upcoming = events.filter((e) => !scoreMap.has(e.id)).slice(0, 8);

  return (
    <div className="pb-4">
      <MembershipDialog open={membershipPromptOpen} onOpenChange={setMembershipPromptOpen} />
      {user && <VipPicks />}
      {user && <InsuranceBanner />}
      <PromoCarousel />
      <SportChips active={sport} setActive={setSport} />
      <ApiBanner show={!isLoading && events.length === 0} />


      <Section title="EN VIVO AHORA" live to="/live">
        {isLoading && (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">Cargando cuotas…</p>
        )}
        {!isLoading && liveEvents.length === 0 && (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">
            No hay partidos en juego en {sport.label} ahora mismo.
          </p>
        )}
        {liveEvents.map((e) => {
          const sc = scoreMap.get(e.id);
          return (
            <EventCard
              key={e.id}
              e={e}
              live
              score={sc ? { homeScore: sc.homeScore, awayScore: sc.awayScore } : undefined}
            />
          );
        })}
      </Section>

      <Section title="PRÓXIMOS DESTACADOS" to="/sports">
        {!isLoading && upcoming.length === 0 && (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">
            Sin eventos programados en {sport.label}.
          </p>
        )}
        {upcoming.map((e) => (
          <EventCard key={e.id} e={e} />
        ))}
      </Section>

      <SiteFooter />
    </div>
  );
}
