-- APUESTAVIP · sincronización de producción (COT + panel admin)
-- Ejecuta este script una sola vez en el editor SQL de tu proyecto.

ALTER TABLE public.profiles          ADD COLUMN IF NOT EXISTS cot_code text;
ALTER TABLE public.profiles          ADD COLUMN IF NOT EXISTS email_notifications boolean NOT NULL DEFAULT true;
ALTER TABLE public.deposit_requests  ADD COLUMN IF NOT EXISTS admin_hidden boolean NOT NULL DEFAULT false;
ALTER TABLE public.withdrawal_requests ADD COLUMN IF NOT EXISTS admin_hidden boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.admin_generate_cot(_user_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _code text;
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'No autorizado'; END IF;
  _code := 'COT-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
  UPDATE public.profiles SET cot_code = _code WHERE id = _user_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Perfil no encontrado'; END IF;
  RETURN _code;
END; $$;

CREATE OR REPLACE FUNCTION public.admin_set_cot(_user_id uuid, _code text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'No autorizado'; END IF;
  UPDATE public.profiles SET cot_code = NULLIF(upper(trim(_code)),'') WHERE id = _user_id;
  RETURN _code;
END; $$;

NOTIFY pgrst, 'reload schema';
