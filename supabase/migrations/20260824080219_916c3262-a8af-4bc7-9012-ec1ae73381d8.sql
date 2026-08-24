ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS kyc_status text NOT NULL DEFAULT 'no_verificado';

CREATE TABLE IF NOT EXISTS public.kyc_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  full_name text not null,
  doc_type text not null default 'cedula',
  doc_id text not null,
  status text not null default 'pendiente',
  admin_note text,
  decided_by uuid,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

GRANT SELECT, INSERT ON public.kyc_requests TO authenticated;
GRANT UPDATE ON public.kyc_requests TO authenticated;
GRANT ALL ON public.kyc_requests TO service_role;

ALTER TABLE public.kyc_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "own kyc select" ON public.kyc_requests;
CREATE POLICY "own kyc select" ON public.kyc_requests FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "admins read kyc" ON public.kyc_requests;
CREATE POLICY "admins read kyc" ON public.kyc_requests FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));

DROP TRIGGER IF EXISTS update_kyc_requests_updated_at ON public.kyc_requests;
CREATE TRIGGER update_kyc_requests_updated_at BEFORE UPDATE ON public.kyc_requests
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.submit_kyc(_full_name text, _doc_type text, _doc_id text)
RETURNS public.kyc_requests
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE _r public.kyc_requests;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'No autenticado'; END IF;
  IF coalesce(trim(_full_name),'') = '' THEN RAISE EXCEPTION 'Nombre completo requerido'; END IF;
  IF coalesce(trim(_doc_id),'') = '' THEN RAISE EXCEPTION 'Número de documento requerido'; END IF;
  IF EXISTS (SELECT 1 FROM public.kyc_requests WHERE user_id = auth.uid() AND status = 'pendiente') THEN
    RAISE EXCEPTION 'Ya tienes una verificación en revisión';
  END IF;
  INSERT INTO public.kyc_requests (user_id, full_name, doc_type, doc_id)
  VALUES (auth.uid(), trim(_full_name), coalesce(nullif(trim(_doc_type),''),'cedula'), trim(_doc_id))
  RETURNING * INTO _r;
  UPDATE public.profiles SET kyc_status = 'en_revision' WHERE id = auth.uid();
  RETURN _r;
END; $$;

CREATE OR REPLACE FUNCTION public.admin_decide_kyc(_id uuid, _approve boolean, _note text DEFAULT NULL)
RETURNS public.kyc_requests
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE _r public.kyc_requests;
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'No autorizado'; END IF;
  SELECT * INTO _r FROM public.kyc_requests WHERE id = _id FOR UPDATE;
  IF _r.id IS NULL THEN RAISE EXCEPTION 'Solicitud no encontrada'; END IF;
  UPDATE public.kyc_requests
    SET status = CASE WHEN _approve THEN 'aprobada' ELSE 'rechazada' END,
        admin_note = _note, decided_by = auth.uid(), decided_at = now()
    WHERE id = _id RETURNING * INTO _r;
  UPDATE public.profiles
    SET kyc_status = CASE WHEN _approve THEN 'verificado' ELSE 'rechazado' END
    WHERE id = _r.user_id;
  RETURN _r;
END; $$;

CREATE OR REPLACE FUNCTION public.admin_decide_deposit(_id uuid, _approve boolean, _amount numeric DEFAULT NULL::numeric)
RETURNS public.deposit_requests
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE _r public.deposit_requests; _final numeric; _bonus numeric := 0; _first boolean;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'No autorizado'; END IF;
  SELECT * INTO _r FROM public.deposit_requests WHERE id = _id FOR UPDATE;
  IF _r.id IS NULL THEN RAISE EXCEPTION 'Solicitud no encontrada'; END IF;
  IF _r.status <> 'pendiente' THEN RETURN _r; END IF;

  IF _approve THEN
    _final := COALESCE(_amount, _r.amount);
    IF _final <= 0 THEN RAISE EXCEPTION 'Monto inválido'; END IF;
    UPDATE public.profiles SET balance = balance + _final WHERE id = _r.user_id;
    INSERT INTO public.wallet_transactions (user_id, label, amount)
    VALUES (_r.user_id, 'Depósito aprobado (' || _r.method || ')', _final);

    SELECT NOT EXISTS (
      SELECT 1 FROM public.deposit_requests d
      WHERE d.user_id = _r.user_id AND d.status = 'aprobada' AND d.id <> _r.id
    ) INTO _first;

    IF _first THEN
      _bonus := round(_final, 2);
      UPDATE public.profiles SET bonus = bonus + _bonus WHERE id = _r.user_id;
      INSERT INTO public.wallet_transactions (user_id, label, amount)
      VALUES (_r.user_id, 'Bono: 100% primer depósito', _bonus);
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
END; $$;