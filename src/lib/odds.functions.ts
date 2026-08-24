import { createServerFn } from "@tanstack/react-start";
import {
  fetchOdds,
  fetchOddsMulti,
  fetchScores,
  fetchScoresMulti,
  fetchSportsCatalog,
  getApiState,
} from "./odds.server";

export const getOdds = createServerFn({ method: "GET" })
  .inputValidator((data: { sportKey: string; limit?: number }) => data)
  .handler(async ({ data }) => fetchOdds(data.sportKey, data.limit ?? 40));

export const getOddsMulti = createServerFn({ method: "GET" })
  .inputValidator((data: { sportKeys: string[]; limit?: number }) => data)
  .handler(async ({ data }) => fetchOddsMulti(data.sportKeys, data.limit ?? 60));

export const getLiveScores = createServerFn({ method: "GET" })
  .inputValidator((data: { sportKey: string }) => data)
  .handler(async ({ data }) => fetchScores(data.sportKey));

export const getLiveScoresMulti = createServerFn({ method: "GET" })
  .inputValidator((data: { sportKeys: string[] }) => data)
  .handler(async ({ data }) => fetchScoresMulti(data.sportKeys));

export const getSportsCatalog = createServerFn({ method: "GET" }).handler(async () =>
  fetchSportsCatalog(),
);

export const getOddsApiStatus = createServerFn({ method: "GET" }).handler(async () => {
  const hasKey = Boolean(process.env["API_FOOTBALL_KEY"]);
  const state = getApiState();
  if (!hasKey)
    return { ok: false, remaining: 0, message: "Falta la clave de la API de datos deportivos." };
  return state;
});

export const getEventStates = createServerFn({ method: "GET" })
  .inputValidator((data: { eventIds: string[] }) => data)
  .handler(async ({ data }) => {
    const { fetchEventStates } = await import("./odds.server");
    return fetchEventStates(data.eventIds);
  });

export const getEvent = createServerFn({ method: "GET" })
  .inputValidator((data: { eventId: string }) => data)
  .handler(async ({ data }) => {
    const { fetchEventResults } = await import("./odds.server");
    const [ev] = await fetchEventResults([data.eventId], 60_000);
    return ev ?? null;
  });
