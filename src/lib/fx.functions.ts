import { createServerFn } from "@tanstack/react-start";
import { loadRates } from "@/lib/fx-rates.server";

export type Rates = { base: "USD"; rates: Record<string, number>; updatedAt: string };

/** Live USD → local currency rates, cached in memory and in the database. */
export const getRates = createServerFn({ method: "GET" }).handler(loadRates);
