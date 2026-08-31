CREATE POLICY "users read settled picks"
ON public.vip_picks
FOR SELECT
TO authenticated
USING (settled_at IS NOT NULL AND settled_at > now() - interval '7 days');