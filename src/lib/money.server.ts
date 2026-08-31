/**
 * Conversión y formato de importes del lado del servidor (correos y
 * notificaciones). Los precios internos están en USD; el usuario siempre ve la
 * moneda de su cuenta.
 * Server-only: nunca importar desde componentes.
 */

import { fallbackFxRate } from "@/lib/fx-fallback";

const KEY = "fx-usd-rates";

type Rates = { base: "USD"; rates: Record<string, number>; updatedAt: string };

async function rates(): Promise<Record<string, number>> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  try {
    const { data } = await supabaseAdmin
      .from("feed_cache")
      .select("payload")
      .eq("key", KEY)
      .maybeSingle();
    const v = (data?.payload as { v?: Rates } | null)?.v;
    if (v?.rates) return v.rates;
  } catch {
    /* ignore */
  }
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD");
    const json = (await res.json()) as { rates?: Record<string, number> };
    if (json.rates) return json.rates;
  } catch {
    /* ignore */
  }
  return { USD: 1 };
}

export function formatMoney(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat("es-ES", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString("es-ES", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
}

/**
 * Devuelve un formateador en la moneda de la cuenta del usuario:
 * `fmt(250)` → "250,00 US$" / "1.050.000,00 COP".
 */
export async function moneyFor(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  let currency = "USD";
  try {
    const { data } = await supabaseAdmin
      .from("profiles")
      .select("currency")
      .eq("id", userId)
      .maybeSingle();
    if (data?.currency) currency = data.currency;
  } catch {
    /* ignore */
  }
  const table = currency === "USD" ? { USD: 1 } : await rates();
  const rate = currency === "USD" ? 1 : (table[currency] ?? fallbackFxRate(currency));
  const toLocal = (usd: number) => {
    const v = usd * rate;
    return rate >= 50 ? Math.ceil(v) : Math.ceil(v * 100) / 100;
  };
  return {
    currency,
    rate,
    toLocal,
    /** USD → texto en la moneda del usuario. */
    fmt: (usd: number) => formatMoney(toLocal(usd), currency),
    /** Importe ya en moneda local → texto. */
    fmtLocal: (amount: number) => formatMoney(amount, currency),
  };
}
