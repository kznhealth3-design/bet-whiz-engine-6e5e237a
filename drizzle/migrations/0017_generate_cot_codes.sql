CREATE OR REPLACE FUNCTION public.admin_generate_cot(_user_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE _code text;
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'No autorizado'; END IF;
  _code := 'COT-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
  UPDATE public.profiles SET cot_code = _code WHERE id = _user_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Perfil no encontrado'; END IF;
  RETURN _code;
END; $$;