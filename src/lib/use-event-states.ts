import { useQuery } from "@tanstack/react-query";
import { getEventStates } from "./odds.functions";

export type LiveState = {
  id: string;
  live: boolean;
  completed: boolean;
  homeScore: number | null;
  awayScore: number | null;
  commenceTime: string;
  clock?: string | null;
  statusDetail?: string | null;
};

/** Live status + score for a set of event ids, refreshed while the app is open. */
export function useEventStates(eventIds: (string | null | undefined)[]) {
  const ids = [...new Set(eventIds.filter((i): i is string => !!i))].sort();
  const { data } = useQuery({
    queryKey: ["event-states", ids],
    enabled: ids.length > 0,
    queryFn: () => getEventStates({ data: { eventIds: ids } }),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
  return new Map<string, LiveState>((data ?? []).map((e) => [e.id, e as LiveState]));
}
