import { useQuery } from "@tanstack/react-query";
import { getRates } from "@/lib/fx.functions";
import { fallbackFxRate } from "@/lib/fx-fallback";
import { useApp } from "@/lib/store";

/** Minimum deposit expressed in USD (converted to the user's local currency). */
export const MIN_DEPOSIT_USD = 30;

/**
 * Live USD → account currency conversion. Rates refresh every few hours from the
 * server (cached in the database so they stay available offline).
 */
export function useFx() {
  const { currency } = useApp();
  const { data } = useQuery({
    queryKey: ["fx-rates"],
    queryFn: () => getRates(),
    staleTime: 60 * 60 * 1000,
    refetchInterval: 60 * 60 * 1000,
  });

  const liveRate = data?.rates?.[currency];
  const rate = currency === "USD" ? 1 : (liveRate ?? fallbackFxRate(currency));
  const ready = currency === "USD" || Boolean(liveRate) || fallbackFxRate(currency) !== 1;

  const toLocal = (usd: number) => {
    const v = usd * rate;
    return rate >= 50 ? Math.ceil(v) : Math.ceil(v * 100) / 100;
  };

  return { currency, rate, ready, toLocal, updatedAt: data?.updatedAt ?? null };
}
