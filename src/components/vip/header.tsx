import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Bell, Menu, Plus, Search, X } from "lucide-react";
import { Logo } from "./logo";
import { useApp } from "@/lib/store";
import { money } from "@/lib/sports";
import { getNotifications } from "@/lib/notifications.functions";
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

const LEGAL = [
  { to: "/terms", label: "Términos y condiciones" },
  { to: "/privacy", label: "Privacidad" },
  { to: "/responsible", label: "Juego responsable" },
  { to: "/help", label: "Ayuda" },
] as const;

export function Header() {
  const { balance, user } = useApp();
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);

  const { data: notifications } = useQuery({
    queryKey: ["notifications", user?.id],
    enabled: !!user,
    queryFn: () => getNotifications(),
    refetchInterval: 60_000,
  });
  const unread = (notifications ?? []).filter((n) => !n.read).length;

  // Aviso emergente: la notificación nueva "sale" de la campana y se oculta sola.
  type Toast = { id: string; title: string; body: string };
  const [popup, setPopup] = useState<Toast | null>(null);
  const seen = useRef<Set<string> | null>(null);
  const [swipe, setSwipe] = useState(0);
  const swipeX = useRef<number | null>(null);

  useEffect(() => {
    const list = notifications ?? [];
    if (!user) {
      seen.current = null;
      setPopup(null);
      return;
    }
    if (seen.current === null) {
      seen.current = new Set(list.map((n) => n.id));
      return;
    }
    const fresh = list.find((n) => !n.read && !seen.current!.has(n.id));
    list.forEach((n) => seen.current!.add(n.id));
    if (!fresh) return;
    setPopup({ id: fresh.id, title: fresh.title, body: fresh.body });
    const t = setTimeout(() => setPopup(null), 6000);
    return () => clearTimeout(t);
  }, [notifications, user]);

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

          {user ? (
            <>
              <Link to="/notifications" aria-label="Notificaciones" className="relative shrink-0 p-1">
                <Bell
                  className={`size-5 text-foreground ${popup ? "animate-bounce text-gold" : ""}`}
                />
                {unread > 0 && (
                  <span className="absolute -right-1 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-gold px-1 text-[9px] font-bold leading-4 text-primary-foreground">
                    {unread > 99 ? "99+" : unread}
                  </span>
                )}
              </Link>
              <Link
                to="/wallet"
                className="flex min-w-0 items-center gap-1.5 rounded-md border border-gold/60 py-1 pl-2 pr-1"
              >
                <span className="whitespace-nowrap text-[11px] font-semibold sm:text-xs">
                  {money(balance)}
                </span>
                <span className="gold-gradient flex size-6 shrink-0 items-center justify-center rounded text-primary-foreground">
                  <Plus className="size-4" strokeWidth={3} />
                </span>
              </Link>
            </>
          ) : (
            <Link
              to="/auth"
              search={{ redirect: "/" }}
              className="gold-gradient shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-[11px] font-bold text-primary-foreground"
            >
              ENTRAR
            </Link>
          )}
        </div>
      </div>

      {popup && (
        <div className="pointer-events-none absolute right-2 top-14 z-50 w-[min(20rem,calc(100vw-1rem))]">
          <Link
            to="/notifications/$id"
            params={{ id: popup.id }}
            onClick={() => setPopup(null)}
            onTouchStart={(e) => {
              swipeX.current = e.touches[0]?.clientX ?? null;
              setSwipe(0);
            }}
            onTouchMove={(e) => {
              if (swipeX.current === null) return;
              setSwipe((e.touches[0]?.clientX ?? 0) - swipeX.current);
            }}
            onTouchEnd={() => {
              if (Math.abs(swipe) > 70) setPopup(null);
              swipeX.current = null;
              setSwipe(0);
            }}
            style={{
              transform: swipe ? `translateX(${swipe}px)` : undefined,
              opacity: swipe ? Math.max(0, 1 - Math.abs(swipe) / 160) : undefined,
            }}
            className="pointer-events-auto flex animate-in slide-in-from-top-2 fade-in touch-pan-y gap-2 rounded-xl border border-gold/60 bg-card p-3 shadow-lg"
          >
            <Bell className="mt-0.5 size-4 shrink-0 text-gold" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-foreground">{popup.title}</p>
              <p className="line-clamp-2 text-[11px] text-muted-foreground">{popup.body}</p>
              <p className="mt-1 text-[10px] text-muted-foreground/70">Desliza para descartar</p>
            </div>
            <button
              aria-label="Descartar aviso"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setPopup(null);
              }}
              className="-mr-1 -mt-1 shrink-0 p-1 text-muted-foreground"
            >
              <X className="size-3.5" />
            </button>
          </Link>
        </div>
      )}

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
        <SheetContent side="left" className="w-72 overflow-y-auto border-border bg-card">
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
          <nav className="mt-5 flex flex-col gap-2">
            {LEGAL.map((m) => (
              <Link
                key={m.to}
                to={m.to}
                onClick={() => setMenu(false)}
                className="text-[11px] text-muted-foreground"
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
