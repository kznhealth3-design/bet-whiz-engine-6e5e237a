import { createServerFn } from "@tanstack/react-start";
import { fetchOdds, fetchScores } from "./odds.server";

export const getOdds = createServerFn({ method: "GET" })
  .inputValidator((data: { sportKey: string; limit?: number }) => data)
  .handler(async ({ data }) => fetchOdds(data.sportKey, data.limit ?? 20));

export const getLiveScores = createServerFn({ method: "GET" })
  .inputValidator((data: { sportKey: string }) => data)
  .handler(async ({ data }) => fetchScores(data.sportKey));
