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
    oddsKey: "soccer:eng.1",
    leagues: [
      all("soccer"),
      // Competiciones internacionales
      { key: "soccer:uefa.champions", label: "UEFA Champions League" },
      { key: "soccer:uefa.europa", label: "UEFA Europa League" },
      { key: "soccer:uefa.europa.conf", label: "UEFA Conference League" },
      { key: "soccer:uefa.super_cup", label: "Supercopa de Europa" },
      { key: "soccer:uefa.nations", label: "UEFA Nations League" },
      { key: "soccer:uefa.euro", label: "Eurocopa" },
      { key: "soccer:conmebol.libertadores", label: "Copa Libertadores" },
      { key: "soccer:conmebol.sudamericana", label: "Copa Sudamericana" },
      { key: "soccer:conmebol.recopa", label: "Recopa Sudamericana" },
      { key: "soccer:conmebol.america", label: "Copa América" },
      { key: "soccer:concacaf.champions_cup", label: "Concacaf Champions Cup" },
      { key: "soccer:concacaf.gold", label: "Copa Oro" },
      { key: "soccer:concacaf.nations.league", label: "Liga de Naciones Concacaf" },
      { key: "soccer:concacaf.leagues.cup", label: "Leagues Cup" },
      { key: "soccer:concacaf.central.american.cup", label: "Copa Centroamericana" },
      { key: "soccer:afc.champions", label: "AFC Champions League" },
      { key: "soccer:afc.asian.cup", label: "Copa Asiática" },
      { key: "soccer:caf.champions", label: "CAF Champions League" },
      { key: "soccer:caf.nations", label: "Copa Africana de Naciones" },
      { key: "soccer:fifa.world", label: "Copa del Mundo" },
      { key: "soccer:fifa.cwc", label: "Mundial de Clubes" },
      { key: "soccer:fifa.friendly", label: "Amistosos internacionales" },
      { key: "soccer:club.friendly", label: "Amistosos de clubes" },
      // Europa
      { key: "soccer:eng.1", label: "Premier League (Inglaterra)" },
      { key: "soccer:eng.2", label: "Championship (Inglaterra)" },
      { key: "soccer:eng.3", label: "League One (Inglaterra)" },
      { key: "soccer:eng.4", label: "League Two (Inglaterra)" },
      { key: "soccer:eng.fa", label: "FA Cup (Inglaterra)" },
      { key: "soccer:eng.league_cup", label: "Carabao Cup (Inglaterra)" },
      { key: "soccer:esp.1", label: "LaLiga (España)" },
      { key: "soccer:esp.2", label: "LaLiga 2 (España)" },
      { key: "soccer:esp.copa_del_rey", label: "Copa del Rey (España)" },
      { key: "soccer:ita.1", label: "Serie A (Italia)" },
      { key: "soccer:ita.2", label: "Serie B (Italia)" },
      { key: "soccer:ita.coppa_italia", label: "Coppa Italia" },
      { key: "soccer:ger.1", label: "Bundesliga (Alemania)" },
      { key: "soccer:ger.2", label: "2. Bundesliga (Alemania)" },
      { key: "soccer:ger.dfb_pokal", label: "DFB Pokal (Alemania)" },
      { key: "soccer:fra.1", label: "Ligue 1 (Francia)" },
      { key: "soccer:fra.2", label: "Ligue 2 (Francia)" },
      { key: "soccer:fra.coupe_de_france", label: "Copa de Francia" },
      { key: "soccer:por.1", label: "Primeira Liga (Portugal)" },
      { key: "soccer:ned.1", label: "Eredivisie (Países Bajos)" },
      { key: "soccer:ned.2", label: "Eerste Divisie (Países Bajos)" },
      { key: "soccer:bel.1", label: "Jupiler Pro League (Bélgica)" },
      { key: "soccer:tur.1", label: "Süper Lig (Turquía)" },
      { key: "soccer:gre.1", label: "Super League (Grecia)" },
      { key: "soccer:sco.1", label: "Premiership (Escocia)" },
      { key: "soccer:sco.2", label: "Championship (Escocia)" },
      { key: "soccer:aut.1", label: "Bundesliga (Austria)" },
      { key: "soccer:swe.1", label: "Allsvenskan (Suecia)" },
      { key: "soccer:den.1", label: "Superliga (Dinamarca)" },
      { key: "soccer:nor.1", label: "Eliteserien (Noruega)" },
      { key: "soccer:rus.1", label: "Premier Liga (Rusia)" },
      // América
      { key: "soccer:usa.1", label: "MLS (Estados Unidos)" },
      { key: "soccer:usa.open", label: "US Open Cup" },
      { key: "soccer:usa.usl.1", label: "USL Championship" },
      { key: "soccer:mex.1", label: "Liga MX (México)" },
      { key: "soccer:mex.2", label: "Liga de Expansión MX" },
      { key: "soccer:arg.1", label: "Liga Profesional (Argentina)" },
      { key: "soccer:arg.2", label: "Primera Nacional (Argentina)" },
      { key: "soccer:arg.copa", label: "Copa Argentina" },
      { key: "soccer:bra.1", label: "Brasileirão Serie A" },
      { key: "soccer:bra.2", label: "Brasileirão Serie B" },
      { key: "soccer:bra.copa_do_brazil", label: "Copa do Brasil" },
      { key: "soccer:chi.1", label: "Primera División (Chile)" },
      { key: "soccer:col.1", label: "Primera A (Colombia)" },
      { key: "soccer:col.copa", label: "Copa Colombia" },
      { key: "soccer:per.1", label: "Liga 1 (Perú)" },
      { key: "soccer:par.1", label: "División Profesional (Paraguay)" },
      { key: "soccer:ecu.1", label: "Liga Pro (Ecuador)" },
      { key: "soccer:ven.1", label: "Liga FUTVE (Venezuela)" },
      { key: "soccer:bol.1", label: "División Profesional (Bolivia)" },
      { key: "soccer:uru.1", label: "Primera División (Uruguay)" },
      { key: "soccer:uru.2", label: "Segunda División (Uruguay)" },
      { key: "soccer:crc.1", label: "Primera División (Costa Rica)" },
      { key: "soccer:gua.1", label: "Liga Nacional (Guatemala)" },
      { key: "soccer:hon.1", label: "Liga Nacional (Honduras)" },
      { key: "soccer:slv.1", label: "Primera División (El Salvador)" },
      // Resto del mundo
      { key: "soccer:ksa.1", label: "Saudi Pro League (Arabia Saudí)" },
      { key: "soccer:ksa.kings.cup", label: "Copa del Rey (Arabia Saudí)" },
      { key: "soccer:jpn.1", label: "J1 League (Japón)" },
      { key: "soccer:chn.1", label: "Super League (China)" },
      { key: "soccer:ind.1", label: "Indian Super League (India)" },
      { key: "soccer:aus.1", label: "A-League (Australia)" },
      { key: "soccer:rsa.1", label: "Premier Division (Sudáfrica)" },
      { key: "soccer:afc.cup", label: "AFC Champions League Two" },
      { key: "soccer:aff.championship", label: "Campeonato ASEAN" },
      { key: "soccer:caf.confed", label: "CAF Confederation Cup" },
      { key: "soccer:global.gulf_cup", label: "Copa del Golfo" },
      // Copas y divisiones adicionales
      { key: "soccer:eng.5", label: "National League (Inglaterra)" },
      { key: "soccer:eng.trophy", label: "EFL Trophy (Inglaterra)" },
      { key: "soccer:por.taca.portugal", label: "Taça de Portugal" },
      { key: "soccer:ned.cup", label: "KNVB Beker (Países Bajos)" },
      { key: "soccer:sco.tennents", label: "Copa de Escocia" },
      { key: "soccer:sco.cis", label: "Copa de la Liga (Escocia)" },
      { key: "soccer:arg.3", label: "Primera B (Argentina)" },
      { key: "soccer:bra.camp.paulista", label: "Campeonato Paulista (Brasil)" },
      { key: "soccer:bra.camp.carioca", label: "Campeonato Carioca (Brasil)" },
      { key: "soccer:chi.copa_chi", label: "Copa Chile" },
      { key: "soccer:bol.copa", label: "Copa Bolivia" },
      { key: "soccer:usa.usl.l1", label: "USL League One" },
      { key: "soccer:usa.nwsl", label: "NWSL (Estados Unidos)" },
      { key: "soccer:usa.ncaa.m.1", label: "NCAA Fútbol (Estados Unidos)" },
      { key: "soccer:eng.w.1", label: "Women's Super League (Inglaterra)" },
      { key: "soccer:esp.w.1", label: "Liga F (España)" },
      { key: "soccer:uefa.wchampions", label: "UEFA Women's Champions League" },
      // Clasificatorias
      { key: "soccer:uefa.champions_qual", label: "Clasificación Champions League" },
      { key: "soccer:uefa.europa_qual", label: "Clasificación Europa League" },
      { key: "soccer:uefa.europa.conf_qual", label: "Clasificación Conference League" },
      { key: "soccer:fifa.worldq.uefa", label: "Clasificación Mundial (UEFA)" },
      { key: "soccer:fifa.worldq.conmebol", label: "Clasificación Mundial (CONMEBOL)" },
      { key: "soccer:fifa.worldq.concacaf", label: "Clasificación Mundial (Concacaf)" },
      { key: "soccer:fifa.worldq.afc", label: "Clasificación Mundial (AFC)" },
      { key: "soccer:fifa.worldq.caf", label: "Clasificación Mundial (CAF)" },
    ],
  },

  {
    key: "baloncesto",
    label: "Baloncesto",
    icon: "🏀",
    oddsKey: "basketball:nba",
    leagues: [
      all("basketball"),
      { key: "basketball:nba", label: "NBA (Estados Unidos)" },
      { key: "basketball:wnba", label: "WNBA (Estados Unidos)" },
      { key: "basketball:euroleague", label: "EuroLeague" },
      { key: "basketball:acb", label: "Liga ACB (España)" },
      { key: "basketball:lba", label: "Lega A (Italia)" },
      { key: "basketball:nbb", label: "NBB (Brasil)" },
      { key: "basketball:nbl", label: "NBL (Australia)" },
      { key: "basketball:fiba-americas", label: "FIBA Américas" },
      { key: "basketball:mens-college-basketball", label: "NCAA (Estados Unidos)" },
    ],
  },
  {
    key: "americano",
    label: "Fútbol Am.",
    icon: "🏈",
    oddsKey: "football:nfl",
    leagues: [
      all("football"),
      { key: "football:nfl", label: "NFL" },
      { key: "football:college-football", label: "NCAA Football" },
      { key: "football:cfl", label: "CFL (Canadá)" },
      { key: "football:ufl", label: "UFL" },
    ],
  },
  {
    key: "beisbol",
    label: "Béisbol",
    icon: "⚾",
    oddsKey: "baseball:mlb",
    leagues: [
      all("baseball"),
      { key: "baseball:mlb", label: "MLB (Estados Unidos)" },
      { key: "baseball:caribbean-series", label: "Serie del Caribe" },
      { key: "baseball:mexican-winter-league", label: "Liga Mexicana del Pacífico" },
      { key: "baseball:venezuelan-winter-league", label: "LVBP (Venezuela)" },
      { key: "baseball:dominican-winter-league", label: "LIDOM (Rep. Dominicana)" },
      { key: "baseball:puerto-rican-winter-league", label: "LBPRC (Puerto Rico)" },
      { key: "baseball:world-baseball-classic", label: "Clásico Mundial" },
    ],
  },
  {
    key: "hockey",
    label: "Hockey",
    icon: "🏒",
    oddsKey: "hockey:nhl",
    leagues: [
      all("hockey"),
      { key: "hockey:nhl", label: "NHL (Norteamérica)" },
      { key: "hockey:mens-college-hockey", label: "NCAA Hockey" },
    ],
  },
];

export const ALL_LEAGUE_KEYS = SPORTS.flatMap((s) => s.leagues.map((l) => l.key));
export const FEATURED_KEYS = [
  "soccer:eng.1",
  "soccer:esp.1",
  "soccer:ita.1",
  "soccer:uefa.champions",
  "soccer:arg.1",
  "soccer:bra.1",
  "soccer:mex.1",
  "soccer:col.1",
  "basketball:nba",
  "football:nfl",
  "baseball:mlb",
  "hockey:nhl",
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
  // es-ES only groups from five digits by default, so 1000 renders as "1000,00".
  // Force grouping to keep every amount readable as "1.000,00".
  const grouping = { useGrouping: "always" as const };
  try {
    return new Intl.NumberFormat("es-ES", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
      ...grouping,
    }).format(Number(n));
  } catch {
    // Some profile currencies are display codes Intl rejects (e.g. "US$").
    // Group thousands the same way the currency path does, then append the code.
    const num = new Intl.NumberFormat("es-ES", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
      ...grouping,
    }).format(Number(n));
    return `${num} ${currency}`;
  }
};


export const shortTeam = (name: string) => name.replace(/\s+FC$|^FC\s+/i, "");
