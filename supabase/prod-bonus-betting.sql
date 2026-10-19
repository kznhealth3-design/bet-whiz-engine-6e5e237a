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
