ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS bonus_locked numeric NOT NULL DEFAULT 0;

-- Nuevo registro: bono de bienvenida de 500 USD convertido a la moneda de la
-- cuenta y bloqueado; se libera poco a poco con los depósitos.
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  m jsonb := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
  _cur text := COALESCE(NULLIF(m->>'currency',''), 'USD');
  _locked numeric := public.usd_to_local(500, COALESCE(NULLIF(m->>'currency',''), 'USD'));
BEGIN
  INSERT INTO public.profiles (id, email, display_name, balance, bonus, bonus_locked, first_name, middle_name, last_name, phone, date_of_birth, country, currency, membership_plan)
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
END; $function$;

-- Depósito aprobado: se libera del bono bloqueado el mismo importe depositado
-- (hasta agotar el bono de bienvenida).
CREATE OR REPLACE FUNCTION public.admin_decide_deposit(_id uuid, _approve boolean, _amount numeric DEFAULT NULL::numeric)
 RETURNS deposit_requests
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE _r public.deposit_requests; _final numeric; _release numeric := 0; _locked numeric := 0;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'No autorizado'; END IF;
  SELECT * INTO _r FROM public.deposit_requests WHERE id = _id FOR UPDATE;
  IF _r.id IS NULL THEN RAISE EXCEPTION 'Solicitud no encontrada'; END IF;
  IF _r.status <> 'pendiente' THEN RETURN _r; END IF;

  IF _approve THEN
    _final := COALESCE(_amount, _r.amount);
    IF _final <= 0 THEN RAISE EXCEPTION 'Monto inválido'; END IF;

    SELECT COALESCE(bonus_locked,0) INTO _locked FROM public.profiles WHERE id = _r.user_id FOR UPDATE;
    _release := round(LEAST(_locked, _final), 2);

    UPDATE public.profiles
      SET balance = balance + _final,
          bonus = bonus + _release,
          bonus_locked = GREATEST(COALESCE(bonus_locked,0) - _release, 0)
      WHERE id = _r.user_id;

    INSERT INTO public.wallet_transactions (user_id, label, amount)
    VALUES (_r.user_id, 'Depósito aprobado (' || _r.method || ')', _final);

    IF _release > 0 THEN
      INSERT INTO public.wallet_transactions (user_id, label, amount)
      VALUES (_r.user_id, 'Bono de bienvenida liberado', _release);
    END IF;

    UPDATE public.deposit_requests
      SET status = 'aprobada', amount = _final, decided_by = auth.uid(), decided_at = now()
      WHERE id = _id RETURNING * INTO _r;
  ELSE
    UPDATE public.deposit_requests
      SET status = 'cancelada', decided_by = auth.uid(), decided_at = now()
      WHERE id = _id RETURNING * INTO _r;
  END IF;
  RETURN _r;
END; $function$;

-- Cuentas existentes que aún no han depositado: el bono pasa a bloqueado y se
-- expresa en la moneda de la cuenta.
UPDATE public.profiles p
SET bonus_locked = public.usd_to_local(p.bonus, p.currency),
    bonus = 0
WHERE p.bonus > 0
  AND p.bonus_locked = 0
  AND NOT EXISTS (
    SELECT 1 FROM public.deposit_requests d WHERE d.user_id = p.id AND d.status = 'aprobada'
  );
