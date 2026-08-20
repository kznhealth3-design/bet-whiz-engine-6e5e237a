import promoInsurance from "@/assets/promo-insurance.jpg";
import promoConfidence from "@/assets/promo-confidence.jpg";
import promoParlay from "@/assets/promo-parlay.jpg";
import promoCashout from "@/assets/promo-cashout.jpg";
import promoLive from "@/assets/promo-live.jpg";
import promoVip from "@/assets/promo-vip.jpg";

export const PROMOS = [
  {
    image: promoInsurance,
    id: "p0",
    title: "SEGURO DE",
    highlight: "APUESTAS",
    subtitle: "TE DEVOLVEMOS TUS PÉRDIDAS\nHASTA 5.000 USD AL AÑO",
    cta: "ACTIVAR SEGURO",
    to: "/insurance" as const,
  },
  {
    image: promoConfidence,
    id: "p1",
    title: "APUESTA CON",
    highlight: "CONFIANZA",
    subtitle: "LOS MEJORES EVENTOS,\nLAS MEJORES CUOTAS",
    cta: "APUESTA AHORA",
    to: "/sports" as const,
  },
  {
    image: promoParlay,
    id: "p2",
    title: "COMBINADA",
    highlight: "+50% EXTRA",
    subtitle: "EN TUS COMBINADAS DE\n5 O MÁS SELECCIONES",
    cta: "VER PROMOCIÓN",
    to: "/promotions" as const,
  },
  {
    image: promoCashout,
    id: "p3",
    title: "CASHOUT",
    highlight: "AL INSTANTE",
    subtitle: "RETIRA TU GANANCIA\nANTES DEL FINAL",
    cta: "CONOCER MÁS",
    to: "/promotions" as const,
  },
  {
    image: promoLive,
    id: "p4",
    title: "EN VIVO",
    highlight: "SIN LÍMITES",
    subtitle: "MÁS DE 2.000 EVENTOS\nCADA SEMANA",
    cta: "IR A EN VIVO",
    to: "/live" as const,
  },
  {
    image: promoVip,
    id: "p5",
    title: "MEMBRESÍA",
    highlight: "VIP GOLD",
    subtitle: "CUOTAS MEJORADAS Y\nRETIROS PRIORITARIOS",
    cta: "SUBIR DE PLAN",
    to: "/membership" as const,
  },
];
