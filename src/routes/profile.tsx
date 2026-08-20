import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { getMyBets } from "@/lib/betting.functions";
import {
  BadgeCheck,
  Bell,
  Crown,
  HelpCircle,
  LogOut,
  Settings,
  Shield,
  Star,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { money } from "@/lib/sports";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "Perfil y membresía VIP | VIPBET" },
      {
        name: "description",
        content:
          "Administra tu cuenta, verificación, límites de juego responsable y beneficios de tu membresía VIP.",
      },
      { property: "og:title", content: "Perfil | VIPBET" },
      { property: "og:description", content: "Tu cuenta, beneficios VIP y juego responsable." },
    ],
  }),
  component: ProfilePage,
});

const BENEFITS = [
  "Cuotas mejoradas en eventos seleccionados",
  "Retiros prioritarios en menos de 2 horas",
  "Cashout instantáneo sin comisión",
  "Atención personalizada 24/7",
];

const LINKS = [
  { label: "Verificación de identidad", Icon: BadgeCheck },
  { label: "Notificaciones", Icon: Bell },
  { label: "Seguridad y contraseña", Icon: Shield },
  { label: "Juego responsable", Icon: Star },
  { label: "Ajustes", Icon: Settings },
  { label: "Ayuda y soporte", Icon: HelpCircle },
];

function ProfilePage() {
  const { balance, user, signOut } = useApp();
  const { data: bets = [] } = useQuery({
    queryKey: ["bets", user?.id],
    enabled: !!user,
    queryFn: () => getMyBets(),
  });
  return (
    <div className="px-3 pb-4 pt-3">
      <div className="surface-card flex items-center gap-3 rounded-xl p-4">
        <span className="gold-gradient flex size-14 items-center justify-center rounded-full font-display text-xl font-bold text-primary-foreground">
          {(user?.email ?? "VIP").slice(0, 2).toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="truncate font-display text-lg font-bold">
            {user?.email ?? "Invitado"}
          </p>
          <p className="flex items-center gap-1 text-xs text-gold">
            <Crown className="size-3.5" /> Membresía VIP Estándar
          </p>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <Stat label="Saldo" value={money(balance)} />
        <Stat label="Apuestas" value={String(bets.length)} />
        <Stat label="Nivel" value="Estándar" />
      </div>

      <h2 className="mt-5 font-display text-sm font-bold">BENEFICIOS DE MI MEMBRESÍA</h2>
      <div className="surface-card mt-2 divide-y divide-border rounded-xl">
        {BENEFITS.map((b) => (
          <p key={b} className="flex items-center gap-2 px-3 py-3 text-sm">
            <Crown className="size-4 shrink-0 text-gold" /> {b}
          </p>
        ))}
      </div>

      <div className="surface-card mt-3 divide-y divide-border rounded-xl">
        {LINKS.map(({ label, Icon }) => (
          <button key={label} className="flex w-full items-center gap-3 px-3 py-3 text-left text-sm">
            <Icon className="size-4 text-gold" /> {label}
          </button>
        ))}
        <button
          onClick={() => void signOut()}
          className="flex w-full items-center gap-3 px-3 py-3 text-left text-sm text-live"
        >
          <LogOut className="size-4" /> Cerrar sesión
        </button>
      </div>

      <p className="mt-4 text-center text-[10px] text-muted-foreground">
        Juega con responsabilidad. Prohibido para menores de 18 años.
      </p>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="surface-card rounded-xl p-3 text-center">
      <p className="text-[10px] text-muted-foreground">{label}</p>
      <p className="mt-1 truncate text-sm font-bold text-gold">{value}</p>
    </div>
  );
}
