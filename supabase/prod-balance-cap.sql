ALTER TABLE public.bets ADD COLUMN IF NOT EXISTS pending_payout numeric NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.release_pending_payouts(_user_id uuid)
RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _p public.profiles; _cap numeric; _room numeric; _b record; _amt numeric; _total numeric := 0;
BEGIN
  SELECT * INTO _p FROM public.profiles WHERE id=_user_id FOR UPDATE;
  IF _p.id IS NULL THEN RETURN 0; END IF;
  _cap := public.usd_to_local(500000, coalesce(_p.currency,'USD'));
  _room := _cap - _p.balance;
  IF _room <= 0 THEN RETURN 0; END IF;
  FOR _b IN SELECT id, pending_payout FROM public.bets
            WHERE user_id=_user_id AND pending_payout>0 ORDER BY settled_at NULLS LAST, created_at FOR UPDATE LOOP
    EXIT WHEN _room <= 0;
    _amt := least(_room, _b.pending_payout);
    UPDATE public.bets SET pending_payout = pending_payout - _amt WHERE id=_b.id;
    _room := _room - _amt; _total := _total + _amt;
    INSERT INTO public.wallet_transactions(user_id,label,amount) VALUES(_user_id,'Apuesta ganada (pago liberado)',_amt);
  END LOOP;
  IF _total > 0 THEN UPDATE public.profiles SET balance = balance + _total WHERE id=_user_id; END IF;
  RETURN _total;
END $$;
REVOKE ALL ON FUNCTION public.release_pending_payouts(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_pending_payouts(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.settle_bet(_bet_id uuid)
 RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  _has_open boolean; _has_lost boolean; _all_void boolean;
  _bet public.bets%ROWTYPE; _payout numeric; _cash numeric;
  _p public.profiles; _cap numeric; _now numeric;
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
  SELECT * INTO _p FROM public.profiles WHERE id=_bet.user_id FOR UPDATE;
  _cap := public.usd_to_local(500000, coalesce(_p.currency,'USD'));
  _now := greatest(0, least(_payout, _cap - _p.balance));
  UPDATE public.bets SET status='ganada',payout=_payout,pending_payout=_payout-_now,settled_at=now() WHERE id=_bet_id;
  IF _now > 0 THEN
    UPDATE public.profiles SET balance=balance+_now WHERE id=_bet.user_id;
    INSERT INTO public.wallet_transactions(user_id,label,amount) VALUES(_bet.user_id,'Apuesta ganada',_now);
  END IF;
  IF _payout - _now > 0 THEN
    INSERT INTO public.notifications(user_id,title,body,kind) VALUES(_bet.user_id,
      'Pago pendiente por límite de saldo',
      'Ganaste tu apuesta ' || _bet.code || ', pero tu saldo alcanzó el máximo permitido (equivalente a 500,000 USD). El pago pendiente se acreditará automáticamente cuando realices un retiro.',
      'bet');
  END IF;
  RETURN 'ganada';
END $function$;

CREATE OR REPLACE FUNCTION public.request_withdrawal(_amount numeric, _amount_usd numeric, _bank text, _account text, _holder text, _doc text, _vat text, _cot text)
 RETURNS withdrawal_requests LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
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
  PERFORM public.release_pending_payouts(_p.id);
  RETURN _r;
END; $function$;