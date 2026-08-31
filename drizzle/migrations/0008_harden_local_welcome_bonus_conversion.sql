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

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  m jsonb := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
  _cur text := upper(COALESCE(NULLIF(m->>'currency',''), 'USD'));
  _locked numeric;
BEGIN
  _locked := public.usd_to_local(500, _cur);

  INSERT INTO public.profiles (
    id, email, display_name, balance, bonus, bonus_locked, first_name, middle_name,
    last_name, phone, date_of_birth, country, currency, membership_plan
  )
  VALUES (
    NEW.id, NEW.email,
    COALESCE(NULLIF(trim(COALESCE(m->>'first_name','') || ' ' || COALESCE(m->>'last_name','')), ''), m->>'display_name', split_part(NEW.email,'@',1)),
    0, 0, _locked,
    m->>'first_name', m->>'middle_name', m->>'last_name', m->>'phone',
    NULLIF(m->>'date_of_birth','')::date,
    m->>'country',
    _cur,
    COALESCE(NULLIF(m->>'membership_plan',''), 'estandar')
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO service_role;