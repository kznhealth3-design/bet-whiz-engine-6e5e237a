import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Bell, Menu, Plus, Search, X } from "lucide-react";
import { Logo } from "./logo";
import { useApp } from "@/lib/store";
import { money } from "@/lib/sports";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";

const MENU = [
  { to: "/", label: "Inicio" },
  { to: "/live", label: "En Vivo" },
  { to: "/sports", label: "Deportes" },
  { to: "/bets", label: "Mis Apuestas" },
  { to: "/wallet", label: "Billetera" },
  { to: "/promotions", label: "Promociones" },
  { to: "/profile", label: "Perfil" },
] as const;

export function Header() {
  const { balance } = useApp();
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
      <div className="flex w-full items-center gap-1.5 px-2 py-3 sm:gap-2 sm:px-3">
        <button
          aria-label="Menú"
          onClick={() => setMenu(true)}
          className="shrink-0 p-1 text-foreground"
        >
          <Menu className="size-6" />
        </button>
        <Link to="/" className="min-w-0 shrink overflow-hidden">
          <Logo />
        </Link>
        <div className="ml-auto flex min-w-0 items-center gap-1 sm:gap-2">
          <button
            aria-label="Buscar"
            onClick={() => setSearch((s) => !s)}
            className="flex shrink-0 items-center gap-1.5 rounded-full border border-border p-1.5 text-xs text-muted-foreground sm:px-3 sm:py-1.5"
          >
            <Search className="size-4" />
            <span className="hidden sm:inline">Buscar</span>
          </button>
          <Link to="/notifications" aria-label="Notificaciones" className="relative shrink-0 p-1">
            <Bell className="size-5 text-foreground" />
            <span className="absolute right-0 top-0 size-2 rounded-full bg-gold" />
          </Link>
          <Link
            to="/wallet"
            className="flex min-w-0 items-center gap-1.5 rounded-md border border-gold/60 py-1 pl-2 pr-1"
          >
            <span className="whitespace-nowrap text-[11px] font-semibold sm:text-xs">{money(balance)}</span>
            <span className="gold-gradient flex size-6 shrink-0 items-center justify-center rounded text-primary-foreground">
              <Plus className="size-4" strokeWidth={3} />
            </span>
          </Link>
        </div>
      </div>

      {search && (
        <div className="flex items-center gap-2 border-t border-border px-3 py-2">
          <Search className="size-4 text-muted-foreground" />
          <input
            autoFocus
            placeholder="Buscar equipos, ligas o eventos"
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          <button aria-label="Cerrar búsqueda" onClick={() => setSearch(false)}>
            <X className="size-4 text-muted-foreground" />
          </button>
        </div>
      )}

      <Sheet open={menu} onOpenChange={setMenu}>
        <SheetContent side="left" className="w-72 border-border bg-card">
          <SheetHeader>
            <SheetTitle asChild>
              <div>
                <Logo />
              </div>
            </SheetTitle>
          </SheetHeader>
          <nav className="mt-6 flex flex-col">
            {MENU.map((m) => (
              <Link
                key={m.to}
                to={m.to}
                onClick={() => setMenu(false)}
                className="border-b border-border/60 py-3.5 text-sm font-medium text-foreground"
                activeProps={{ className: "text-gold" }}
              >
                {m.label}
              </Link>
            ))}
          </nav>
        </SheetContent>
      </Sheet>
    </header>
  );
}
