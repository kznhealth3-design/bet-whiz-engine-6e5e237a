import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, CheckCircle2, ShieldAlert, Wrench } from "lucide-react";
import { openSmartsuppChat } from "@/lib/support";

export const Route = createFileRoute("/vip-maintenance")({
  ssr: false,
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "VIP en mantenimiento | VIPBET" },
      {
        name: "description",
        content:
          "Tu acceso VIP está en mantenimiento temporal. Descubre por qué y cómo seguir recibiendo los pronósticos analizados por nuestro equipo.",
      },
      { property: "og:title", content: "VIP en mantenimiento | VIPBET" },
      {
        property: "og:description",
        content: "Sigue apostando los pronósticos VIP desde tu cuenta VIPBET.",
      },
    ],
  }),
  component: VipMaintenancePage,
});

function VipMaintenancePage() {
  return (
    <div className="px-4 pb-12 pt-5">
      <div className="surface-card rounded-2xl border border-live/50 p-5 text-center">
        <span className="mx-auto mb-3 flex size-16 items-center justify-center rounded-full bg-live/15 text-live">
          <Wrench className="size-8" />
        </span>
        <h1 className="font-display text-xl font-bold tracking-wide text-live">
          VIP EN MANTENIMIENTO
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Tu acceso a los pronósticos VIP está temporalmente en mantenimiento.
        </p>
      </div>

      <div className="surface-card mt-4 space-y-3 rounded-xl p-4">
        <h2 className="flex items-center gap-2 font-display text-sm font-bold">
          <ShieldAlert className="size-4 text-gold" /> ¿POR QUÉ?
        </h2>
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          Hemos detectado que algunos miembros están <b className="text-foreground">compartiendo
          gratis</b> los pronósticos VIP con personas ajenas al grupo. Ese material es el resultado
          del trabajo diario de nuestro equipo de análisis y su filtración perjudica a todos los
          miembros: las cuotas se desploman y los mercados se cierran antes de que puedas apostar.
        </p>
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          Para proteger a la comunidad, el acceso VIP pasa a modo mantenimiento hasta que las
          apuestas se realicen dentro de nuestra plataforma.
        </p>
      </div>

      <div className="surface-card mt-3 space-y-3 rounded-xl p-4">
        <h2 className="flex items-center gap-2 font-display text-sm font-bold">
          <AlertTriangle className="size-4 text-gold" /> ¿CÓMO SIGO GANANDO?
        </h2>
        {[
          "Para continuar apostando y beneficiándote del VIP debes usar nuestra plataforma para colocar tus apuestas.",
          "Cada día el equipo de soporte analiza los partidos y publica los pronósticos directamente en tu cuenta.",
          "Solo tienes que abrir el pronóstico, tocarlo y apostarlo: la selección se carga sola en tu boleto.",
          "Así garantizamos cuotas reales, control de riesgo y que tu seguro de apuestas siga activo.",
        ].map((t) => (
          <p key={t} className="flex gap-2 text-[13px] leading-relaxed text-muted-foreground">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
            <span>{t}</span>
          </p>
        ))}
      </div>

      <div className="surface-card mt-3 rounded-xl border border-gold/40 p-4">
        <p className="text-[13px] text-muted-foreground">
          Tu membresía sigue activa y no pierdes días. En cuanto el mantenimiento finalice verás de
          nuevo los pronósticos VIP en tu panel.
        </p>
      </div>

      <div className="mt-5 space-y-2">
        <Link
          to="/sports"
          className="gold-gradient flex h-12 items-center justify-center rounded-xl font-display text-sm font-bold tracking-wide text-primary-foreground"
        >
          APOSTAR EN LA PLATAFORMA
        </Link>
        <button
          type="button"
          onClick={() => void openSmartsuppChat()}
          className="flex h-12 items-center justify-center rounded-xl border border-gold/60 bg-gold/10 font-display text-sm font-bold text-gold"
        >
          CONTACTAR AL SOPORTE VIP
        </button>
      </div>
    </div>
  );
}
