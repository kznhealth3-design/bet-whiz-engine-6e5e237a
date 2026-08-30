ALTER TABLE public.vip_picks
  ADD COLUMN IF NOT EXISTS result text,
  ADD COLUMN IF NOT EXISTS resolved_pick text,
  ADD COLUMN IF NOT EXISTS resolved_point numeric,
  ADD COLUMN IF NOT EXISTS resolved_odds numeric,
  ADD COLUMN IF NOT EXISTS score_summary text,
  ADD COLUMN IF NOT EXISTS settled_at timestamptz;

CREATE INDEX IF NOT EXISTS vip_picks_settled_at_idx ON public.vip_picks (settled_at DESC) WHERE settled_at IS NOT NULL;