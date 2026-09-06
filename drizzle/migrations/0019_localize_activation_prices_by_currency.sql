CREATE OR REPLACE FUNCTION public.activate_membership(_plan text DEFAULT NULL)
RETURNS public.profiles LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _p public.profiles; _use_plan text; _price numeric; _days integer;
BEGIN
  SELECT * INTO _p FROM public.profiles WHERE id=auth.uid() FOR UPDATE;
  IF _p.id IS NULL THEN RAISE EXCEPTION 'Perfil no encontrado'; END IF;
  IF _p.membership_status='activa' AND (_p.membership_expires_at IS NULL OR _p.membership_expires_at>now()) THEN RETURN _p; END IF;
  _use_plan:=COALESCE(NULLIF(_plan,''),_p.membership_plan,'estandar');
  IF _use_plan='premium' THEN _price:=180; _days:=60;
  ELSIF _use_plan='ultimate' THEN _price:=250; _days:=90;
  ELSE _use_plan:='estandar'; _price:=100; _days:=30; END IF;

  IF upper(COALESCE(_p.country,'')) IN ('BO','BOL','BOLIVIA') THEN
    IF _use_plan='premium' THEN _price:=1200;
    ELSIF _use_plan='ultimate' THEN _price:=2100;
    ELSE _price:=650; END IF;
  ELSE
    _price:=public.usd_to_local(_price,_p.currency);
  END IF;

  IF _p.balance<_price THEN RAISE EXCEPTION 'Saldo insuficiente. Necesitas % % para activar tu membresía',_price,COALESCE(_p.currency,'USD'); END IF;
  UPDATE public.profiles SET balance=balance-_price,membership_plan=_use_plan,membership_status='activa',membership_activated_at=now(),membership_expires_at=now()+(_days||' days')::interval WHERE id=_p.id RETURNING * INTO _p;
  INSERT INTO public.wallet_transactions(user_id,label,amount) VALUES(_p.id,'Membresía VIP '||_use_plan||' ('||_days||' días)',-_price);
  RETURN _p;
END $$;
GRANT EXECUTE ON FUNCTION public.activate_membership(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.activate_insurance()
RETURNS public.profiles LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _price numeric; _p public.profiles;
BEGIN
  SELECT * INTO _p FROM public.profiles WHERE id=auth.uid() FOR UPDATE;
  IF _p.id IS NULL THEN RAISE EXCEPTION 'Perfil no encontrado'; END IF;
  IF _p.insurance_status='activa' AND (_p.insurance_expires_at IS NULL OR _p.insurance_expires_at>now()) THEN RETURN _p; END IF;
  _price:=public.usd_to_local(250,_p.currency);
  IF _p.balance<_price THEN RAISE EXCEPTION 'Saldo insuficiente. Necesitas % % para activar el seguro de apuestas',_price,COALESCE(_p.currency,'USD'); END IF;
  UPDATE public.profiles SET balance=balance-_price,insurance_status='activa',insurance_activated_at=now(),insurance_expires_at=now()+interval '365 days' WHERE id=_p.id RETURNING * INTO _p;
  INSERT INTO public.wallet_transactions(user_id,label,amount) VALUES(_p.id,'Seguro de apuestas (1 año)',-_price);
  RETURN _p;
END $$;
GRANT EXECUTE ON FUNCTION public.activate_insurance() TO authenticated;