import { Link } from "@tanstack/react-router";
import { Home, Radio, ScrollText, Wallet, UserRound } from "lucide-react";

const ITEMS = [
  { to: "/", label: "Inicio", Icon: Home },
  { to: "/live", label: "En Vivo", Icon: Radio },
  { to: "/bets", label: "Mis Apuestas", Icon: ScrollText },
  { to: "/wallet", label: "Billetera", Icon: Wallet },
  { to: "/profile", label: "Perfil", Icon: UserRound },
] as const;

export function BottomNav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <div className="mx-auto flex max-w-lg items-center justify-between px-2 py-2">
        {ITEMS.map(({ to, label, Icon }) => (
          <Link
            key={to}
            to={to}
            activeOptions={{ exact: to === "/" }}
            className="flex flex-1 flex-col items-center gap-1 py-1 text-[10px] text-muted-foreground"
            activeProps={{ className: "text-gold" }}
          >
            <Icon className="size-5" />
            {label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
