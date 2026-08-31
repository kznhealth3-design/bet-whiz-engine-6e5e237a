import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Crown, Home, Radio, ScrollText, Wallet, UserRound } from "lucide-react";
import { getMyBets } from "@/lib/betting.functions";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";

const ITEMS = [
  { to: "/", label: "Inicio", Icon: Home },
  { to: "/live", label: "En Vivo", Icon: Radio },
  { to: "/bets", label: "Apuestas", Icon: ScrollText },
  { to: "/wallet", label: "Billetera", Icon: Wallet },
  { to: "/club-vip", label: "Club VIP", Icon: Crown },
  { to: "/profile", label: "Perfil", Icon: UserRound },
] as const;

export function BottomNav() {
  const { user } = useApp();

  const { data: bets = [] } = useQuery({
    queryKey: ["bets", user?.id],
    enabled: !!user,
    queryFn: () => getMyBets(),
    staleTime: 15_000,
  });

  const openCount = bets.filter((b) => b.status === "abierta").length;

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <div className="app-shell flex items-center justify-between px-2 py-2">
        {ITEMS.map(({ to, label, Icon }) => (
          <Link
            key={to}
            to={to}
            activeOptions={{ exact: to === "/" }}
            className="group relative flex flex-1 flex-col items-center gap-1 whitespace-nowrap rounded-xl py-1.5 text-[10px] text-muted-foreground transition-colors"
            activeProps={{
              className: "bg-gold/10 font-bold text-gold ring-1 ring-gold/40",
              "aria-current": "page",
            }}
          >
            {({ isActive }: { isActive: boolean }) => (
              <>
                <span
                  className={cn(
                    "absolute -top-2 h-0.5 w-8 rounded-full bg-gold transition-opacity",
                    isActive ? "opacity-100" : "opacity-0",
                  )}
                />
                <span className="relative">
                  <Icon className={cn("size-5", isActive && "text-gold")} />
                  {to === "/bets" && openCount > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[9px] font-bold leading-none text-destructive-foreground">
                      {openCount > 99 ? "99+" : openCount}
                    </span>
                  )}
                </span>
                {label}
              </>
            )}
          </Link>
        ))}
      </div>
    </nav>
  );
}
