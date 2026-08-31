import { Link } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";

const GROUPS = [
  {
    title: "Legal",
    links: [
      { to: "/terms", label: "Términos y condiciones" },
      { to: "/privacy", label: "Política de privacidad" },
      { to: "/cookies", label: "Política de cookies" },
    ],
  },
  {
    title: "Juego seguro",
    links: [
      { to: "/responsible", label: "Juego responsable" },
      { to: "/insurance", label: "Seguro de apuestas" },
      { to: "/membership", label: "Membresía VIP" },
    ],
  },
  {
    title: "Ayuda",
    links: [
      { to: "/help", label: "Centro de ayuda" },
      { to: "/about", label: "Sobre APUESTAVIP" },
      { to: "/wallet", label: "Depositar" },
      { to: "/wallet", label: "Retirar" },
    ],
  },
] as const;

export function SiteFooter() {
  return (
    <footer className="mt-8 border-t border-border bg-card/60 px-4 pb-8 pt-6">
      <div className="grid grid-cols-2 gap-5 sm:grid-cols-3">
        {GROUPS.map((g) => (
          <div key={g.title}>
            <h2 className="font-display text-[11px] font-bold uppercase tracking-wider text-gold">
              {g.title}
            </h2>
            <ul className="mt-2 space-y-1.5">
              {g.links.map((l) => (
                <li key={l.label}>
                  <Link to={l.to} className="text-[11px] text-muted-foreground hover:text-foreground">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="mt-6 flex items-start gap-2 rounded-lg border border-border bg-elevated p-3">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-gold" />
        <p className="text-[10px] leading-relaxed text-muted-foreground">
          Las apuestas pueden ser adictivas. Juega con responsabilidad y apuesta solo lo que puedas
          permitirte perder. Prohibido para menores de 18 años. Si crees que tienes un problema con
          el juego, consulta nuestra sección de{" "}
          <Link to="/responsible" className="text-gold underline">
            juego responsable
          </Link>
          .
        </p>
      </div>

      <p className="mt-4 text-center text-[10px] text-muted-foreground">
        © {new Date().getFullYear()} APUESTAVIP · apuestavip.site — Todos los derechos reservados.
      </p>
    </footer>
  );
}
