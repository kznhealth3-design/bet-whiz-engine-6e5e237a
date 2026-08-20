-- cascade deletes so an account can be removed permanently
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_id_fkey;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.bets DROP CONSTRAINT IF EXISTS bets_user_id_fkey;
ALTER TABLE public.bets ADD CONSTRAINT bets_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.wallet_transactions DROP CONSTRAINT IF EXISTS wallet_transactions_user_id_fkey;
ALTER TABLE public.wallet_transactions ADD CONSTRAINT wallet_transactions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.deposit_requests DROP CONSTRAINT IF EXISTS deposit_requests_user_id_fkey;
ALTER TABLE public.deposit_requests ADD CONSTRAINT deposit_requests_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.user_roles DROP CONSTRAINT IF EXISTS user_roles_user_id_fkey;
ALTER TABLE public.user_roles ADD CONSTRAINT user_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- VIP picks published by admins
CREATE TABLE public.vip_picks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id text,
  sport_key text NOT NULL DEFAULT 'futbol',
  league text NOT NULL DEFAULT '',
  match_name text NOT NULL,
  market text NOT NULL DEFAULT '1X2',
  market_key text NOT NULL DEFAULT 'h2h',
  pick text NOT NULL,
  point numeric,
  odds numeric NOT NULL DEFAULT 1.9,
  min_stake_usd numeric NOT NULL DEFAULT 30,
  note text,
  commence_time timestamptz,
  active boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.vip_picks TO authenticated;
GRANT ALL ON public.vip_picks TO service_role;

ALTER TABLE public.vip_picks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "maintenance users read active picks"
ON public.vip_picks FOR SELECT TO authenticated
USING (
  active AND EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid() AND p.vip_maintenance = true
  )
);

CREATE POLICY "admins read picks"
ON public.vip_picks FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "admins insert picks"
ON public.vip_picks FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "admins update picks"
ON public.vip_picks FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "admins delete picks"
ON public.vip_picks FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER update_vip_picks_updated_at
BEFORE UPDATE ON public.vip_picks
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- admin activates a user's membership manually
CREATE OR REPLACE FUNCTION public.admin_activate_membership(_user_id uuid, _plan text DEFAULT NULL)
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE _p public.profiles; _use_plan text; _days int;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'No autorizado'; END IF;
  SELECT * INTO _p FROM public.profiles WHERE id = _user_id FOR UPDATE;
  IF _p.id IS NULL THEN RAISE EXCEPTION 'Perfil no encontrado'; END IF;

  _use_plan := COALESCE(NULLIF(_plan,''), _p.membership_plan, 'estandar');
  IF _use_plan = 'premium' THEN _days := 60;
  ELSIF _use_plan = 'ultimate' THEN _days := 90;
  ELSE _use_plan := 'estandar'; _days := 30;
  END IF;

  UPDATE public.profiles
    SET membership_plan = _use_plan,
        membership_status = 'activa',
        membership_activated_at = now(),
        membership_expires_at = now() + (_days || ' days')::interval
    WHERE id = _user_id
    RETURNING * INTO _p;
  RETURN _p;
END; $$;