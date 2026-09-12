import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  Calendar,
  ChevronRight,
  Crown,
  Gift,
  Shield,
} from "lucide-react";
import heroImage from "@/assets/hero-sports.jpg";
import { SPORTS, type Sport } from "@/lib/sports";
import { PROMOS } from "@/lib/demo-data";
import { getLiveScoresMulti, getOddsMulti } from "@/lib/odds.functions";
import { EventCard } from "@/components/vip/event-card";
import { Section } from "@/components/vip/section";
import { ApiBanner } from "@/components/vip/api-banner";
import { VipPicks } from "@/components/vip/vip-picks";
import { MembershipActivationBanner } from "@/components/vip/membership-activation-banner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { planPriceLocal, TELEGRAM_VIP_URL } from "@/lib/vip";
import { useFx } from "@/lib/fx";
import { money } from "@/lib/sports";
import { useApp } from "@/lib/store";
import { SiteFooter } from "@/components/vip/site-footer";
import { cn } from "@/lib/utils";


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
        content: "Cuotas premium en vivo, cashout instantáneo y bono de bienvenida del 100%.",
      },
    ],
  }),
  component: Index,
});

function CountdownTimer({ expiresAt, active }: { expiresAt: string; active: boolean }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const diff = Math.max(0, new Date(expiresAt).getTime() - now);
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((diff % (1000 * 60)) / 1000);
  const units = [
    { v: days, l: "DÍAS" },
    { v: hours, l: "HORAS" },
    { v: minutes, l: "MIN" },
    { v: seconds, l: "SEG" },
  ];
  return (
    <div className="border-t border-border bg-elevated/30 py-2">
      <p className={cn("text-center text-[8px] font-bold tracking-wider", active ? "text-gold" : "text-sky")}>
        TIEMPO RESTANTE
      </p>
      <div className="mt-1 flex justify-between px-2">
        {units.map(({ v, l }) => (
          <div key={l} className="flex flex-1 flex-col items-center">
            <div
              className={cn(
                "flex h-7 w-full max-w-[46px] items-center justify-center rounded-md text-[13px] font-bold shadow-sm",
                active
                  ? "gold-gradient text-primary-foreground shadow-gold/20"
                  : "bg-sky text-sky-foreground shadow-sky/20",
              )}
            >
              <span className="font-display font-bold">{String(v).padStart(2, "0")}</span>
            </div>
            <span className={cn("mt-0.5 text-[7px] font-bold tracking-wider", active ? "text-gold" : "text-sky")}>
              {l}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function MembershipCard() {
  const { membershipActive, membershipExpiresAt, fullName, plan } = useApp();
  const fmt = (d: Date) =>
    d.toLocaleDateString("es-ES", { day: "2-digit", month: "short", year: "numeric" });

  return (
    <div
      className={cn(
        "mx-3 mt-3 flex overflow-hidden rounded-xl border",
        membershipActive ? "border-gold/70" : "border-sky/70",
      )}
    >
      <div className="flex-1">
        <div
          className={cn(
            "flex items-center gap-1.5 border-b border-border px-2 py-1.5",
            membershipActive ? "bg-gold/10" : "bg-sky/10",
          )}
        >
          <Crown className={cn("size-4", membershipActive ? "text-gold" : "text-sky")} />
          <h2
            className={cn(
              "font-display text-xs font-bold tracking-wide",
              membershipActive ? "text-gold" : "text-sky",
            )}
          >
            MI MEMBRESÍA
          </h2>
        </div>
        <div className="grid grid-cols-3 gap-1.5 px-2 py-2">
          <Field label="NOMBRE" value={fullName} />
          <Field label="PLAN" value={plan.label} />
          <div>
            <p className="text-[8px] tracking-wider text-muted-foreground">ESTADO</p>
            <span
              className={cn(
                "mt-0.5 inline-block rounded px-1.5 py-0.5 text-[9px] font-bold",
                membershipActive
                  ? "bg-success text-success-foreground"
                  : "bg-sky/20 text-sky ring-1 ring-sky/50",
              )}
            >
              {membershipActive ? "ACTIVA" : "PENDIENTE"}
            </span>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-1.5 border-t border-border px-2 py-2">
          <DateField label="INICIO" value={membershipActive ? fmt(new Date()) : "—"} />
          <DateField label="DURACIÓN" value={`${plan.days} DÍAS`} />
          <DateField
            label="VENCIMIENTO"
            value={membershipExpiresAt ? fmt(new Date(membershipExpiresAt)) : "—"}
          />
        </div>
        {membershipActive && membershipExpiresAt ? (
          <CountdownTimer expiresAt={membershipExpiresAt} active={membershipActive} />
        ) : (
          <div className="border-t border-border bg-elevated/30 px-2 py-2 text-center">
            <p className="text-[10px] text-muted-foreground">
              Activa tu membresía para ver el contador
            </p>
          </div>
        )}
      </div>
      <div className="gold-gradient flex w-[22%] shrink-0 flex-col items-center justify-center gap-0.5 text-primary-foreground">
        <Crown className="size-7" />
        <span className="font-display text-base font-bold">VIP</span>
        <span className="text-[9px] font-semibold tracking-widest">{plan.label.toUpperCase()}</span>
      </div>
    </div>
  );
}

function TelegramIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 8.221-1.97 9.273c-.15.675-.537.844-1.088.525l-3.014-2.22-1.455 1.397c-.14.18-.357.223-.548.223l.188-2.623 5.59-5.052c.242-.213-.054-.334-.373-.121l-6.899 4.346-2.974-.932c-.64-.203-.657-.64.135-.954l11.619-4.48c.534-.196 1.002.147.789.938z" />
    </svg>
  );
}

function TelegramVipButton() {
  return (
    <a
      href={TELEGRAM_VIP_URL}
      target="_blank"
      rel="noreferrer"
      className="telegram-live mx-3 mt-2 flex h-10 items-center justify-center gap-2 rounded-lg bg-telegram font-display text-[12px] font-bold tracking-wide text-white shadow-lg shadow-telegram/30"
    >
      <TelegramIcon className="size-5" />
      UNIRME AL GRUPO VIP
    </a>
  );
}

function InsuranceBanner() {
  const { insuranceActive } = useApp();
  return (
    <Link
      to="/insurance"
      className="surface-card mx-3 mt-3 flex items-center gap-3 rounded-xl border border-gold/40 p-3"
    >
      <span className="gold-gradient flex size-12 shrink-0 items-center justify-center rounded-lg text-primary-foreground">
        <Shield className="size-6" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-display text-sm font-bold">SEGURO DE APUESTAS</p>
        <p className="truncate text-xs text-muted-foreground">
          Te devolvemos el stake siempre que pierdas, hasta $5.000 ·{" "}
          <span className="text-gold">$250 / año</span>
        </p>
      </div>
      <span
        className={cn(
          "shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold",
          insuranceActive
            ? "bg-success text-success-foreground"
            : "bg-elevated text-muted-foreground",
        )}
      >
        {insuranceActive ? "ACTIVO" : "INACTIVO"}
      </span>
      <ChevronRight className="size-4 shrink-0 text-gold" />
    </Link>
  );
}

function VipMaintenanceNotice() {
  return (
    <Link
      to="/vip-maintenance"
      className="mx-3 mt-3 flex items-center gap-3 rounded-xl border border-live/60 bg-live/10 p-3"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-live/20 text-live">
        <AlertTriangle className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-display text-xs font-bold text-live">VIP EN MANTENIMIENTO</p>
        <p className="text-[11px] text-muted-foreground">
          Toca para ver por qué tu acceso VIP está en mantenimiento y cómo seguir apostando.
        </p>
      </div>
      <ChevronRight className="size-4 shrink-0 text-live" />
    </Link>
  );
}

function ActivateMembershipNotice() {
  const { plan, country } = useApp();
  const { toLocal } = useFx();
  const price = money(planPriceLocal(plan.key, plan.price, country, toLocal));
  return (
    <div className="mx-3 mt-3 rounded-xl border border-live/50 bg-live/10 p-3">
      <p className="flex items-center gap-2 font-display text-xs font-bold text-live">
        <AlertTriangle className="size-4" /> MEMBRESÍA PENDIENTE
      </p>
      <p className="mt-1 text-[11px] text-muted-foreground">
        Activa tu membresía para recibir los pronósticos VIP y entrar al grupo privado.
      </p>
      <Link
        to="/membership"
        className="gold-gradient mt-2 flex h-9 items-center justify-center rounded-lg font-display text-[11px] font-bold tracking-wide text-primary-foreground"
      >
        {`ACTIVAR MEMBRESÍA ${plan.label.toUpperCase()} · ${price}`}
      </Link>
    </div>
  );
}

function MembershipDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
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
          <DialogTitle className="font-display tracking-wide">
            ACTIVA TU MEMBRESÍA VIP
          </DialogTitle>
          <DialogDescription>
            Tu cuenta está creada, pero la membresía sigue <b className="text-live">pendiente</b>.
            Sin activarla no recibirás los pronósticos VIP ni el acceso al grupo privado de Telegram.
          </DialogDescription>
        </DialogHeader>
        <p className="font-display text-3xl font-bold text-gold">
          {price}{" "}
          <span className="font-sans text-xs font-normal text-muted-foreground">
            / {plan.days} días · {plan.label}
          </span>
        </p>
        <Link
          to="/membership"
          onClick={() => onOpenChange(false)}
          className="gold-gradient flex h-11 items-center justify-center rounded-xl font-display text-sm font-bold tracking-wide text-primary-foreground"
        >
          ACTIVAR MEMBRESÍA
        </Link>
        <button
          onClick={() => onOpenChange(false)}
          className="text-[11px] text-muted-foreground underline"
        >
          Ahora no
        </button>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[8px] tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-0.5 truncate text-xs">{value}</p>
    </div>
  );
}

function DateField({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start gap-1.5">
      <Calendar className="mt-0.5 size-4 shrink-0 text-gold" />
      <div className="min-w-0">
        <p className="text-[9px] tracking-wider text-muted-foreground">{label}</p>
        <p className="truncate text-xs">{value}</p>
      </div>
    </div>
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
      <div className="surface-card relative overflow-hidden rounded-xl">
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
  const { user, membershipActive, vipMaintenance } = useApp();
  const [promptOpen, setPromptOpen] = useState(false);
  const [prompted, setPrompted] = useState(true);
  const keys = sport.leagues.map((l) => l.key);

  useEffect(() => {
    if (!user || membershipActive) return;
    const key = `vipbet.memberPrompt.${user.id}`;
    if (localStorage.getItem(key) === "1") {
      setPrompted(true);
      return;
    }
    localStorage.setItem(key, "1");
    setPrompted(true);
    setPromptOpen(true);
  }, [user, membershipActive]);

  const { data: events = [], isLoading } = useQuery({
    queryKey: ["odds", keys],
    queryFn: () => getOddsMulti({ data: { sportKeys: keys, limit: 60 } }),
    staleTime: 45_000,
    refetchInterval: 45_000,
  });
  const { data: scores = [] } = useQuery({
    queryKey: ["scores", keys],
    queryFn: () => getLiveScoresMulti({ data: { sportKeys: keys } }),
    refetchInterval: 45_000,
  });

  const scoreMap = new Map(scores.map((s) => [s.id, s]));
  const liveEvents = events.filter((e) => scoreMap.has(e.id)).slice(0, 5);
  const upcoming = events.filter((e) => !scoreMap.has(e.id)).slice(0, 8);

  return (
    <div className="pb-4">
      <MembershipDialog open={promptOpen} onOpenChange={setPromptOpen} />
      {user && !membershipActive && prompted && !promptOpen && <ActivateMembershipNotice />}
      {user && vipMaintenance && <VipMaintenanceNotice />}
      {user && <VipPicks />}
      {user && <MembershipCard />}
      {user && <TelegramVipButton />}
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

      <Link
        to="/bonus"
        className="surface-card mx-3 mt-3 flex items-center gap-3 rounded-xl p-3"
      >
        <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-elevated">
          <Gift className="size-6 text-gold" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-sm font-bold">BONO DE BIENVENIDA</p>
          <p className="text-xs text-muted-foreground">
            Se libera <span className="font-bold text-gold">poco a poco</span> con cada{" "}
            <span className="text-gold">depósito</span>
          </p>
        </div>
        <span className="gold-gradient shrink-0 rounded-lg px-3 py-2.5 font-display text-[11px] font-bold text-primary-foreground">
          RECLAMAR AHORA
        </span>
      </Link>
      <SiteFooter />
    </div>
  );
}
