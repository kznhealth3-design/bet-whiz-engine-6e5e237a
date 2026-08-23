CREATE INDEX IF NOT EXISTS bet_selections_open_idx
  ON public.bet_selections (result, commence_time)
  WHERE result = 'abierta';

CREATE INDEX IF NOT EXISTS bet_selections_bet_id_idx
  ON public.bet_selections (bet_id);

CREATE INDEX IF NOT EXISTS bets_status_idx
  ON public.bets (status, created_at DESC);