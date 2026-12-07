import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getProfile, placeBet as placeBetFn } from "@/lib/betting.functions";
import { setActiveCurrency } from "@/lib/sports";
import { planOf, type Plan } from "@/lib/vip";

export type Selection = {
  id: string;
  eventId: string;
  sportKey: string;
  match: string;
  league: string;
  market: string;
  marketKey: string;
  pick: string;
  point?: number | null;
  odds: number;
  /** Snapshot completo de las cuotas del mercado al publicarse el pronóstico VIP. */
  marketOutcomes?: Array<{ name: string; price: number; point?: number | null }> | undefined;
  commenceTime?: string | null;
  /** Monto fijo en USD definido por el equipo VIP: es el único aceptado (solo pronósticos VIP). */
  minStakeUsd?: number | null;
  /** Pronóstico VIP: la selección y la cuota no se muestran al usuario. */
  hidden?: boolean;
};

type Ctx = {
  user: User | null;
  authReady: boolean;
  profileReady: boolean;
  balance: number;
  bonus: number;
  bonusLocked: number;
  currency: string;
  country: string | null;
  fullName: string;
  plan: Plan;
  membershipActive: boolean;
  membershipExpired: boolean;
  membershipActivatedAt: string | null;
  membershipExpiresAt: string | null;
  insuranceActive: boolean;
  insuranceActivatedAt: string | null;
  insuranceExpiresAt: string | null;
  vipMaintenance: boolean;
  emailVerified: boolean;
  emailNotifications: boolean;
  slip: Selection[];
  slipOpen: boolean;
  totalOdds: number;
  toggle: (s: Selection) => void;
  refreshSelection: (s: Selection) => void;
  isPicked: (id: string) => boolean;
  clearSlip: () => void;
  remove: (id: string) => void;
  setSlipOpen: (v: boolean) => void;
  placeBet: (stake: number, useBonus?: boolean) => Promise<{ ok: boolean; message: string; betId?: string }>;
  placeSingles: (
    stakes: Record<string, number>,
    useBonus?: boolean,
  ) => Promise<{ ok: boolean; message: string; betId?: string }>;
  refresh: () => void;
  signOut: () => Promise<void>;
};

const KEY = "vipbet-slip-v2";
// Reutiliza el mismo contexto tras recargas en caliente para evitar proveedores desconectados.
const g = globalThis as unknown as { __apvAppCtx?: import("react").Context<Ctx | null> };
const AppCtx = (g.__apvAppCtx ??= createContext<Ctx | null>(null));

export function AppProvider({ children }: { children: ReactNode }) {
  const [slip, setSlip] = useState<Selection[]>([]);
  const [slipOpen, setSlipOpen] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const queryClient = useQueryClient();

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setSlip(JSON.parse(raw) as Selection[]);
    } catch {
      /* ignore */
    }
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      setAuthReady(true);
    });
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(slip));
    } catch {
      /* ignore */
    }
  }, [slip]);

  const user = session?.user ?? null;

  const { data: profile, isFetched: profileReady } = useQuery({
    queryKey: ["profile", user?.id],
    enabled: !!user,
    queryFn: () => getProfile(),
    staleTime: 10_000,
    retry: 3,
    placeholderData: (prev) => prev,
  });


  useEffect(() => {
    setActiveCurrency(profile?.currency ?? "USD");
  }, [profile?.currency]);

  const toggle = useCallback((s: Selection) => {
    setSlip((p) => {
      const exists = p.some((x) => x.id === s.id);
      if (exists) return p.filter((x) => x.id !== s.id);
      // one selection per market per event
      return [...p.filter((x) => !(x.eventId === s.eventId && x.marketKey === s.marketKey)), s];
    });
    // El boleto NO se abre automáticamente: el usuario sigue eligiendo y lo
    // abre cuando quiera desde el botón del boleto.
  }, []);

  const totalOdds = useMemo(() => slip.reduce((acc, s) => acc * s.odds, 1), [slip]);

  const refresh = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ["profile"] });
    void queryClient.invalidateQueries({ queryKey: ["bets"] });
    void queryClient.invalidateQueries({ queryKey: ["transactions"] });
    void queryClient.invalidateQueries({ queryKey: ["frozen-withdrawals"] });
  }, [queryClient]);

  const value: Ctx = {
    user,
    authReady,
    profileReady: !user || profileReady,
    balance: Number(profile?.balance ?? 0),
    bonus: Number(profile?.bonus ?? 0),
    bonusLocked: Number(
      (profile as { bonus_locked?: number } | undefined)?.bonus_locked ?? 0,
    ),
    currency: profile?.currency ?? "USD",
    country: profile?.country ?? null,
    fullName:
      [profile?.first_name, profile?.middle_name, profile?.last_name].filter(Boolean).join(" ") ||
      profile?.display_name ||
      (user?.email?.split("@")[0] ?? "VIP"),
    plan: planOf(profile?.membership_plan),
    membershipActive:
      profile?.membership_status === "activa" &&
      (!profile?.membership_expires_at ||
        new Date(profile.membership_expires_at).getTime() > Date.now()),
    membershipExpired:
      !!profile?.membership_expires_at &&
      new Date(profile.membership_expires_at).getTime() <= Date.now() &&
      (profile?.membership_status === "activa" || profile?.membership_status === "vencida"),
    membershipActivatedAt: profile?.membership_activated_at ?? null,
    membershipExpiresAt: profile?.membership_expires_at ?? null,
    insuranceActive: profile?.insurance_status === "activa",
    insuranceActivatedAt: profile?.insurance_activated_at ?? null,
    insuranceExpiresAt: profile?.insurance_expires_at ?? null,
    vipMaintenance: profile?.vip_maintenance === true,
    emailVerified: profile ? profile.email_verified !== false : true,
    emailNotifications:
      (profile as { email_notifications?: boolean } | undefined)?.email_notifications !== false,

    slip,
    slipOpen,
    totalOdds,
    toggle,
    refreshSelection: (s) =>
      setSlip((current) =>
        current.map((item) =>
          item.id === s.id && item.odds !== s.odds ? { ...item, odds: s.odds } : item,
        ),
      ),
    isPicked: (id) => slip.some((s) => s.id === id),
    clearSlip: () => {
      setSlip([]);
      setSlipOpen(false);
    },
    remove: (id) => setSlip((p) => p.filter((s) => s.id !== id)),
    setSlipOpen,
    placeBet: async (stake, useBonus = false) => {
      if (!user) return { ok: false, message: "Inicia sesión para apostar" };
      if (slip.length === 0) return { ok: false, message: "Tu boleto está vacío" };
      try {
        const res = await placeBetFn({
          data: {
            stake,
            useBonus,
            selections: slip.map((s) => ({
              eventId: s.eventId,
              sportKey: s.sportKey,
              league: s.league,
              match: s.match,
              market: s.market,
              marketKey: s.marketKey,
              pick: s.pick,
              point: s.point ?? null,
              odds: s.odds,
              marketOutcomes: s.marketOutcomes,
              commenceTime: s.commenceTime ?? null,
            })),
          },
        });
        setSlip([]);
        setSlipOpen(false);
        refresh();
        return { ok: true, message: "¡Apuesta registrada!", betId: res.betId };
      } catch (e) {
        return { ok: false, message: e instanceof Error ? e.message : "No se pudo apostar" };
      }
    },
    placeSingles: async (stakes, useBonus = false) => {
      if (!user) return { ok: false, message: "Inicia sesión para apostar" };
      const legs = slip.filter((s) => (stakes[s.id] ?? 0) > 0);
      if (legs.length === 0) return { ok: false, message: "Ingresa el monto de cada apuesta" };
      let firstId: string | undefined;
      try {
        for (const s of legs) {
          const legStake = stakes[s.id];
          if (legStake === undefined || legStake <= 0) continue;
          const res = await placeBetFn({
            data: {
              stake: legStake,
              useBonus,
              selections: [
                {
                  eventId: s.eventId,
                  sportKey: s.sportKey,
                  league: s.league,
                  match: s.match,
                  market: s.market,
                  marketKey: s.marketKey,
                  pick: s.pick,
                  point: s.point ?? null,
                  odds: s.odds,
                  marketOutcomes: s.marketOutcomes,
                  commenceTime: s.commenceTime ?? null,
                },
              ],
            },
          });
          firstId = firstId ?? res.betId;
        }
      } catch (e) {
        refresh();
        return { ok: false, message: e instanceof Error ? e.message : "No se pudo apostar" };
      }
      setSlip([]);
      setSlipOpen(false);
      refresh();
      return {
        ok: true,
        message: `${legs.length} apuesta(s) simple(s) registradas`,
        ...(firstId ? { betId: firstId } : {}),
      };
    },
    refresh,
    signOut: async () => {
      await supabase.auth.signOut();
      queryClient.clear();
    },
  };

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useApp() {
  const ctx = useContext(AppCtx);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
