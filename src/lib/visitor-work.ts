export const VISITOR_PULSE_INTERVAL = 120_000;

/** No timer survives the page, and hidden tabs never start work. */
export function startVisitorWork(
  run: () => Promise<unknown>,
  visible: () => boolean,
  schedule: (callback: () => void, interval: number) => () => void,
) {
  let running = false;
  let stopped = false;
  const tick = async () => {
    if (stopped || running || !visible()) return;
    running = true;
    try { await run(); }
    catch { /* Retry only on a later visible visit tick. */ }
    finally { running = false; }
  };
  void tick();
  const cancel = schedule(() => { void tick(); }, VISITOR_PULSE_INTERVAL);
  return { tick, stop: () => { stopped = true; cancel(); } };
}