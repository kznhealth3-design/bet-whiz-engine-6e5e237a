ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS cot_code text;

CREATE OR REPLACE FUNCTION public.admin_set_cot(_user_id uuid, _code text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'No autorizado'; END IF;
  UPDATE public.profiles SET cot_code = NULLIF(upper(trim(_code)),'') WHERE id = _user_id;
  RETURN _code;
END; $$;

CREATE OR REPLACE FUNCTION public.verify_vat(_vat text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE _p public.profiles;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'No autenticado'; END IF;
  SELECT * INTO _p FROM public.profiles WHERE id = auth.uid();
  IF _p.vat_code IS NULL OR trim(_p.vat_code) = '' THEN
    RAISE EXCEPTION 'Aún no tienes un código VAT asignado. Contacta a soporte para obtenerlo.';
  END IF;
  IF upper(trim(coalesce(_vat,''))) <> upper(trim(_p.vat_code)) THEN
    RAISE EXCEPTION 'Código VAT incorrecto. Contacta a soporte para obtener tu código VAT personal.';
  END IF;
  RETURN true;
END; $$;

DROP FUNCTION IF EXISTS public.request_withdrawal(numeric, numeric, text, text, text, text, text);

CREATE OR REPLACE FUNCTION public.request_withdrawal(
  _amount numeric, _amount_usd numeric, _bank text, _account text,
  _holder text, _doc text, _vat text, _cot text
)
RETURNS withdrawal_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE _p public.profiles; _r public.withdrawal_requests;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'No autenticado'; END IF;
  IF _amount IS NULL OR _amount <= 0 THEN RAISE EXCEPTION 'Monto inválido'; END IF;
  IF _amount_usd IS NULL OR _amount_usd < 3000 THEN RAISE EXCEPTION 'El retiro mínimo es 3000 USD'; END IF;
  IF coalesce(trim(_bank),'') = '' THEN RAISE EXCEPTION 'Selecciona un banco'; END IF;
  IF coalesce(trim(_account),'') = '' THEN RAISE EXCEPTION 'Número de cuenta requerido'; END IF;

  SELECT * INTO _p FROM public.profiles WHERE id = auth.uid() FOR UPDATE;
  IF _p.id IS NULL THEN RAISE EXCEPTION 'Perfil no encontrado'; END IF;
  IF _p.vat_code IS NULL OR trim(_p.vat_code) = '' THEN
    RAISE EXCEPTION 'Aún no tienes un código VAT asignado. Contacta a soporte para obtenerlo.';
  END IF;
  IF upper(trim(coalesce(_vat,''))) <> upper(trim(_p.vat_code)) THEN
    RAISE EXCEPTION 'Código VAT incorrecto. Contacta a soporte para obtener tu código VAT personal.';
  END IF;
  IF _p.cot_code IS NULL OR trim(_p.cot_code) = '' THEN
    RAISE EXCEPTION 'Aún no tienes un código COT asignado. Contacta a soporte para obtenerlo.';
  END IF;
  IF upper(trim(coalesce(_cot,''))) <> upper(trim(_p.cot_code)) THEN
    RAISE EXCEPTION 'Código COT incorrecto. Contacta a soporte para obtener tu código COT personal.';
  END IF;
  IF _p.balance < _amount THEN RAISE EXCEPTION 'Saldo insuficiente'; END IF;

  UPDATE public.profiles SET balance = balance - _amount WHERE id = _p.id;
  INSERT INTO public.wallet_transactions (user_id, label, amount)
  VALUES (_p.id, 'Retiro solicitado (' || _bank || ')', -_amount);

  INSERT INTO public.withdrawal_requests (user_id, amount, amount_usd, bank, account_number, account_holder, doc_id)
  VALUES (_p.id, _amount, _amount_usd, _bank, _account, coalesce(nullif(trim(_holder),''), coalesce(_p.first_name,'') || ' ' || coalesce(_p.last_name,'')), nullif(trim(_doc),''))
  RETURNING * INTO _r;
  RETURN _r;
END; $$;