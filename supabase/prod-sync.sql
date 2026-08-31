-- APUESTAVIP · sincronización de esquema para el proyecto de producción (Vercel)
-- Ejecutar UNA vez en el SQL Editor del proyecto de base de datos que usa Vercel.
-- Es idempotente: se puede volver a ejecutar sin riesgo.

-- 1) Columnas de revelación/liquidación de picks VIP
ALTER TABLE public.vip_picks
  ADD COLUMN IF NOT EXISTS result text,
  ADD COLUMN IF NOT EXISTS resolved_pick text,
  ADD COLUMN IF NOT EXISTS resolved_point numeric,
  ADD COLUMN IF NOT EXISTS resolved_odds numeric,
  ADD COLUMN IF NOT EXISTS score_summary text,
  ADD COLUMN IF NOT EXISTS settled_at timestamptz,
  ADD COLUMN IF NOT EXISTS market_outcomes jsonb,
  ADD COLUMN IF NOT EXISTS group_id uuid NOT NULL DEFAULT gen_random_uuid();

-- 2) Snapshot de mercado en las selecciones de apuesta (cuotas reales al liquidar)
ALTER TABLE public.bet_selections
  ADD COLUMN IF NOT EXISTS market_outcomes jsonb;

-- 3) Bono bloqueado / bono usado
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS bonus_locked numeric NOT NULL DEFAULT 0;
ALTER TABLE public.bets
  ADD COLUMN IF NOT EXISTS bonus_used numeric NOT NULL DEFAULT 0;

-- 4) Política para que los usuarios vean los picks VIP ya liquidados (últimos 7 días)
DROP POLICY IF EXISTS "users read settled picks" ON public.vip_picks;
CREATE POLICY "users read settled picks"
  ON public.vip_picks FOR SELECT TO authenticated
  USING (settled_at IS NOT NULL AND settled_at > (now() - interval '7 days'));

-- 5) Índice de apoyo
CREATE INDEX IF NOT EXISTS vip_picks_settled_at_idx ON public.vip_picks (settled_at DESC);

-- 6) Grants (por si faltan)
GRANT SELECT ON public.vip_picks TO authenticated;
GRANT ALL ON public.vip_picks TO service_role;
GRANT SELECT ON public.bet_selections TO authenticated;
GRANT ALL ON public.bet_selections TO service_role;

-- 7) Liquidación automática cada 10 minutos (requiere pg_cron y pg_net)
-- CREATE EXTENSION IF NOT EXISTS pg_cron;
-- CREATE EXTENSION IF NOT EXISTS pg_net;
-- SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'live-pulse-10min';
-- SELECT cron.schedule('live-pulse-10min', '*/10 * * * *', $$
--   SELECT net.http_post(
--     url := 'https://www.apuestavip.site/api/public/live-pulse',
--     headers := '{"Content-Type":"application/json"}'::jsonb,
--     body := '{}'::jsonb
--   );
-- $$);
