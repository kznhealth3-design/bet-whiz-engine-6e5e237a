export const TELEGRAM_VIP_URL = "https://t.me/+9yyMtl4Imb5jZDc0";
export const INSURANCE_PRICE = 250;
export const INSURANCE_MAX_REFUND = 5000;

export type PlanKey = "estandar" | "premium" | "ultimate";

export type Plan = {
  key: PlanKey;
  label: string;
  days: number;
  price: number;
  tagline: string;
};

export const MEMBERSHIP_PLANS: Plan[] = [
  {
    key: "estandar",
    label: "Estándar",
    days: 30,
    price: 100,
    tagline: "Pronósticos VIP y grupo de Telegram por 30 días.",
  },
  {
    key: "premium",
    label: "Premium",
    days: 60,
    price: 180,
    tagline: "60 días de acceso + cuotas mejoradas y cashout sin comisión.",
  },
  {
    key: "ultimate",
    label: "Ultimate",
    days: 90,
    price: 250,
    tagline: "90 días, retiros prioritarios y atención personalizada 24/7.",
  },
];

export const planOf = (key?: string | null): Plan =>
  MEMBERSHIP_PLANS.find((p) => p.key === key) ?? MEMBERSHIP_PLANS[0]!;

/** Membership price kept for legacy imports (Estándar). */
export const MEMBERSHIP_PRICE = MEMBERSHIP_PLANS[0]!.price;

/** Precios fijos en bolivianos (BOB): solo aplican a cuentas de Bolivia. */
export const BOLIVIA_PLAN_PRICES: Record<PlanKey, number> = {
  estandar: 650,
  premium: 1200,
  ultimate: 2100,
};

/** True si el código de país corresponde a Bolivia. */
export const isBolivia = (country?: string | null): boolean =>
  ["BO", "BOL", "BOLIVIA"].includes((country ?? "").trim().toUpperCase());

/**
 * Precio de un plan en la moneda de la cuenta.
 * Bolivia usa precios fijos en Bs; el resto convierte desde USD.
 */
export const planPriceLocal = (
  planKey: PlanKey,
  usd: number,
  country: string | null | undefined,
  toLocal: (usd: number) => number,
): number => (isBolivia(country) ? BOLIVIA_PLAN_PRICES[planKey] : toLocal(usd));

export type Country = { code: string; name: string; currency: string; dial: string };

/** Países hispanohablantes con su moneda oficial. */
export const COUNTRIES: Country[] = [
  { code: "AR", name: "Argentina", currency: "ARS", dial: "+54" },
  { code: "BO", name: "Bolivia", currency: "BOB", dial: "+591" },
  { code: "CL", name: "Chile", currency: "CLP", dial: "+56" },
  { code: "CO", name: "Colombia", currency: "COP", dial: "+57" },
  { code: "CR", name: "Costa Rica", currency: "CRC", dial: "+506" },
  { code: "CU", name: "Cuba", currency: "CUP", dial: "+53" },
  { code: "DO", name: "República Dominicana", currency: "DOP", dial: "+1809" },
  { code: "EC", name: "Ecuador", currency: "USD", dial: "+593" },
  { code: "SV", name: "El Salvador", currency: "USD", dial: "+503" },
  { code: "ES", name: "España", currency: "EUR", dial: "+34" },
  { code: "GQ", name: "Guinea Ecuatorial", currency: "XAF", dial: "+240" },
  { code: "GT", name: "Guatemala", currency: "GTQ", dial: "+502" },
  { code: "HN", name: "Honduras", currency: "HNL", dial: "+504" },
  { code: "MX", name: "México", currency: "MXN", dial: "+52" },
  { code: "NI", name: "Nicaragua", currency: "NIO", dial: "+505" },
  { code: "PA", name: "Panamá", currency: "PAB", dial: "+507" },
  { code: "PY", name: "Paraguay", currency: "PYG", dial: "+595" },
  { code: "PE", name: "Perú", currency: "PEN", dial: "+51" },
  { code: "PR", name: "Puerto Rico", currency: "USD", dial: "+1787" },
  { code: "UY", name: "Uruguay", currency: "UYU", dial: "+598" },
  { code: "VE", name: "Venezuela", currency: "VES", dial: "+58" },
];

export const countryOf = (code?: string | null): Country | undefined =>
  COUNTRIES.find((c) => c.code === code);
