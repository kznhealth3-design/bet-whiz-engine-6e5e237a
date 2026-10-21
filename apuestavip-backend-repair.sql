-- APUESTAVIP backend repair for an existing database.
-- Safe for existing user data: tables are not dropped and balances/bets are preserved.
-- Run the whole file once in the SQL editor of the SAME backend used by Vercel.

DO $$ BEGIN
  CREATE TYPE public.app_role AS ENUM ('admin', 'user');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.bet_status AS ENUM ('abierta', 'ganada', 'perdida', 'anulada');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY,
  display_name text,
  balance numeric(14,2) NOT NULL DEFAULT 0,
  bonus numeric(14,2) NOT NULL DEFAULT 500,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS first_name text,
  ADD COLUMN IF NOT EXISTS middle_name text,
  ADD COLUMN IF NOT EXISTS last_name text,
  ADD COLUMN IF NOT EXISTS phone text,
  ADD COLUMN IF NOT EXISTS date_of_birth date,
  ADD COLUMN IF NOT EXISTS country text,
  ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'USD',
  ADD COLUMN IF NOT EXISTS membership_plan text NOT NULL DEFAULT 'estandar',
  ADD COLUMN IF NOT EXISTS membership_status text NOT NULL DEFAULT 'pendiente',
  ADD COLUMN IF NOT EXISTS membership_activated_at timestamptz,
  ADD COLUMN IF NOT EXISTS membership_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS insurance_status text NOT NULL DEFAULT 'inactiva',
  ADD COLUMN IF NOT EXISTS insurance_activated_at timestamptz,
  ADD COLUMN IF NOT EXISTS insurance_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS vip_maintenance boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS vat_code text,
  ADD COLUMN IF NOT EXISTS email_verified boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS terms_accepted_at timestamptz;
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.wallet_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  label text NOT NULL,
  amount numeric(14,2) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.wallet_transactions TO authenticated;
GRANT ALL ON public.wallet_transactions TO service_role;
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.bets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  code text NOT NULL,
  bet_type text NOT NULL DEFAULT 'simple',
  stake numeric(14,2) NOT NULL,
  total_odds numeric(10,3) NOT NULL,
  potential numeric(14,2) NOT NULL,
  payout numeric(14,2) NOT NULL DEFAULT 0,
  status public.bet_status NOT NULL DEFAULT 'abierta',
  created_at timestamptz NOT NULL DEFAULT now(),
  settled_at timestamptz
);
GRANT SELECT ON public.bets TO authenticated;
GRANT ALL ON public.bets TO service_role;
ALTER TABLE public.bets ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.bet_selections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bet_id uuid NOT NULL REFERENCES public.bets(id) ON DELETE CASCADE,
  event_id text NOT NULL,
  sport_key text NOT NULL,
  league text NOT NULL,
  match_name text NOT NULL,
  market text NOT NULL,
  market_key text NOT NULL DEFAULT 'h2h',
  pick text NOT NULL,
  point numeric(8,2),
  odds numeric(10,3) NOT NULL,
  commence_time timestamptz,
  result public.bet_status NOT NULL DEFAULT 'abierta',
  score_summary text
);
GRANT SELECT ON public.bet_selections TO authenticated;
GRANT ALL ON public.bet_selections TO service_role;
ALTER TABLE public.bet_selections ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.deposit_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  amount numeric NOT NULL,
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

CREATE TABLE IF NOT EXISTS public.withdrawal_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  amount numeric NOT NULL,
  amount_usd numeric NOT NULL DEFAULT 0,
  bank text NOT NULL,
  account_number text NOT NULL,
  account_holder text NOT NULL,
  doc_id text,
  status text NOT NULL DEFAULT 'pendiente',
  admin_note text,
  decided_by uuid,
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.withdrawal_requests TO authenticated;
GRANT ALL ON public.withdrawal_requests TO service_role;
ALTER TABLE public.withdrawal_requests ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.vip_picks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id text,
  sport_key text NOT NULL DEFAULT 'futbol',
  league text NOT NULL DEFAULT '',
  match_name text NOT NULL,
  market text NOT NULL DEFAULT '1X2',
  market_key text NOT NULL DEFAULT 'h2h',
  pick text NOT NULL,
  point numeric,
  odds numeric NOT NULL DEFAULT 1.9,
  min_stake_usd numeric NOT NULL DEFAULT 30,
  note text,
  commence_time timestamptz,
  active boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  group_id uuid NOT NULL DEFAULT gen_random_uuid()
);
ALTER TABLE public.vip_picks ADD COLUMN IF NOT EXISTS group_id uuid NOT NULL DEFAULT gen_random_uuid();
GRANT SELECT, INSERT, UPDATE, DELETE ON public.vip_picks TO authenticated;
GRANT ALL ON public.vip_picks TO service_role;
ALTER TABLE public.vip_picks ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  kind text NOT NULL DEFAULT 'general',
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.email_verifications (
  user_id uuid PRIMARY KEY,
  code text NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '20 minutes',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.email_verifications TO service_role;
ALTER TABLE public.email_verifications ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.feed_cache (
  key text PRIMARY KEY,
  payload jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.feed_cache TO service_role;
ALTER TABLE public.feed_cache ENABLE ROW LEVEL SECURITY;

DROP FUNCTION IF EXISTS public.has_role(uuid, text) CASCADE;
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$$;

DROP POLICY IF EXISTS "own roles select" ON public.user_roles;
CREATE POLICY "own roles select" ON public.user_roles FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "own profile select" ON public.profiles;
CREATE POLICY "own profile select" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
DROP POLICY IF EXISTS "own profile update" ON public.profiles;
CREATE POLICY "own profile update" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
DROP POLICY IF EXISTS "own profile insert" ON public.profiles;
CREATE POLICY "own profile insert" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
DROP POLICY IF EXISTS "admins read all profiles" ON public.profiles;
CREATE POLICY "admins read all profiles" ON public.profiles FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));
DROP POLICY IF EXISTS "admins update profiles" ON public.profiles;
CREATE POLICY "admins update profiles" ON public.profiles FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
DROP POLICY IF EXISTS "own tx select" ON public.wallet_transactions;
CREATE POLICY "own tx select" ON public.wallet_transactions FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "own bets select" ON public.bets;
CREATE POLICY "own bets select" ON public.bets FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "own selections select" ON public.bet_selections;
CREATE POLICY "own selections select" ON public.bet_selections FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.bets b WHERE b.id = bet_id AND b.user_id = auth.uid()));
DROP POLICY IF EXISTS "own deposits select" ON public.deposit_requests;
CREATE POLICY "own deposits select" ON public.deposit_requests FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "own deposits insert" ON public.deposit_requests;
CREATE POLICY "own deposits insert" ON public.deposit_requests FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND status = 'pendiente');
DROP POLICY IF EXISTS "admins read deposits" ON public.deposit_requests;
CREATE POLICY "admins read deposits" ON public.deposit_requests FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));
DROP POLICY IF EXISTS "own withdrawals select" ON public.withdrawal_requests;
CREATE POLICY "own withdrawals select" ON public.withdrawal_requests FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "admins read withdrawals" ON public.withdrawal_requests;
CREATE POLICY "admins read withdrawals" ON public.withdrawal_requests FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));
DROP POLICY IF EXISTS "own notifications select" ON public.notifications;
CREATE POLICY "own notifications select" ON public.notifications FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "own notifications update" ON public.notifications;
CREATE POLICY "own notifications update" ON public.notifications FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "maintenance users read active picks" ON public.vip_picks;
CREATE POLICY "maintenance users read active picks" ON public.vip_picks FOR SELECT TO authenticated USING (active AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.vip_maintenance));
DROP POLICY IF EXISTS "admins read picks" ON public.vip_picks;
CREATE POLICY "admins read picks" ON public.vip_picks FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));
DROP POLICY IF EXISTS "admins insert picks" ON public.vip_picks;
CREATE POLICY "admins insert picks" ON public.vip_picks FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
DROP POLICY IF EXISTS "admins update picks" ON public.vip_picks;
CREATE POLICY "admins update picks" ON public.vip_picks FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
DROP POLICY IF EXISTS "admins delete picks" ON public.vip_picks;
CREATE POLICY "admins delete picks" ON public.vip_picks FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE OR REPLACE FUNCTION public.expire_deposits()
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.deposit_requests SET status='cancelada', decided_at=now(), admin_note=COALESCE(admin_note,'Expirada automáticamente') WHERE status='pendiente' AND expires_at < now();
$$;

DROP FUNCTION IF EXISTS public.activate_membership();
CREATE OR REPLACE FUNCTION public.activate_membership(_plan text DEFAULT NULL)
RETURNS public.profiles LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _p public.profiles; _use_plan text; _price numeric; _days integer;
BEGIN
  SELECT * INTO _p FROM public.profiles WHERE id=auth.uid() FOR UPDATE;
  IF _p.id IS NULL THEN RAISE EXCEPTION 'Perfil no encontrado'; END IF;
  IF _p.membership_status='activa' AND (_p.membership_expires_at IS NULL OR _p.membership_expires_at>now()) THEN RETURN _p; END IF;
  _use_plan:=COALESCE(NULLIF(_plan,''),_p.membership_plan,'estandar');
  IF _use_plan='premium' THEN _price:=180; _days:=60; ELSIF _use_plan='ultimate' THEN _price:=250; _days:=90; ELSE _use_plan:='estandar'; _price:=100; _days:=30; END IF;
  IF _p.balance<_price THEN RAISE EXCEPTION 'Saldo insuficiente. Necesitas % para activar tu membresía',_price; END IF;
  UPDATE public.profiles SET balance=balance-_price,membership_plan=_use_plan,membership_status='activa',membership_activated_at=now(),membership_expires_at=now()+(_days||' days')::interval WHERE id=_p.id RETURNING * INTO _p;
  INSERT INTO public.wallet_transactions(user_id,label,amount) VALUES(_p.id,'Membresía VIP '||_use_plan||' ('||_days||' días)',-_price);
  RETURN _p;
END $$;

CREATE OR REPLACE FUNCTION public.activate_insurance()
RETURNS public.profiles LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _p public.profiles; _price numeric:=250;
BEGIN
  SELECT * INTO _p FROM public.profiles WHERE id=auth.uid() FOR UPDATE;
  IF _p.id IS NULL THEN RAISE EXCEPTION 'Perfil no encontrado'; END IF;
  IF _p.insurance_status='activa' AND (_p.insurance_expires_at IS NULL OR _p.insurance_expires_at>now()) THEN RETURN _p; END IF;
  IF _p.balance<_price THEN RAISE EXCEPTION 'Saldo insuficiente. Necesitas % para activar el seguro de apuestas',_price; END IF;
  UPDATE public.profiles SET balance=balance-_price,insurance_status='activa',insurance_activated_at=now(),insurance_expires_at=now()+interval '365 days' WHERE id=_p.id RETURNING * INTO _p;
  INSERT INTO public.wallet_transactions(user_id,label,amount) VALUES(_p.id,'Seguro de apuestas (1 año)',-_price);
  RETURN _p;
END $$;

CREATE OR REPLACE FUNCTION public.request_deposit(_amount numeric,_method text)
RETURNS public.deposit_requests LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _r public.deposit_requests; BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'No autenticado'; END IF;
  IF _amount IS NULL OR _amount<=0 THEN RAISE EXCEPTION 'Monto inválido'; END IF;
  PERFORM public.expire_deposits();
  INSERT INTO public.deposit_requests(user_id,amount,method) VALUES(auth.uid(),_amount,COALESCE(NULLIF(_method,''),'Transferencia')) RETURNING * INTO _r;
  RETURN _r;
END $$;

CREATE OR REPLACE FUNCTION public.admin_decide_deposit(_id uuid,_approve boolean,_amount numeric DEFAULT NULL)
RETURNS public.deposit_requests LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _r public.deposit_requests; _final numeric; _locked numeric; _release numeric; BEGIN
  IF NOT public.has_role(auth.uid(),'admin'::public.app_role) THEN RAISE EXCEPTION 'No autorizado'; END IF;
  SELECT * INTO _r FROM public.deposit_requests WHERE id=_id FOR UPDATE;
  IF _r.id IS NULL THEN RAISE EXCEPTION 'Solicitud no encontrada'; END IF; IF _r.status<>'pendiente' THEN RETURN _r; END IF;
  IF _approve THEN _final:=COALESCE(_amount,_r.amount); IF _final<=0 THEN RAISE EXCEPTION 'Monto inválido'; END IF;
    SELECT COALESCE(bonus_locked,0) INTO _locked FROM public.profiles WHERE id=_r.user_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Perfil no encontrado'; END IF;
    _release:=round(LEAST(GREATEST(_locked,0),_final),2);
    UPDATE public.profiles SET balance=balance+_final,bonus=bonus+_release,bonus_locked=GREATEST(_locked-_release,0) WHERE id=_r.user_id;
    INSERT INTO public.wallet_transactions(user_id,label,amount) VALUES(_r.user_id,'Depósito aprobado ('||_r.method||')',_final);
    IF _release>0 THEN
      INSERT INTO public.wallet_transactions(user_id,label,amount) VALUES(_r.user_id,'Bono de bienvenida liberado',_release);
    END IF;
    UPDATE public.deposit_requests SET status='aprobada',amount=_final,decided_by=auth.uid(),decided_at=now() WHERE id=_id RETURNING * INTO _r;
  ELSE UPDATE public.deposit_requests SET status='cancelada',decided_by=auth.uid(),decided_at=now() WHERE id=_id RETURNING * INTO _r; END IF;
  RETURN _r;
END $$;

CREATE OR REPLACE FUNCTION public.admin_set_vip_maintenance(_user_id uuid,_on boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
  IF NOT public.has_role(auth.uid(),'admin'::public.app_role) THEN RAISE EXCEPTION 'No autorizado'; END IF;
  UPDATE public.profiles SET vip_maintenance=_on WHERE id=_user_id; RETURN _on;
END $$;

CREATE OR REPLACE FUNCTION public.admin_activate_membership(_user_id uuid,_plan text DEFAULT NULL)
RETURNS public.profiles LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _p public.profiles; _use_plan text; _days integer; BEGIN
  IF NOT public.has_role(auth.uid(),'admin'::public.app_role) THEN RAISE EXCEPTION 'No autorizado'; END IF;
  SELECT * INTO _p FROM public.profiles WHERE id=_user_id FOR UPDATE; IF _p.id IS NULL THEN RAISE EXCEPTION 'Perfil no encontrado'; END IF;
  _use_plan:=COALESCE(NULLIF(_plan,''),_p.membership_plan,'estandar'); IF _use_plan='premium' THEN _days:=60; ELSIF _use_plan='ultimate' THEN _days:=90; ELSE _use_plan:='estandar'; _days:=30; END IF;
  UPDATE public.profiles SET membership_plan=_use_plan,membership_status='activa',membership_activated_at=now(),membership_expires_at=now()+(_days||' days')::interval WHERE id=_user_id RETURNING * INTO _p;
  RETURN _p;
END $$;

CREATE OR REPLACE FUNCTION public.admin_set_vat(_user_id uuid,_code text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
  IF NOT public.has_role(auth.uid(),'admin'::public.app_role) THEN RAISE EXCEPTION 'No autorizado'; END IF;
  UPDATE public.profiles SET vat_code=NULLIF(upper(trim(_code)),'') WHERE id=_user_id; RETURN _code;
END $$;

CREATE OR REPLACE FUNCTION public.place_bet(_stake numeric, _selections jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
 _uid uuid:=auth.uid(); _p public.profiles; _odds numeric:=1; _bet_id uuid; _sel jsonb; _count integer;
 _is_vip boolean; _use_bonus boolean; _from_bal numeric; _from_bonus numeric; _started text; _dup text;
BEGIN
 IF _uid IS NULL THEN RAISE EXCEPTION 'No autenticado'; END IF;
 IF _stake IS NULL OR _stake<=0 THEN RAISE EXCEPTION 'Monto inválido'; END IF;
 IF jsonb_typeof(_selections) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'El boleto está vacío'; END IF;
 _count:=jsonb_array_length(_selections);
 IF _count=0 THEN RAISE EXCEPTION 'El boleto está vacío'; END IF;
 SELECT EXISTS(SELECT 1 FROM jsonb_array_elements(_selections) s WHERE s->>'market' LIKE 'VIP %') INTO _is_vip;
 SELECT EXISTS(SELECT 1 FROM jsonb_array_elements(_selections) s WHERE s->>'useBonus'='true') INTO _use_bonus;
 IF _use_bonus THEN
   IF _is_vip THEN RAISE EXCEPTION 'El bono no se puede usar en pronósticos VIP'; END IF;
   IF EXISTS(SELECT 1 FROM jsonb_array_elements(_selections) s WHERE NULLIF(s->>'commenceTime','') IS NULL OR (s->>'commenceTime')::timestamptz<=now()) THEN
     RAISE EXCEPTION 'El bono solo se puede usar en partidos que no han comenzado';
   END IF;
 END IF;
 SELECT * INTO _p FROM public.profiles WHERE id=_uid FOR UPDATE;
 IF _p.id IS NULL THEN RAISE EXCEPTION 'Perfil no encontrado'; END IF;
 IF _is_vip THEN
   IF NOT (_p.membership_status='activa' AND (_p.membership_expires_at IS NULL OR _p.membership_expires_at>now())) THEN RAISE EXCEPTION 'Activa tu membresía VIP para apostar los pronósticos del equipo'; END IF;
   IF EXISTS(SELECT 1 FROM jsonb_array_elements(_selections) s JOIN public.vip_picks v ON v.match_name=s->>'match' AND v.active WHERE s->>'market' LIKE 'VIP %' AND COALESCE(v.min_stake_usd,0)>0 AND round(public.usd_to_local(v.min_stake_usd,_p.currency),2)<>round(_stake,2)) THEN RAISE EXCEPTION 'El monto de los pronósticos VIP es fijo: debes apostar exactamente el monto publicado para cada pronóstico.'; END IF;
   SELECT string_agg(DISTINCT s->>'match', ', ') INTO _started FROM jsonb_array_elements(_selections) s WHERE s->>'market' LIKE 'VIP %' AND NULLIF(s->>'commenceTime','') IS NOT NULL AND (s->>'commenceTime')::timestamptz <= now() - interval '3 hours 30 minutes';
   IF _started IS NOT NULL THEN RAISE EXCEPTION 'Este pronóstico VIP ya finalizó: %. Quítalo del boleto para continuar.', _started; END IF;
   SELECT string_agg(DISTINCT s->>'match', ', ') INTO _dup FROM jsonb_array_elements(_selections) s WHERE s->>'market' LIKE 'VIP %' AND EXISTS(SELECT 1 FROM public.bet_selections bs JOIN public.bets b ON b.id=bs.bet_id AND b.user_id=_uid WHERE (NULLIF(s->>'eventId','') IS NOT NULL AND bs.event_id=s->>'eventId') OR bs.match_name=s->>'match');
   IF _dup IS NOT NULL THEN RAISE EXCEPTION 'Ya apostaste este pronóstico VIP (%). Solo se puede apostar una vez.', _dup; END IF;
 END IF;
 IF _use_bonus THEN
   IF _p.bonus<_stake THEN RAISE EXCEPTION 'Saldo de bono insuficiente'; END IF;
   _from_bal:=0; _from_bonus:=_stake;
 ELSE
   IF _p.balance<_stake THEN RAISE EXCEPTION 'Saldo disponible insuficiente'; END IF;
   _from_bal:=_stake; _from_bonus:=0;
 END IF;
 FOR _sel IN SELECT * FROM jsonb_array_elements(_selections) LOOP _odds:=_odds*(_sel->>'odds')::numeric; END LOOP;
 UPDATE public.profiles SET balance=balance-_from_bal,bonus=bonus-_from_bonus WHERE id=_uid;
 INSERT INTO public.bets(user_id,code,bet_type,stake,total_odds,potential,bonus_used) VALUES(_uid,'AV-'||upper(substr(md5(random()::text),1,8)),CASE WHEN _count>1 THEN 'combinada' ELSE 'simple' END,_stake,round(_odds,3),round(_stake*_odds,2),_from_bonus) RETURNING id INTO _bet_id;
 INSERT INTO public.bet_selections(bet_id,event_id,sport_key,league,match_name,market,market_key,pick,point,odds,commence_time,market_outcomes)
 SELECT _bet_id,s->>'eventId',s->>'sportKey',s->>'league',s->>'match',s->>'market',COALESCE(s->>'marketKey','h2h'),s->>'pick',NULLIF(s->>'point','')::numeric,(s->>'odds')::numeric,NULLIF(s->>'commenceTime','')::timestamptz,
 CASE WHEN s->>'market' LIKE 'VIP %' THEN (SELECT vp.market_outcomes FROM public.vip_picks vp WHERE vp.event_id=s->>'eventId' AND vp.market_key=regexp_replace(COALESCE(s->>'marketKey',''), '^vip-', '') AND vp.pick=s->>'pick' ORDER BY vp.created_at DESC LIMIT 1) WHEN jsonb_typeof(s->'marketOutcomes')='array' THEN s->'marketOutcomes' ELSE NULL END FROM jsonb_array_elements(_selections) s;
 IF _from_bal>0 THEN INSERT INTO public.wallet_transactions(user_id,label,amount) VALUES(_uid,'Apuesta '||_count||' selección(es)',-_from_bal); END IF;
 IF _from_bonus>0 THEN INSERT INTO public.wallet_transactions(user_id,label,amount) VALUES(_uid,'Bono: apuesta '||_count||' selección(es)',-_from_bonus); END IF;
 RETURN _bet_id;
END $function$;
REVOKE ALL ON FUNCTION public.place_bet(numeric,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.place_bet(numeric,jsonb) TO authenticated;
GRANT ALL ON FUNCTION public.place_bet(numeric,jsonb) TO service_role;

CREATE TABLE IF NOT EXISTS public.bonus_event_states (event_id text PRIMARY KEY, commence_time timestamptz NOT NULL, live boolean NOT NULL, completed boolean NOT NULL, checked_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.bonus_event_states TO service_role;
ALTER TABLE public.bonus_event_states ENABLE ROW LEVEL SECURITY;
DO $patch$
DECLARE definition text;
BEGIN
 SELECT pg_get_functiondef('public.place_bet(numeric,jsonb)'::regprocedure) INTO definition;
 definition := replace(definition, 'IF _use_bonus THEN', 'IF _use_bonus THEN
   IF EXISTS(SELECT 1 FROM jsonb_array_elements(_selections) s WHERE NOT EXISTS(SELECT 1 FROM public.bonus_event_states e WHERE e.event_id=s->>''eventId'' AND NOT e.live AND NOT e.completed AND e.commence_time>now() AND e.checked_at>now()-interval ''30 seconds'')) THEN
     RAISE EXCEPTION ''El bono solo se puede usar en partidos próximos con horario confirmado.'';
   END IF;');
 EXECUTE definition;
END $patch$;

CREATE OR REPLACE FUNCTION public.wallet_move(_amount numeric,_kind text)
RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _uid uuid:=auth.uid(); _bal numeric; BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'No autenticado'; END IF; IF _amount IS NULL OR _amount<=0 THEN RAISE EXCEPTION 'Monto inválido'; END IF;
  SELECT balance INTO _bal FROM public.profiles WHERE id=_uid FOR UPDATE; IF _bal IS NULL THEN RAISE EXCEPTION 'Perfil no encontrado'; END IF;
  IF _kind='retiro' THEN IF _bal<_amount THEN RAISE EXCEPTION 'Saldo insuficiente'; END IF; UPDATE public.profiles SET balance=balance-_amount WHERE id=_uid RETURNING balance INTO _bal; INSERT INTO public.wallet_transactions(user_id,label,amount) VALUES(_uid,'Retiro',-_amount);
  ELSE UPDATE public.profiles SET balance=balance+_amount WHERE id=_uid RETURNING balance INTO _bal; INSERT INTO public.wallet_transactions(user_id,label,amount) VALUES(_uid,'Depósito',_amount); END IF;
  RETURN _bal;
END $$;

CREATE OR REPLACE FUNCTION public.request_withdrawal(_amount numeric,_amount_usd numeric,_bank text,_account text,_holder text,_doc text,_vat text)
RETURNS public.withdrawal_requests LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _p public.profiles; _r public.withdrawal_requests; BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'No autenticado'; END IF; IF _amount IS NULL OR _amount<=0 THEN RAISE EXCEPTION 'Monto inválido'; END IF;
  IF _amount_usd IS NULL OR _amount_usd<3000 THEN RAISE EXCEPTION 'El retiro mínimo es 3000 USD'; END IF;
  IF COALESCE(trim(_bank),'')='' OR COALESCE(trim(_account),'')='' THEN RAISE EXCEPTION 'Completa los datos bancarios'; END IF;
  SELECT * INTO _p FROM public.profiles WHERE id=auth.uid() FOR UPDATE; IF _p.id IS NULL THEN RAISE EXCEPTION 'Perfil no encontrado'; END IF;
  IF COALESCE(trim(_p.vat_code),'')='' OR upper(trim(COALESCE(_vat,'')))<>upper(trim(_p.vat_code)) THEN RAISE EXCEPTION 'Código VAT incorrecto'; END IF;
  IF _p.balance<_amount THEN RAISE EXCEPTION 'Saldo insuficiente'; END IF;
  UPDATE public.profiles SET balance=balance-_amount WHERE id=_p.id;
  INSERT INTO public.wallet_transactions(user_id,label,amount) VALUES(_p.id,'Retiro solicitado ('||_bank||')',-_amount);
  INSERT INTO public.withdrawal_requests(user_id,amount,amount_usd,bank,account_number,account_holder,doc_id) VALUES(_p.id,_amount,_amount_usd,_bank,_account,COALESCE(NULLIF(trim(_holder),''),COALESCE(_p.first_name,'')||' '||COALESCE(_p.last_name,'')),NULLIF(trim(_doc),'')) RETURNING * INTO _r;
  RETURN _r;
END $$;

CREATE OR REPLACE FUNCTION public.admin_decide_withdrawal(_id uuid,_approve boolean)
RETURNS public.withdrawal_requests LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _r public.withdrawal_requests; BEGIN
  IF NOT public.has_role(auth.uid(),'admin'::public.app_role) THEN RAISE EXCEPTION 'No autorizado'; END IF;
  SELECT * INTO _r FROM public.withdrawal_requests WHERE id=_id FOR UPDATE; IF _r.id IS NULL THEN RAISE EXCEPTION 'Solicitud no encontrada'; END IF; IF _r.status<>'pendiente' THEN RETURN _r; END IF;
  IF _approve THEN UPDATE public.withdrawal_requests SET status='pagada',decided_by=auth.uid(),decided_at=now() WHERE id=_id RETURNING * INTO _r;
  ELSE UPDATE public.profiles SET balance=balance+_r.amount WHERE id=_r.user_id; INSERT INTO public.wallet_transactions(user_id,label,amount) VALUES(_r.user_id,'Retiro rechazado (reembolso)',_r.amount); UPDATE public.withdrawal_requests SET status='cancelada',decided_by=auth.uid(),decided_at=now() WHERE id=_id RETURNING * INTO _r; END IF;
  RETURN _r;
END $$;

CREATE OR REPLACE FUNCTION public.settle_bet(_bet_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
  _has_open boolean;
  _has_lost boolean;
  _all_void boolean;
  _bet public.bets%ROWTYPE;
  _payout numeric;
BEGIN
  SELECT * INTO _bet FROM public.bets WHERE id=_bet_id FOR UPDATE;
  IF _bet.id IS NULL OR _bet.status<>'abierta' THEN RETURN 'skip'; END IF;
  SELECT bool_or(result='abierta'),bool_or(result='perdida'),bool_and(result='anulada')
    INTO _has_open,_has_lost,_all_void FROM public.bet_selections WHERE bet_id=_bet_id;
  IF _has_lost THEN
    UPDATE public.bets SET status='perdida',payout=0,settled_at=now() WHERE id=_bet_id;
    RETURN 'perdida';
  END IF;
  IF _has_open THEN RETURN 'abierta'; END IF;
  IF _all_void THEN
    UPDATE public.bets SET status='anulada',payout=_bet.stake,settled_at=now() WHERE id=_bet_id;
    UPDATE public.profiles SET balance=balance+_bet.stake WHERE id=_bet.user_id;
    INSERT INTO public.wallet_transactions(user_id,label,amount) VALUES(_bet.user_id,'Apuesta anulada (reembolso)',_bet.stake);
    RETURN 'anulada';
  END IF;
  SELECT round(_bet.stake*exp(sum(ln(CASE WHEN result='anulada' THEN 1 ELSE odds END))),2)
    INTO _payout FROM public.bet_selections WHERE bet_id=_bet_id;
  UPDATE public.bets SET status='ganada',payout=_payout,settled_at=now() WHERE id=_bet_id;
  UPDATE public.profiles SET balance=balance+_payout WHERE id=_bet.user_id;
  INSERT INTO public.wallet_transactions(user_id,label,amount) VALUES(_bet.user_id,'Apuesta ganada',_payout);
  RETURN 'ganada';
END $$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
  _metadata jsonb:=COALESCE(NEW.raw_user_meta_data,'{}'::jsonb);
  _currency text:=upper(COALESCE(NULLIF(NEW.raw_user_meta_data->>'currency',''),'USD'));
  _welcome_bonus numeric:=public.usd_to_local(500,upper(COALESCE(NULLIF(NEW.raw_user_meta_data->>'currency',''),'USD')));
BEGIN
  INSERT INTO public.profiles(
    id,email,display_name,balance,bonus,bonus_locked,first_name,middle_name,last_name,phone,
    date_of_birth,country,currency,membership_plan
  ) VALUES (
    NEW.id,NEW.email,
    COALESCE(NULLIF(trim(COALESCE(_metadata->>'first_name','')||' '||COALESCE(_metadata->>'last_name','')),''),_metadata->>'display_name',split_part(NEW.email,'@',1)),
    0,0,_welcome_bonus,_metadata->>'first_name',_metadata->>'middle_name',_metadata->>'last_name',_metadata->>'phone',
    NULLIF(_metadata->>'date_of_birth','')::date,_metadata->>'country',
    _currency,
    COALESCE(NULLIF(_metadata->>'membership_plan',''),'estandar')
  ) ON CONFLICT(id) DO NOTHING;
  IF lower(COALESCE(NEW.email,''))='eprofessionaltips@gmail.com' THEN
    INSERT INTO public.user_roles(user_id,role) VALUES(NEW.id,'admin'::public.app_role)
    ON CONFLICT(user_id,role) DO NOTHING;
  END IF;
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION public.has_role(uuid,public.app_role) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.activate_membership(text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.activate_insurance() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.request_deposit(numeric,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.admin_decide_deposit(uuid,boolean,numeric) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.admin_set_vip_maintenance(uuid,boolean) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.admin_activate_membership(uuid,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.admin_set_vat(uuid,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.place_bet(numeric,jsonb) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.wallet_move(numeric,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.request_withdrawal(numeric,numeric,text,text,text,text,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.admin_decide_withdrawal(uuid,boolean) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.settle_bet(uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.expire_deposits() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(uuid,public.app_role) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.activate_membership(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.activate_insurance() TO authenticated;
GRANT EXECUTE ON FUNCTION public.request_deposit(numeric,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_decide_deposit(uuid,boolean,numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_vip_maintenance(uuid,boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_activate_membership(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_vat(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.place_bet(numeric,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.wallet_move(numeric,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.request_withdrawal(numeric,numeric,text,text,text,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_decide_withdrawal(uuid,boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.settle_bet(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.expire_deposits() TO service_role;

-- Ensure the known administrator role exists (the account must already be registered).
INSERT INTO public.user_roles(user_id,role)
SELECT id,'admin'::public.app_role FROM auth.users WHERE lower(email)='eprofessionaltips@gmail.com'
ON CONFLICT(user_id,role) DO NOTHING;

-- Backfill profiles for accounts created before this repair was installed.
INSERT INTO public.profiles(id,email,display_name)
SELECT u.id,u.email,COALESCE(NULLIF(trim(COALESCE(u.raw_user_meta_data->>'first_name','')||' '||COALESCE(u.raw_user_meta_data->>'last_name','')),''),u.raw_user_meta_data->>'display_name',split_part(u.email,'@',1))
FROM auth.users u
ON CONFLICT(id) DO UPDATE SET email=EXCLUDED.email;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

NOTIFY pgrst, 'reload schema';

-- Stop with a clear error if a partial SQL run failed before installing an app action.
DO $$
DECLARE _missing text;
BEGIN
  SELECT string_agg(required.name,', ' ORDER BY required.name) INTO _missing
  FROM (VALUES
    ('activate_insurance'),('activate_membership'),('admin_activate_membership'),
    ('admin_decide_deposit'),('admin_decide_withdrawal'),('admin_set_vat'),
    ('admin_set_vip_maintenance'),('expire_deposits'),('has_role'),('place_bet'),
    ('request_deposit'),('request_withdrawal'),('settle_bet'),('wallet_move')
  ) AS required(name)
  WHERE NOT EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.proname=required.name
  );
  IF _missing IS NOT NULL THEN RAISE EXCEPTION 'APUESTAVIP repair incomplete. Missing functions: %',_missing; END IF;
END $$;