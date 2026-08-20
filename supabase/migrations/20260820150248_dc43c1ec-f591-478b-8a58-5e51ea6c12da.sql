
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS vat_code text;

CREATE TABLE IF NOT EXISTS public.withdrawal_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  amount numeric not null,
  amount_usd numeric not null default 0,
  bank text not null,
  account_number text not null,
  account_holder text not null,
  doc_id text,
  status text not null default 'pendiente',
  admin_note text,
  decided_by uuid,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

GRANT SELECT, INSERT ON public.withdrawal_requests TO authenticated;
GRANT ALL ON public.withdrawal_requests TO service_role;
ALTER TABLE public.withdrawal_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "own withdrawals select" ON public.withdrawal_requests;
CREATE POLICY "own withdrawals select" ON public.withdrawal_requests FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "admins read withdrawals" ON public.withdrawal_requests;
CREATE POLICY "admins read withdrawals" ON public.withdrawal_requests FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));

DROP TRIGGER IF EXISTS update_withdrawal_requests_updated_at ON public.withdrawal_requests;
CREATE TRIGGER update_withdrawal_requests_updated_at BEFORE UPDATE ON public.withdrawal_requests
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.admin_set_vat(_user_id uuid, _code text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'No autorizado'; END IF;
  UPDATE public.profiles SET vat_code = NULLIF(upper(trim(_code)),'') WHERE id = _user_id;
  RETURN _code;
END; $$;

CREATE OR REPLACE FUNCTION public.request_withdrawal(
  _amount numeric, _amount_usd numeric, _bank text, _account text, _holder text, _doc text, _vat text
) RETURNS public.withdrawal_requests
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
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
  IF _p.balance < _amount THEN RAISE EXCEPTION 'Saldo insuficiente'; END IF;

  UPDATE public.profiles SET balance = balance - _amount WHERE id = _p.id;
  INSERT INTO public.wallet_transactions (user_id, label, amount)
  VALUES (_p.id, 'Retiro solicitado (' || _bank || ')', -_amount);

  INSERT INTO public.withdrawal_requests (user_id, amount, amount_usd, bank, account_number, account_holder, doc_id)
  VALUES (_p.id, _amount, _amount_usd, _bank, _account, coalesce(nullif(trim(_holder),''), coalesce(_p.first_name,'') || ' ' || coalesce(_p.last_name,'')), nullif(trim(_doc),''))
  RETURNING * INTO _r;
  RETURN _r;
END; $$;

CREATE OR REPLACE FUNCTION public.admin_decide_withdrawal(_id uuid, _approve boolean)
RETURNS public.withdrawal_requests
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _r public.withdrawal_requests;
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'No autorizado'; END IF;
  SELECT * INTO _r FROM public.withdrawal_requests WHERE id = _id FOR UPDATE;
  IF _r.id IS NULL THEN RAISE EXCEPTION 'Solicitud no encontrada'; END IF;
  IF _r.status <> 'pendiente' THEN RETURN _r; END IF;

  IF _approve THEN
    UPDATE public.withdrawal_requests SET status='pagada', decided_by=auth.uid(), decided_at=now() WHERE id=_id RETURNING * INTO _r;
  ELSE
    UPDATE public.profiles SET balance = balance + _r.amount WHERE id = _r.user_id;
    INSERT INTO public.wallet_transactions (user_id, label, amount)
    VALUES (_r.user_id, 'Retiro rechazado (reembolso)', _r.amount);
    UPDATE public.withdrawal_requests SET status='cancelada', decided_by=auth.uid(), decided_at=now() WHERE id=_id RETURNING * INTO _r;
  END IF;
  RETURN _r;
END; $$;
