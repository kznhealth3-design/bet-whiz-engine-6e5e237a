ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS membership_status text NOT NULL DEFAULT 'pendiente',
  ADD COLUMN IF NOT EXISTS membership_activated_at timestamptz,
  ADD COLUMN IF NOT EXISTS membership_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS insurance_status text NOT NULL DEFAULT 'inactiva',
  ADD COLUMN IF NOT EXISTS insurance_activated_at timestamptz,
  ADD COLUMN IF NOT EXISTS insurance_expires_at timestamptz;

CREATE OR REPLACE FUNCTION public.activate_membership()
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _price numeric := 100;
  _p public.profiles;
BEGIN
  SELECT * INTO _p FROM public.profiles WHERE id = auth.uid() FOR UPDATE;
  IF _p.id IS NULL THEN RAISE EXCEPTION 'Perfil no encontrado'; END IF;
  IF _p.membership_status = 'activa' AND (_p.membership_expires_at IS NULL OR _p.membership_expires_at > now()) THEN
    RETURN _p;
  END IF;
  IF _p.balance < _price THEN RAISE EXCEPTION 'Saldo insuficiente. Necesitas % para activar tu membresía', _price; END IF;

  UPDATE public.profiles
    SET balance = balance - _price,
        membership_status = 'activa',
        membership_activated_at = now(),
        membership_expires_at = now() + interval '30 days'
    WHERE id = _p.id
    RETURNING * INTO _p;

  INSERT INTO public.wallet_transactions (user_id, label, amount)
  VALUES (_p.id, 'Activación de membresía VIP', -_price);

  RETURN _p;
END;
$$;

CREATE OR REPLACE FUNCTION public.activate_insurance()
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _price numeric := 250;
  _p public.profiles;
BEGIN
  SELECT * INTO _p FROM public.profiles WHERE id = auth.uid() FOR UPDATE;
  IF _p.id IS NULL THEN RAISE EXCEPTION 'Perfil no encontrado'; END IF;
  IF _p.insurance_status = 'activa' AND (_p.insurance_expires_at IS NULL OR _p.insurance_expires_at > now()) THEN
    RETURN _p;
  END IF;
  IF _p.balance < _price THEN RAISE EXCEPTION 'Saldo insuficiente. Necesitas % para activar el seguro de apuestas', _price; END IF;

  UPDATE public.profiles
    SET balance = balance - _price,
        insurance_status = 'activa',
        insurance_activated_at = now(),
        insurance_expires_at = now() + interval '365 days'
    WHERE id = _p.id
    RETURNING * INTO _p;

  INSERT INTO public.wallet_transactions (user_id, label, amount)
  VALUES (_p.id, 'Seguro de apuestas (1 año)', -_price);

  RETURN _p;
END;
$$;

REVOKE ALL ON FUNCTION public.activate_membership() FROM public;
REVOKE ALL ON FUNCTION public.activate_insurance() FROM public;
GRANT EXECUTE ON FUNCTION public.activate_membership() TO authenticated;
GRANT EXECUTE ON FUNCTION public.activate_insurance() TO authenticated;