-- Run this complete script in production. The conversion helper must exist
-- before the membership and insurance functions are created.
CREATE OR REPLACE FUNCTION public.usd_to_local(_usd numeric, _currency text)
RETURNS numeric
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _rate numeric;
  _fallback numeric;
BEGIN
  IF _currency IS NULL OR upper(_currency) = 'USD' THEN
    RETURN _usd;
  END IF;

  SELECT NULLIF((payload->'v'->'rates'->>upper(_currency))::numeric, 0)
    INTO _rate
  FROM public.feed_cache
  WHERE key = 'fx-usd-rates';

  _fallback := CASE upper(_currency)
    WHEN 'ARS' THEN 1513.0352 WHEN 'BOB' THEN 11.674372 WHEN 'BRL' THEN 5.179728
    WHEN 'CLP' THEN 927.577643 WHEN 'COP' THEN 3170.241059 WHEN 'CRC' THEN 453.350358
    WHEN 'CUP' THEN 24 WHEN 'DOP' THEN 58.77617 WHEN 'EUR' THEN 0.862295
    WHEN 'XAF' THEN 565.530516 WHEN 'GTQ' THEN 7.629367 WHEN 'HNL' THEN 26.831742
    WHEN 'MXN' THEN 17.030762 WHEN 'NIO' THEN 36.769702 WHEN 'PAB' THEN 1
    WHEN 'PYG' THEN 5922.03845 WHEN 'PEN' THEN 3.350827 WHEN 'UYU' THEN 40.195938
    WHEN 'VES' THEN 794.9917 WHEN 'INR' THEN 95.581563 WHEN 'EEK' THEN 13.489
    WHEN 'DKK' THEN 6.421575 WHEN 'HRK' THEN 6.495837 WHEN 'AMD' THEN 364.335912
    WHEN 'MZN' THEN 63.652516 WHEN 'KWD' THEN 0.308224 WHEN 'KZT' THEN 464.018569
    ELSE NULL
  END;

  _rate := COALESCE(_rate, _fallback);
  IF _rate IS NULL OR _rate <= 0 THEN
    RAISE EXCEPTION 'No hay una tasa de cambio disponible para %', upper(_currency);
  END IF;

  IF _rate >= 50 THEN
    RETURN ceil(_usd * _rate);
  END IF;
  RETURN ceil(_usd * _rate * 100) / 100;
END;
$$;

REVOKE ALL ON FUNCTION public.usd_to_local(numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.usd_to_local(numeric, text) TO authenticated, service_role;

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