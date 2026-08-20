export type DemoLive = {
  id: string;
  sport: string;
  league: string;
  minute: string;
  home: string;
  away: string;
  homeScore: number;
  awayScore: number;
  odds: { label: string; value: number }[];
};

export const DEMO_LIVE: DemoLive[] = [
  {
    id: "l1",
    sport: "Fútbol",
    league: "Copa Libertadores",
    minute: "67'",
    home: "Flamengo",
    away: "Palmeiras",
    homeScore: 2,
    awayScore: 1,
    odds: [
      { label: "1", value: 1.45 },
      { label: "X", value: 3.8 },
      { label: "2", value: 6.5 },
    ],
  },
  {
    id: "l2",
    sport: "Fútbol",
    league: "Premier League",
    minute: "45'",
    home: "Manchester City",
    away: "Liverpool",
    homeScore: 1,
    awayScore: 0,
    odds: [
      { label: "1", value: 1.75 },
      { label: "X", value: 3.6 },
      { label: "2", value: 4.2 },
    ],
  },
  {
    id: "l3",
    sport: "Baloncesto",
    league: "NBA",
    minute: "EN VIVO",
    home: "Lakers",
    away: "Boston Celtics",
    homeScore: 58,
    awayScore: 52,
    odds: [
      { label: "1", value: 1.6 },
      { label: "2", value: 2.25 },
    ],
  },
  {
    id: "l4",
    sport: "Tenis",
    league: "ATP Masters",
    minute: "SET 2",
    home: "C. Alcaraz",
    away: "J. Sinner",
    homeScore: 1,
    awayScore: 1,
    odds: [
      { label: "1", value: 1.85 },
      { label: "2", value: 1.95 },
    ],
  },
];

export type DemoUpcoming = {
  id: string;
  day: string;
  time: string;
  league: string;
  home: string;
  away: string;
  odds: { label: string; value: number }[];
  more: number;
};

export const DEMO_UPCOMING: DemoUpcoming[] = [
  {
    id: "u1",
    day: "Hoy",
    time: "20:00",
    league: "LaLiga",
    home: "Real Madrid",
    away: "Barcelona",
    odds: [
      { label: "1", value: 2.1 },
      { label: "X", value: 3.4 },
      { label: "2", value: 2.9 },
    ],
    more: 128,
  },
  {
    id: "u2",
    day: "Mañana",
    time: "18:30",
    league: "Serie A",
    home: "Juventus",
    away: "AC Milan",
    odds: [
      { label: "1", value: 2.45 },
      { label: "X", value: 3.25 },
      { label: "2", value: 2.6 },
    ],
    more: 112,
  },
  {
    id: "u3",
    day: "Sáb",
    time: "16:00",
    league: "Bundesliga",
    home: "Bayern München",
    away: "Dortmund",
    odds: [
      { label: "1", value: 1.65 },
      { label: "X", value: 4.1 },
      { label: "2", value: 4.5 },
    ],
    more: 96,
  },
];

export const PROMOS = [
  {
    id: "p1",
    title: "APUESTA CON",
    highlight: "CONFIANZA",
    subtitle: "LOS MEJORES EVENTOS,\nLAS MEJORES CUOTAS",
    cta: "APUESTA AHORA",
  },
  {
    id: "p2",
    title: "COMBINADA",
    highlight: "+50% EXTRA",
    subtitle: "EN TUS COMBINADAS DE\n5 O MÁS SELECCIONES",
    cta: "VER PROMOCIÓN",
  },
  {
    id: "p3",
    title: "CASHOUT",
    highlight: "AL INSTANTE",
    subtitle: "RETIRA TU GANANCIA\nANTES DEL FINAL",
    cta: "CONOCER MÁS",
  },
  {
    id: "p4",
    title: "EN VIVO",
    highlight: "SIN LÍMITES",
    subtitle: "MÁS DE 2.000 EVENTOS\nCADA SEMANA",
    cta: "IR A EN VIVO",
  },
  {
    id: "p5",
    title: "MEMBRESÍA",
    highlight: "VIP GOLD",
    subtitle: "CUOTAS MEJORADAS Y\nRETIROS PRIORITARIOS",
    cta: "SUBIR DE PLAN",
  },
];
