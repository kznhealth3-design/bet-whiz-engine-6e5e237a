ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS first_name text,
  ADD COLUMN IF NOT EXISTS middle_name text,
  ADD COLUMN IF NOT EXISTS last_name text,
  ADD COLUMN IF NOT EXISTS phone text,
  ADD COLUMN IF NOT EXISTS date_of_birth date,
  ADD COLUMN IF NOT EXISTS country text,
  ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'USD',
  ADD COLUMN IF NOT EXISTS membership_plan text NOT NULL DEFAULT 'estandar';

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE m jsonb := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
BEGIN
  INSERT INTO public.profiles (id, display_name, balance, bonus, first_name, middle_name, last_name, phone, date_of_birth, country, currency, membership_plan)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(trim(COALESCE(m->>'first_name','') || ' ' || COALESCE(m->>'last_name','')), ''), m->>'display_name', split_part(NEW.email,'@',1)),
    0, 500,
    m->>'first_name', m->>'middle_name', m->>'last_name', m->>'phone',
    NULLIF(m->>'date_of_birth','')::date,
    m->>'country',
    COALESCE(NULLIF(m->>'currency',''), 'USD'),
    COALESCE(NULLIF(m->>'membership_plan',''), 'estandar')
  )
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.wallet_transactions (user_id, label, amount) VALUES (NEW.id, 'Bono de bienvenida', 500);
  RETURN NEW;
END; $function$;

DROP FUNCTION IF EXISTS public.activate_membership();

CREATE OR REPLACE FUNCTION public.activate_membership(_plan text DEFAULT NULL)
 RETURNS profiles
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _p public.profiles;
  _use_plan text;
  _price numeric;
  _days int;
BEGIN
  SELECT * INTO _p FROM public.profiles WHERE id = auth.uid() FOR UPDATE;
  IF _p.id IS NULL THEN RAISE EXCEPTION 'Perfil no encontrado'; END IF;
  IF _p.membership_status = 'activa' AND (_p.membership_expires_at IS NULL OR _p.membership_expires_at > now()) THEN
    RETURN _p;
  END IF;

  _use_plan := COALESCE(NULLIF(_plan,''), _p.membership_plan, 'estandar');
  IF _use_plan = 'premium' THEN _price := 180; _days := 60;
  ELSIF _use_plan = 'ultimate' THEN _price := 250; _days := 90;
  ELSE _use_plan := 'estandar'; _price := 100; _days := 30;
  END IF;

  IF _p.balance < _price THEN RAISE EXCEPTION 'Saldo insuficiente. Necesitas % para activar tu membresía', _price; END IF;

  UPDATE public.profiles
    SET balance = balance - _price,
        membership_plan = _use_plan,
        membership_status = 'activa',
        membership_activated_at = now(),
        membership_expires_at = now() + (_days || ' days')::interval
    WHERE id = _p.id
    RETURNING * INTO _p;

  INSERT INTO public.wallet_transactions (user_id, label, amount)
  VALUES (_p.id, 'Membresía VIP ' || _use_plan || ' (' || _days || ' días)', -_price);

  RETURN _p;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.activate_membership(text) TO authenticated;