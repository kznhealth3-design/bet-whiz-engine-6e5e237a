export type Sport = {
  key: string;
  label: string;
  icon: string;
  oddsKey: string;
};

export const SPORTS: Sport[] = [
  { key: "futbol", label: "Fútbol", icon: "⚽", oddsKey: "soccer_epl" },
  { key: "baloncesto", label: "Baloncesto", icon: "🏀", oddsKey: "basketball_nba" },
  { key: "tenis", label: "Tenis", icon: "🎾", oddsKey: "tennis_atp_us_open" },
  { key: "esports", label: "eSports", icon: "🎮", oddsKey: "mma_mixed_martial_arts" },
  { key: "boxeo", label: "Boxeo", icon: "🥊", oddsKey: "boxing_boxing" },
  { key: "mas", label: "Más", icon: "▦", oddsKey: "americanfootball_nfl" },
];

export const money = (n: number) =>
  `Bs. ${n.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const shortTeam = (name: string) => name.replace(/\s+FC$|^FC\s+/i, "");
