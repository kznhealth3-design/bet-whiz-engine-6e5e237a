import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type Selection = {
  id: string;
  eventId: string;
  match: string;
  league: string;
  market: string;
  pick: string;
  odds: number;
};

export type PlacedBet = {
  id: string;
  createdAt: string;
  stake: number;
  totalOdds: number;
  potential: number;
  status: "abierta" | "ganada" | "perdida";
  selections: Selection[];
};

export type Tx = {
  id: string;
  createdAt: string;
  label: string;
  amount: number;
};

type State = {
  balance: number;
  bonus: number;
  slip: Selection[];
  bets: PlacedBet[];
  txs: Tx[];
  slipOpen: boolean;
};

type Ctx = State & {
  toggle: (s: Selection) => void;
  isPicked: (id: string) => boolean;
  clearSlip: () => void;
  remove: (id: string) => void;
  setSlipOpen: (v: boolean) => void;
  placeBet: (stake: number) => { ok: boolean; message: string };
  deposit: (amount: number) => void;
  withdraw: (amount: number) => { ok: boolean; message: string };
  totalOdds: number;
};

const KEY = "vipbet-state-v1";
const initial: State = {
  balance: 12450,
  bonus: 500,
  slip: [],
  bets: [],
  txs: [{ id: "t0", createdAt: new Date().toISOString(), label: "Bono de bienvenida", amount: 500 }],
  slipOpen: false,
};

const AppCtx = createContext<Ctx | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(initial);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setState({ ...initial, ...JSON.parse(raw), slipOpen: false });
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...state, slipOpen: false }));
    } catch {
      /* ignore */
    }
  }, [state]);

  const toggle = useCallback((s: Selection) => {
    setState((p) => {
      const exists = p.slip.some((x) => x.id === s.id);
      const withoutEvent = p.slip.filter((x) => x.eventId !== s.eventId);
      return {
        ...p,
        slip: exists ? p.slip.filter((x) => x.id !== s.id) : [...withoutEvent, s],
        slipOpen: exists ? p.slipOpen : true,
      };
    });
  }, []);

  const totalOdds = useMemo(
    () => state.slip.reduce((acc, s) => acc * s.odds, 1),
    [state.slip],
  );

  const value: Ctx = {
    ...state,
    totalOdds,
    toggle,
    isPicked: (id) => state.slip.some((s) => s.id === id),
    clearSlip: () => setState((p) => ({ ...p, slip: [], slipOpen: false })),
    remove: (id) => setState((p) => ({ ...p, slip: p.slip.filter((s) => s.id !== id) })),
    setSlipOpen: (v) => setState((p) => ({ ...p, slipOpen: v })),
    placeBet: (stake) => {
      if (state.slip.length === 0) return { ok: false, message: "Tu boleto está vacío" };
      if (stake <= 0) return { ok: false, message: "Ingresa un monto válido" };
      if (stake > state.balance) return { ok: false, message: "Saldo insuficiente" };
      const bet: PlacedBet = {
        id: `B${Date.now()}`,
        createdAt: new Date().toISOString(),
        stake,
        totalOdds,
        potential: stake * totalOdds,
        status: "abierta",
        selections: state.slip,
      };
      setState((p) => ({
        ...p,
        balance: p.balance - stake,
        bets: [bet, ...p.bets],
        txs: [
          { id: bet.id, createdAt: bet.createdAt, label: "Apuesta realizada", amount: -stake },
          ...p.txs,
        ],
        slip: [],
        slipOpen: false,
      }));
      return { ok: true, message: "¡Apuesta realizada con éxito!" };
    },
    deposit: (amount) =>
      setState((p) => ({
        ...p,
        balance: p.balance + amount,
        txs: [
          { id: `d${Date.now()}`, createdAt: new Date().toISOString(), label: "Depósito", amount },
          ...p.txs,
        ],
      })),
    withdraw: (amount) => {
      if (amount > state.balance) return { ok: false, message: "Saldo insuficiente" };
      setState((p) => ({
        ...p,
        balance: p.balance - amount,
        txs: [
          {
            id: `w${Date.now()}`,
            createdAt: new Date().toISOString(),
            label: "Retiro",
            amount: -amount,
          },
          ...p.txs,
        ],
      }));
      return { ok: true, message: "Retiro solicitado" };
    },
  };

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useApp() {
  const ctx = useContext(AppCtx);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
