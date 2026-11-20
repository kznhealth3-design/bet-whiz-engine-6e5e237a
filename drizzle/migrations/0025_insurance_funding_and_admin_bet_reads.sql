CREATE OR REPLACE FUNCTION public.activate_insurance()
RETURNS public.profiles LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _price numeric; _p public.profiles;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'No autenticado'; END IF;
 SELECT * INTO _p FROM public.profiles WHERE id=auth.uid() FOR UPDATE;
 IF _p.id IS NULL THEN RAISE EXCEPTION 'Perfil no encontrado'; END IF;
 IF _p.insurance_status='activa' AND (_p.insurance_expires_at IS NULL OR _p.insurance_expires_at>now()) THEN RETURN _p; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.deposit_requests WHERE user_id=_p.id AND status='aprobada') THEN RAISE EXCEPTION 'Necesitas un depósito aprobado para activar el seguro de apuestas'; END IF;
 _price:=public.usd_to_local(250,_p.currency);
 IF _price IS NULL OR _price<=0 THEN RAISE EXCEPTION 'Precio de seguro no disponible'; END IF;
 IF _p.balance<_price THEN RAISE EXCEPTION 'Saldo insuficiente. Necesitas % % para activar el seguro de apuestas',_price,COALESCE(_p.currency,'USD'); END IF;
 UPDATE public.profiles SET balance=balance-_price,insurance_status='activa',insurance_activated_at=now(),insurance_expires_at=now()+interval '365 days' WHERE id=_p.id RETURNING * INTO _p;
 INSERT INTO public.wallet_transactions(user_id,label,amount) VALUES(_p.id,'Seguro de apuestas (1 año)',-_price);
 RETURN _p;
END $$;
REVOKE ALL ON FUNCTION public.activate_insurance() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.activate_insurance() TO authenticated;
CREATE OR REPLACE FUNCTION public.guard_direct_profile_funding()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
BEGIN
 IF current_user IN ('authenticated','anon') AND NOT public.has_role(auth.uid(),'admin') THEN
  IF NEW.balance IS DISTINCT FROM OLD.balance OR NEW.bonus IS DISTINCT FROM OLD.bonus OR NEW.bonus_locked IS DISTINCT FROM OLD.bonus_locked OR NEW.insurance_status IS DISTINCT FROM OLD.insurance_status OR NEW.insurance_activated_at IS DISTINCT FROM OLD.insurance_activated_at OR NEW.insurance_expires_at IS DISTINCT FROM OLD.insurance_expires_at THEN
   RAISE EXCEPTION 'Los saldos y el seguro solo se actualizan mediante operaciones autorizadas';
  END IF;
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_direct_profile_funding ON public.profiles;
CREATE TRIGGER guard_direct_profile_funding BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.guard_direct_profile_funding();
CREATE OR REPLACE FUNCTION public.wallet_move(_amount numeric,_kind text)
RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _uid uuid:=auth.uid(); _bal numeric;
BEGIN
 IF _uid IS NULL THEN RAISE EXCEPTION 'No autenticado'; END IF;
 IF _kind IS DISTINCT FROM 'retiro' THEN RAISE EXCEPTION 'Los depósitos requieren aprobación del administrador'; END IF;
 IF _amount IS NULL OR _amount<=0 THEN RAISE EXCEPTION 'Monto inválido'; END IF;
 SELECT balance INTO _bal FROM public.profiles WHERE id=_uid FOR UPDATE;
 IF _bal IS NULL OR _bal<_amount THEN RAISE EXCEPTION 'Saldo insuficiente'; END IF;
 UPDATE public.profiles SET balance=balance-_amount WHERE id=_uid RETURNING balance INTO _bal;
 INSERT INTO public.wallet_transactions(user_id,label,amount) VALUES(_uid,'Retiro',-_amount);
 RETURN _bal;
END $$;
REVOKE ALL ON FUNCTION public.wallet_move(numeric,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.wallet_move(numeric,text) TO authenticated;
GRANT SELECT ON public.bets, public.bet_selections TO authenticated;
GRANT ALL ON public.bets, public.bet_selections TO service_role;
DROP POLICY IF EXISTS "admins read bets" ON public.bets;
CREATE POLICY "admins read bets" ON public.bets FOR SELECT TO authenticated USING(public.has_role(auth.uid(),'admin'));
DROP POLICY IF EXISTS "admins read selections" ON public.bet_selections;
CREATE POLICY "admins read selections" ON public.bet_selections FOR SELECT TO authenticated USING(public.has_role(auth.uid(),'admin'));