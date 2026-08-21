export type Sport = {
  key: string;
  label: string;
  icon: string;
  /** primary league key used for scores */
  oddsKey: string;
  /** all league keys fetched for this sport */
  leagues: { key: string; label: string }[];
};

/** Liga comodín: trae todos los partidos del deporte, sin filtrar por competición. */
const all = (sport: string, label = "Todos los partidos") => ({ key: `${sport}:`, label });

export const SPORTS: Sport[] = [
  {
    key: "futbol",
    label: "Fútbol",
    icon: "⚽",
    oddsKey: "football:39",
    leagues: [
      all("football"),
      // Competiciones internacionales
      { key: "football:2", label: "UEFA Champions League" },
      { key: "football:3", label: "UEFA Europa League" },
      { key: "football:848", label: "UEFA Conference League" },
      { key: "football:13", label: "Copa Libertadores" },
      { key: "football:11", label: "Copa Sudamericana" },
      { key: "football:16", label: "Concacaf Champions Cup" },
      { key: "football:17", label: "AFC Champions League" },
      { key: "football:12", label: "CAF Champions League" },
      { key: "football:1", label: "Copa del Mundo" },
      { key: "football:4", label: "Eurocopa" },
      { key: "football:9", label: "Copa América" },
      { key: "football:6", label: "Copa Africana" },
      { key: "football:5", label: "UEFA Nations League" },
      { key: "football:15", label: "Mundial de Clubes" },
      { key: "football:10", label: "Amistosos internacionales" },
      // Europa
      { key: "football:39", label: "Premier League (Inglaterra)" },
      { key: "football:40", label: "Championship (Inglaterra)" },
      { key: "football:45", label: "FA Cup (Inglaterra)" },
      { key: "football:140", label: "LaLiga (España)" },
      { key: "football:141", label: "LaLiga 2 (España)" },
      { key: "football:143", label: "Copa del Rey (España)" },
      { key: "football:135", label: "Serie A (Italia)" },
      { key: "football:136", label: "Serie B (Italia)" },
      { key: "football:137", label: "Coppa Italia" },
      { key: "football:78", label: "Bundesliga (Alemania)" },
      { key: "football:79", label: "2. Bundesliga (Alemania)" },
      { key: "football:81", label: "DFB Pokal (Alemania)" },
      { key: "football:61", label: "Ligue 1 (Francia)" },
      { key: "football:62", label: "Ligue 2 (Francia)" },
      { key: "football:66", label: "Copa de Francia" },
      { key: "football:88", label: "Eredivisie (Países Bajos)" },
      { key: "football:94", label: "Primeira Liga (Portugal)" },
      { key: "football:144", label: "Jupiler Pro League (Bélgica)" },
      { key: "football:203", label: "Süper Lig (Turquía)" },
      { key: "football:197", label: "Super League (Grecia)" },
      { key: "football:179", label: "Premiership (Escocia)" },
      { key: "football:207", label: "Super League (Suiza)" },
      { key: "football:218", label: "Bundesliga (Austria)" },
      { key: "football:106", label: "Ekstraklasa (Polonia)" },
      { key: "football:345", label: "Fortuna Liga (Chequia)" },
      { key: "football:332", label: "Superliga (Eslovaquia)" },
      { key: "football:373", label: "PrvaLiga (Eslovenia)" },
      { key: "football:271", label: "NB I (Hungría)" },
      { key: "football:283", label: "Liga I (Rumanía)" },
      { key: "football:172", label: "Parva Liga (Bulgaria)" },
      { key: "football:210", label: "HNL (Croacia)" },
      { key: "football:286", label: "Superliga (Serbia)" },
      { key: "football:103", label: "Eliteserien (Noruega)" },
      { key: "football:113", label: "Allsvenskan (Suecia)" },
      { key: "football:119", label: "Superliga (Dinamarca)" },
      { key: "football:244", label: "Veikkausliiga (Finlandia)" },
      { key: "football:164", label: "Úrvalsdeild (Islandia)" },
      { key: "football:357", label: "Premier Division (Irlanda)" },
      { key: "football:318", label: "First Division (Chipre)" },
      { key: "football:235", label: "Premier Liga (Rusia)" },
      { key: "football:333", label: "Premier League (Ucrania)" },
      // América
      { key: "football:253", label: "MLS (Estados Unidos)" },
      { key: "football:262", label: "Liga MX (México)" },
      { key: "football:263", label: "Liga de Expansión MX" },
      { key: "football:71", label: "Brasileirão Serie A" },
      { key: "football:72", label: "Brasileirão Serie B" },
      { key: "football:73", label: "Copa do Brasil" },
      { key: "football:128", label: "Liga Profesional (Argentina)" },
      { key: "football:129", label: "Primera Nacional (Argentina)" },
      { key: "football:130", label: "Copa Argentina" },
      { key: "football:239", label: "Primera A (Colombia)" },
      { key: "football:242", label: "Liga Pro (Ecuador)" },
      { key: "football:265", label: "Primera División (Chile)" },
      { key: "football:281", label: "Liga 1 (Perú)" },
      { key: "football:268", label: "Primera División (Uruguay)" },
      { key: "football:250", label: "División Profesional (Paraguay)" },
      { key: "football:344", label: "División Profesional (Bolivia)" },
      { key: "football:299", label: "Liga FUTVE (Venezuela)" },
      { key: "football:302", label: "Primera División (El Salvador)" },
      { key: "football:322", label: "Liga Nacional (Honduras)" },
      { key: "football:337", label: "Liga Nacional (Guatemala)" },
      { key: "football:162", label: "Primera División (Costa Rica)" },
      { key: "football:351", label: "LPF (Panamá)" },
      { key: "football:339", label: "Primera División (Nicaragua)" },
      { key: "football:154", label: "Liga Dominicana" },
      { key: "football:22", label: "Copa Oro (Concacaf)" },
      // África, Asia y Oceanía
      { key: "football:307", label: "Saudi Pro League (Arabia Saudí)" },
      { key: "football:301", label: "Pro League (Emiratos Árabes)" },
      { key: "football:305", label: "Stars League (Catar)" },
      { key: "football:290", label: "Persian Gulf Pro League (Irán)" },
      { key: "football:383", label: "Ligat ha'Al (Israel)" },
      { key: "football:98", label: "J1 League (Japón)" },
      { key: "football:292", label: "K League 1 (Corea del Sur)" },
      { key: "football:169", label: "Super League (China)" },
      { key: "football:323", label: "Indian Super League (India)" },
      { key: "football:188", label: "A-League (Australia)" },
      { key: "football:233", label: "Premier League (Egipto)" },
      { key: "football:200", label: "Botola Pro (Marruecos)" },
      { key: "football:202", label: "Ligue 1 (Túnez)" },
      { key: "football:186", label: "Ligue 1 (Argelia)" },
      { key: "football:288", label: "Premier Division (Sudáfrica)" },
    ],
  },

  {
    key: "baloncesto",
    label: "Baloncesto",
    icon: "🏀",
    oddsKey: "basketball:12",
    leagues: [
      all("basketball"),
      { key: "basketball:12", label: "NBA (Estados Unidos)" },
      { key: "basketball:120", label: "EuroLeague" },
      { key: "basketball:117", label: "Liga ACB (España)" },
      { key: "basketball:52", label: "Lega A (Italia)" },
      { key: "basketball:2", label: "NBL (Australia)" },
      { key: "basketball:65", label: "Pro A (Francia)" },
      { key: "basketball:81", label: "BBL (Alemania)" },
      { key: "basketball:25", label: "NBB (Brasil)" },
      { key: "basketball:31", label: "Liga Nacional (Argentina)" },
      { key: "basketball:76", label: "LNBP (México)" },
    ],
  },
  {
    key: "americano",
    label: "Fútbol Am.",
    icon: "🏈",
    oddsKey: "american-football:1",
    leagues: [
      all("american-football"),
      { key: "american-football:1", label: "NFL" },
      { key: "american-football:2", label: "NCAA" },
    ],
  },
  {
    key: "beisbol",
    label: "Béisbol",
    icon: "⚾",
    oddsKey: "baseball:1",
    leagues: [
      all("baseball"),
      { key: "baseball:1", label: "MLB (Estados Unidos)" },
      { key: "baseball:2", label: "NPB (Japón)" },
      { key: "baseball:5", label: "KBO (Corea del Sur)" },
      { key: "baseball:11", label: "LMB (México)" },
      { key: "baseball:19", label: "Serie del Caribe" },
    ],
  },
  {
    key: "hockey",
    label: "Hockey",
    icon: "🏒",
    oddsKey: "hockey:57",
    leagues: [
      all("hockey"),
      { key: "hockey:57", label: "NHL (Norteamérica)" },
      { key: "hockey:35", label: "KHL (Rusia)" },
      { key: "hockey:20", label: "DEL (Alemania)" },
      { key: "hockey:41", label: "Liiga (Finlandia)" },
      { key: "hockey:52", label: "SHL (Suecia)" },
    ],
  },
  {
    key: "voleibol",
    label: "Voleibol",
    icon: "🏐",
    oddsKey: "volleyball:",
    leagues: [
      all("volleyball"),
      { key: "volleyball:65", label: "SuperLega (Italia)" },
      { key: "volleyball:87", label: "Superliga (Brasil)" },
      { key: "volleyball:113", label: "Superliga (España)" },
    ],
  },
  {
    key: "balonmano",
    label: "Balonmano",
    icon: "🤾",
    oddsKey: "handball:",
    leagues: [
      all("handball"),
      { key: "handball:36", label: "Liga ASOBAL (España)" },
      { key: "handball:32", label: "Bundesliga (Alemania)" },
      { key: "handball:64", label: "EHF Champions League" },
    ],
  },
  {
    key: "rugby",
    label: "Rugby",
    icon: "🏉",
    oddsKey: "rugby:",
    leagues: [
      all("rugby"),
      { key: "rugby:16", label: "Six Nations" },
      { key: "rugby:13", label: "Top 14 (Francia)" },
      { key: "rugby:51", label: "Premiership (Inglaterra)" },
    ],
  },
];

export const ALL_LEAGUE_KEYS = SPORTS.flatMap((s) => s.leagues.map((l) => l.key));
export const FEATURED_KEYS = [
  "football:39",
  "football:140",
  "football:135",
  "football:2",
  "football:128",
  "football:71",
  "football:262",
  "basketball:12",
  "american-football:1",
  "baseball:1",
  "hockey:57",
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
