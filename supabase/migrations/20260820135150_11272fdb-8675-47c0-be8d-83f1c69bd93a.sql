-- ROLES
CREATE TYPE public.app_role AS ENUM ('admin','user');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own roles select" ON public.user_roles FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$$;

CREATE OR REPLACE FUNCTION public.grant_admin_for_known_email()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.email_confirmed_at IS NOT NULL AND lower(NEW.email) = 'eprofessionaltips@gmail.com' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin')
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
  RETURN NEW;
END; $$;

CREATE TRIGGER on_auth_user_created_grant_admin
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.grant_admin_for_known_email();

CREATE TRIGGER on_auth_user_confirmed_grant_admin
AFTER UPDATE OF email_confirmed_at ON auth.users
FOR EACH ROW WHEN (OLD.email_confirmed_at IS NULL AND NEW.email_confirmed_at IS NOT NULL)
EXECUTE FUNCTION public.grant_admin_for_known_email();

-- backfill if the admin already signed up
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin' FROM auth.users
WHERE lower(email) = 'eprofessionaltips@gmail.com' AND email_confirmed_at IS NOT NULL
ON CONFLICT (user_id, role) DO NOTHING;

-- VIP MAINTENANCE FLAG
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS vip_maintenance boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS email text;

UPDATE public.profiles p SET email = u.email FROM auth.users u WHERE u.id = p.id AND p.email IS NULL;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE m jsonb := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
BEGIN
  INSERT INTO public.profiles (id, email, display_name, balance, bonus, first_name, middle_name, last_name, phone, date_of_birth, country, currency, membership_plan)
  VALUES (
    NEW.id, NEW.email,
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

CREATE POLICY "admins read all profiles" ON public.profiles FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admins update profiles" ON public.profiles FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- DEPOSIT REQUESTS
CREATE TABLE public.deposit_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount numeric NOT NULL CHECK (amount > 0),
  method text NOT NULL DEFAULT 'Transferencia',
  status text NOT NULL DEFAULT 'pendiente',
  admin_note text,
  decided_by uuid,
  decided_at timestamptz,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '3 hours',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.deposit_requests TO authenticated;
GRANT ALL ON public.deposit_requests TO service_role;
ALTER TABLE public.deposit_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own deposits select" ON public.deposit_requests FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own deposits insert" ON public.deposit_requests FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND status = 'pendiente');
CREATE POLICY "admins read deposits" ON public.deposit_requests FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TRIGGER update_deposit_requests_updated_at BEFORE UPDATE ON public.deposit_requests
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- expire old pending deposits
CREATE OR REPLACE FUNCTION public.expire_deposits()
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.deposit_requests
  SET status = 'cancelada', decided_at = now(), admin_note = COALESCE(admin_note,'Expirada automáticamente')
  WHERE status = 'pendiente' AND expires_at < now();
$$;

CREATE OR REPLACE FUNCTION public.request_deposit(_amount numeric, _method text)
RETURNS public.deposit_requests LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _r public.deposit_requests;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'No autenticado'; END IF;
  IF _amount IS NULL OR _amount <= 0 THEN RAISE EXCEPTION 'Monto inválido'; END IF;
  PERFORM public.expire_deposits();
  INSERT INTO public.deposit_requests (user_id, amount, method)
  VALUES (auth.uid(), _amount, COALESCE(NULLIF(_method,''),'Transferencia'))
  RETURNING * INTO _r;
  RETURN _r;
END; $$;

CREATE OR REPLACE FUNCTION public.admin_decide_deposit(_id uuid, _approve boolean, _amount numeric DEFAULT NULL)
RETURNS public.deposit_requests LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _r public.deposit_requests; _final numeric;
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

CREATE OR REPLACE FUNCTION public.admin_set_vip_maintenance(_user_id uuid, _on boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'No autorizado'; END IF;
  UPDATE public.profiles SET vip_maintenance = _on WHERE id = _user_id;
  RETURN _on;
END; $$;