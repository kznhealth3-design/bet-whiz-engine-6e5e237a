ALTER TABLE public.bets ADD COLUMN IF NOT EXISTS bonus_used numeric NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.place_bet(_stake numeric,_selections jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
  _uid uuid:=auth.uid();
  _p public.profiles;
  _odds numeric:=1;
  _bet_id uuid;
  _sel jsonb;
  _count integer;
  _is_vip boolean;
  _from_bal numeric;
  _from_bonus numeric;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'No autenticado'; END IF;
  IF _stake IS NULL OR _stake<=0 THEN RAISE EXCEPTION 'Monto inválido'; END IF;
  _count:=jsonb_array_length(_selections);
  IF _count=0 THEN RAISE EXCEPTION 'El boleto está vacío'; END IF;

  SELECT EXISTS(SELECT 1 FROM jsonb_array_elements(_selections) s WHERE s->>'market' LIKE 'VIP %') INTO _is_vip;

  SELECT * INTO _p FROM public.profiles WHERE id=_uid FOR UPDATE;
  IF _p.id IS NULL THEN RAISE EXCEPTION 'Perfil no encontrado'; END IF;

  IF _is_vip THEN
    IF NOT (_p.membership_status='activa' AND (_p.membership_expires_at IS NULL OR _p.membership_expires_at>now())) THEN
      RAISE EXCEPTION 'Activa tu membresía VIP para apostar los pronósticos del equipo';
    END IF;
    IF _p.balance<_stake THEN RAISE EXCEPTION 'Saldo insuficiente: el bono no se puede usar en pronósticos VIP'; END IF;
    _from_bal:=_stake; _from_bonus:=0;
  ELSE
    IF _p.balance+_p.bonus<_stake THEN RAISE EXCEPTION 'Saldo insuficiente'; END IF;
    _from_bal:=LEAST(_p.balance,_stake);
    _from_bonus:=_stake-_from_bal;
  END IF;

  FOR _sel IN SELECT * FROM jsonb_array_elements(_selections) LOOP _odds:=_odds*(_sel->>'odds')::numeric; END LOOP;

  UPDATE public.profiles SET balance=balance-_from_bal, bonus=bonus-_from_bonus WHERE id=_uid;

  INSERT INTO public.bets(user_id,code,bet_type,stake,total_odds,potential,bonus_used)
  VALUES(_uid,'AV-'||upper(substr(md5(random()::text),1,8)),CASE WHEN _count>1 THEN 'combinada' ELSE 'simple' END,_stake,round(_odds,3),round(_stake*_odds,2),_from_bonus)
  RETURNING id INTO _bet_id;

  INSERT INTO public.bet_selections(bet_id,event_id,sport_key,league,match_name,market,market_key,pick,point,odds,commence_time)
    SELECT _bet_id,s->>'eventId',s->>'sportKey',s->>'league',s->>'match',s->>'market',COALESCE(s->>'marketKey','h2h'),s->>'pick',NULLIF(s->>'point','')::numeric,(s->>'odds')::numeric,NULLIF(s->>'commenceTime','')::timestamptz FROM jsonb_array_elements(_selections) s;

  IF _from_bal>0 THEN
    INSERT INTO public.wallet_transactions(user_id,label,amount) VALUES(_uid,'Apuesta '||_count||' selección(es)',-_from_bal);
  END IF;
  IF _from_bonus>0 THEN
    INSERT INTO public.wallet_transactions(user_id,label,amount) VALUES(_uid,'Bono: apuesta '||_count||' selección(es)',-_from_bonus);
  END IF;
  RETURN _bet_id;
END $$;

CREATE OR REPLACE FUNCTION public.settle_bet(_bet_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
  _has_open boolean;
  _has_lost boolean;
  _all_void boolean;
  _bet public.bets%ROWTYPE;
  _payout numeric;
  _cash numeric;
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
    _cash:=_bet.stake-COALESCE(_bet.bonus_used,0);
    UPDATE public.bets SET status='anulada',payout=_bet.stake,settled_at=now() WHERE id=_bet_id;
    UPDATE public.profiles SET balance=balance+_cash, bonus=bonus+COALESCE(_bet.bonus_used,0) WHERE id=_bet.user_id;
    IF _cash>0 THEN
      INSERT INTO public.wallet_transactions(user_id,label,amount) VALUES(_bet.user_id,'Apuesta anulada (reembolso)',_cash);
    END IF;
    IF COALESCE(_bet.bonus_used,0)>0 THEN
      INSERT INTO public.wallet_transactions(user_id,label,amount) VALUES(_bet.user_id,'Bono: apuesta anulada (reembolso)',_bet.bonus_used);
    END IF;
    RETURN 'anulada';
  END IF;
  SELECT round(_bet.stake*exp(sum(ln(CASE WHEN result='anulada' THEN 1 ELSE odds END))),2)
    INTO _payout FROM public.bet_selections WHERE bet_id=_bet_id;
  UPDATE public.bets SET status='ganada',payout=_payout,settled_at=now() WHERE id=_bet_id;
  UPDATE public.profiles SET balance=balance+_payout WHERE id=_bet.user_id;
  INSERT INTO public.wallet_transactions(user_id,label,amount) VALUES(_bet.user_id,'Apuesta ganada',_payout);
  RETURN 'ganada';
END $$;

REVOKE ALL ON FUNCTION public.place_bet(numeric,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.place_bet(numeric,jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.settle_bet(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.settle_bet(uuid) TO service_role;

DROP POLICY IF EXISTS "maintenance users read active picks" ON public.vip_picks;
CREATE POLICY "users read active picks" ON public.vip_picks
FOR SELECT TO authenticated USING (active);