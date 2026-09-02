-- El historial VIP debe verse siempre, aunque el pronóstico ya no esté activo.
DROP POLICY IF EXISTS "users read past picks" ON public.vip_picks;
CREATE POLICY "users read past picks"
  ON public.vip_picks FOR SELECT TO authenticated
  USING (settled_at IS NOT NULL OR (commence_time IS NOT NULL AND commence_time < now()));

CREATE INDEX IF NOT EXISTS vip_picks_commence_time_idx ON public.vip_picks (commence_time DESC);