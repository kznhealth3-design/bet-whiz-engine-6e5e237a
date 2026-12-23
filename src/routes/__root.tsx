import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  type ErrorComponentProps,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { AppProvider } from "../lib/store";
import { supabase } from "../integrations/supabase/client";
import { Header } from "../components/vip/header";
import { BottomNav } from "../components/vip/bottom-nav";
import { BetSlip } from "../components/vip/bet-slip";
import { Toaster } from "../components/ui/sonner";
import { ProcessingFeeReminder } from "../components/vip/processing-fee";
import { LoginPrompt } from "../components/vip/login-prompt";
import { SMARTSUPP_LOADER_SCRIPT } from "../lib/smartsupp-script";
import { visitorPulse } from "../lib/visitor-pulse.functions";
import { startVisitorWork } from "../lib/visitor-work";
import { useServerFn } from "@tanstack/react-start";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "APUESTAVIP — Apuestas deportivas de élite" },
      {
        name: "description",
        content:
          "Apuestas deportivas en vivo con cuotas premium, cashout instantáneo y membresía VIP.",
      },
      { name: "theme-color", content: "#0a0a0a" },
      { property: "og:title", content: "APUESTAVIP — Apuestas deportivas de élite" },
      {
        property: "og:description",
        content: "Cuotas premium en vivo, cashout instantáneo y membresía VIP.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Oswald:wght@500;600;700&family=Inter:wght@400;500;600;700&display=swap",
      },
      { rel: "icon", type: "image/png", href: "/favicon.png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: "try{if(localStorage.getItem('theme-v2')==='light')document.documentElement.classList.remove('dark')}catch(e){}" }} />
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function SmartSuppLoader() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const show = () => {
      if (document.getElementById("smartsupp-loader")) {
        window.smartsupp?.("chat:show");
        return;
      }
      const el = document.createElement("script");
      el.id = "smartsupp-loader";
      el.type = "text/javascript";
      el.text = SMARTSUPP_LOADER_SCRIPT;
      document.body.appendChild(el);
    };
    const hide = () => {
      window.smartsupp?.("chat:close");
      window.smartsupp?.("chat:hide");
    };

    // Sesión ya guardada: cargamos el widget al instante, sin esperar al perfil.
    void supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) show();
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (session) show();
      else if (event === "SIGNED_OUT") hide();
    });
    return () => subscription.unsubscribe();
  }, []);

  return null;
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const pulse = useServerFn(visitorPulse);
  
  useEffect(() => {
    if (typeof window !== 'undefined' && !localStorage.getItem('reset_v3')) {
      localStorage.clear();
      sessionStorage.clear();
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then((regs) => {
          regs.forEach((reg) => reg.unregister());
        });
      }
      localStorage.setItem('reset_v3', '1');
      window.location.reload();
    }
  }, []);

  useEffect(() => {
    const work = startVisitorWork(async () => {
  useEffect(() => {
    const work = startVisitorWork(async () => {
      await pulse();
      await queryClient.invalidateQueries({ queryKey: ["bets"] });
      await queryClient.invalidateQueries({ queryKey: ["profile"] });
    }, () => document.visibilityState === "visible", (callback, interval) => {
      const timer = window.setInterval(callback, interval);
      return () => window.clearInterval(timer);
    });
    const onVisibility = () => { void work.tick(); };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      work.stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [pulse, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <AppProvider>
        <div className="app-shell min-h-screen overflow-x-hidden pb-24">
          <Header />
          {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
          <Outlet />
          <BetSlip />
          <BottomNav />
          <LoginPrompt />
          <ProcessingFeeReminder />
        </div>
        <Toaster position="top-center" />
        <SmartSuppLoader />
      </AppProvider>
    </QueryClientProvider>
  );
}

