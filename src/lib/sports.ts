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
    oddsKey: "soccer_epl",
    leagues: [
      { key: "soccer_epl", label: "Premier League" },
      { key: "soccer_spain_la_liga", label: "LaLiga" },
      { key: "soccer_italy_serie_a", label: "Serie A" },
      { key: "soccer_germany_bundesliga", label: "Bundesliga" },
      { key: "soccer_france_ligue_one", label: "Ligue 1" },
      { key: "soccer_uefa_champs_league", label: "Champions League" },
      { key: "soccer_uefa_europa_league", label: "Europa League" },
      { key: "soccer_conmebol_copa_libertadores", label: "Copa Libertadores" },
      { key: "soccer_brazil_campeonato", label: "Brasileirão" },
      { key: "soccer_argentina_primera_division", label: "Liga Argentina" },
      { key: "soccer_mexico_ligamx", label: "Liga MX" },
      { key: "soccer_usa_mls", label: "MLS" },
    ],
  },
  {
    key: "baloncesto",
    label: "Baloncesto",
    icon: "🏀",
    oddsKey: "basketball_nba",
    leagues: [
      { key: "basketball_nba", label: "NBA" },
      { key: "basketball_euroleague", label: "Euroliga" },
      { key: "basketball_ncaab", label: "NCAAB" },
      { key: "basketball_wnba", label: "WNBA" },
    ],
  },
  {
    key: "tenis",
    label: "Tenis",
    icon: "🎾",
    oddsKey: "tennis_atp_us_open",
    leagues: [
      { key: "tennis_atp_us_open", label: "ATP US Open" },
      { key: "tennis_atp_wimbledon", label: "ATP Wimbledon" },
      { key: "tennis_atp_french_open", label: "ATP Roland Garros" },
      { key: "tennis_atp_aus_open_singles", label: "ATP Australian Open" },
      { key: "tennis_wta_us_open", label: "WTA US Open" },
    ],
  },
  {
    key: "americano",
    label: "Fútbol Am.",
    icon: "🏈",
    oddsKey: "americanfootball_nfl",
    leagues: [
      { key: "americanfootball_nfl", label: "NFL" },
      { key: "americanfootball_ncaaf", label: "NCAAF" },
    ],
  },
  {
    key: "beisbol",
    label: "Béisbol",
    icon: "⚾",
    oddsKey: "baseball_mlb",
    leagues: [{ key: "baseball_mlb", label: "MLB" }],
  },
  {
    key: "hockey",
    label: "Hockey",
    icon: "🏒",
    oddsKey: "icehockey_nhl",
    leagues: [{ key: "icehockey_nhl", label: "NHL" }],
  },
  {
    key: "boxeo",
    label: "Boxeo / MMA",
    icon: "🥊",
    oddsKey: "mma_mixed_martial_arts",
    leagues: [
      { key: "boxing_boxing", label: "Boxeo" },
      { key: "mma_mixed_martial_arts", label: "MMA / UFC" },
    ],
  },
];

export const ALL_LEAGUE_KEYS = SPORTS.flatMap((s) => s.leagues.map((l) => l.key));
export const FEATURED_KEYS = [
  "soccer_epl",
  "soccer_spain_la_liga",
  "soccer_uefa_champs_league",
  "basketball_nba",
  "americanfootball_nfl",
  "baseball_mlb",
];

export const money = (n: number) =>
  `Bs. ${Number(n).toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const shortTeam = (name: string) => name.replace(/\s+FC$|^FC\s+/i, "");
