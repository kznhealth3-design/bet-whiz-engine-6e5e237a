ALTER TABLE public.vip_picks ADD COLUMN IF NOT EXISTS group_id uuid NOT NULL DEFAULT gen_random_uuid();
CREATE INDEX IF NOT EXISTS vip_picks_group_id_idx ON public.vip_picks (group_id);