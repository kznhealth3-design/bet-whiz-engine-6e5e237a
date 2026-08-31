-- El historial del Club VIP muestra todos los picks liquidados, sin límite de 7 días.
DROP POLICY IF EXISTS "users read settled picks" ON public.vip_picks;
CREATE POLICY "users read settled picks"
  ON public.vip_picks FOR SELECT
  TO authenticated
  USING (settled_at IS NOT NULL);