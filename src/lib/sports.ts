export type Sport = {
  key: string;
  label: string;
  icon: string;
  /** primary league key used for scores */
  oddsKey: string;
  /** all league keys fetched for this sport */
  leagues: { key: string; label: string }[];
};

export const SPORTS: Sport[] = [
  {
    key: "futbol",
    label: "Fútbol",
    icon: "⚽",
    oddsKey: "football:39",
    leagues: [
      { key: "football:39", label: "Premier League" },
      { key: "football:140", label: "LaLiga" },
      { key: "football:135", label: "Serie A" },
      { key: "football:78", label: "Bundesliga" },
      { key: "football:61", label: "Ligue 1" },
      { key: "football:2", label: "Champions League" },
      { key: "football:253", label: "MLS" },
      { key: "football:262", label: "Liga MX" },
    ],
  },
  {
    key: "baloncesto",
    label: "Baloncesto",
    icon: "🏀",
    oddsKey: "basketball:12",
    leagues: [
      { key: "basketball:12", label: "NBA" },
      { key: "basketball:120", label: "Euroliga" },
    ],
  },
  {
    key: "americano",
    label: "Fútbol Am.",
    icon: "🏈",
    oddsKey: "american-football:1",
    leagues: [
      { key: "american-football:1", label: "NFL" },
      { key: "american-football:2", label: "NCAA" },
    ],
  },
  {
    key: "beisbol",
    label: "Béisbol",
    icon: "⚾",
    oddsKey: "baseball:1",
    leagues: [{ key: "baseball:1", label: "MLB" }],
  },
  {
    key: "hockey",
    label: "Hockey",
    icon: "🏒",
    oddsKey: "hockey:57",
    leagues: [{ key: "hockey:57", label: "NHL" }],
  },
];

export const ALL_LEAGUE_KEYS = SPORTS.flatMap((s) => s.leagues.map((l) => l.key));
export const FEATURED_KEYS = [
  "football:39",
  "football:140",
  "football:2",
  "basketball:12",
  "american-football:1",
  "baseball:1",
];

/** Moneda activa de la cuenta (se define según el país elegido al registrarse). */
let activeCurrency = "USD";
const listeners = new Set<() => void>();

export const setActiveCurrency = (code?: string | null) => {
  const next = code || "USD";
  if (next === activeCurrency) return;
  activeCurrency = next;
  listeners.forEach((l) => l());
};

export const getActiveCurrency = () => activeCurrency;

export const subscribeCurrency = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const money = (n: number, currency: string = activeCurrency) => {
  try {
    return new Intl.NumberFormat("es-ES", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Number(n));
  } catch {
    return `${currency} ${Number(n).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
};


export const shortTeam = (name: string) => name.replace(/\s+FC$|^FC\s+/i, "");
