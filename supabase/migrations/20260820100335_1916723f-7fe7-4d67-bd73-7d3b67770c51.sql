
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text,
  balance numeric(14,2) NOT NULL DEFAULT 0,
  bonus numeric(14,2) NOT NULL DEFAULT 500,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own profile select" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "own profile update" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY "own profile insert" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);

CREATE TYPE public.bet_status AS ENUM ('abierta','ganada','perdida','anulada');

CREATE TABLE public.bets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  code text NOT NULL,
  bet_type text NOT NULL DEFAULT 'simple',
  stake numeric(14,2) NOT NULL CHECK (stake > 0),
  total_odds numeric(10,3) NOT NULL CHECK (total_odds >= 1),
  potential numeric(14,2) NOT NULL,
  payout numeric(14,2) NOT NULL DEFAULT 0,
  status public.bet_status NOT NULL DEFAULT 'abierta',
  created_at timestamptz NOT NULL DEFAULT now(),
  settled_at timestamptz
);
GRANT SELECT ON public.bets TO authenticated;
GRANT ALL ON public.bets TO service_role;
ALTER TABLE public.bets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own bets select" ON public.bets FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.bet_selections (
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
CREATE POLICY "own selections select" ON public.bet_selections FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.bets b WHERE b.id = bet_id AND b.user_id = auth.uid()));

CREATE TABLE public.wallet_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  label text NOT NULL,
  amount numeric(14,2) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.wallet_transactions TO authenticated;
GRANT ALL ON public.wallet_transactions TO service_role;
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own tx select" ON public.wallet_transactions FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, balance, bonus)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email,'@',1)), 0, 500)
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.wallet_transactions (user_id, label, amount) VALUES (NEW.id, 'Bono de bienvenida', 500);
  RETURN NEW;
END; $$;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Atomic bet placement: validates balance, deducts stake, writes ticket
CREATE OR REPLACE FUNCTION public.place_bet(
  _stake numeric,
  _selections jsonb
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := auth.uid();
  _bal numeric;
  _odds numeric := 1;
  _bet_id uuid;
  _sel jsonb;
  _count int;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'No autenticado'; END IF;
  IF _stake IS NULL OR _stake <= 0 THEN RAISE EXCEPTION 'Monto inválido'; END IF;
  _count := jsonb_array_length(_selections);
  IF _count = 0 THEN RAISE EXCEPTION 'El boleto está vacío'; END IF;

  SELECT balance INTO _bal FROM public.profiles WHERE id = _uid FOR UPDATE;
  IF _bal IS NULL THEN RAISE EXCEPTION 'Perfil no encontrado'; END IF;
  IF _bal < _stake THEN RAISE EXCEPTION 'Saldo insuficiente'; END IF;

  FOR _sel IN SELECT * FROM jsonb_array_elements(_selections) LOOP
    _odds := _odds * (_sel->>'odds')::numeric;
  END LOOP;

  UPDATE public.profiles SET balance = balance - _stake WHERE id = _uid;

  INSERT INTO public.bets (user_id, code, bet_type, stake, total_odds, potential)
  VALUES (_uid, 'VB-' || upper(substr(md5(random()::text),1,8)),
          CASE WHEN _count > 1 THEN 'combinada' ELSE 'simple' END,
          _stake, round(_odds,3), round(_stake * _odds, 2))
  RETURNING id INTO _bet_id;

  INSERT INTO public.bet_selections (bet_id, event_id, sport_key, league, match_name, market, market_key, pick, point, odds, commence_time)
  SELECT _bet_id,
    s->>'eventId', s->>'sportKey', s->>'league', s->>'match', s->>'market',
    COALESCE(s->>'marketKey','h2h'), s->>'pick',
    NULLIF(s->>'point','')::numeric, (s->>'odds')::numeric,
    NULLIF(s->>'commenceTime','')::timestamptz
  FROM jsonb_array_elements(_selections) s;

  INSERT INTO public.wallet_transactions (user_id, label, amount)
  VALUES (_uid, 'Apuesta ' || _count || ' selección(es)', -_stake);

  RETURN _bet_id;
END; $$;

REVOKE ALL ON FUNCTION public.place_bet(numeric, jsonb) FROM public;
GRANT EXECUTE ON FUNCTION public.place_bet(numeric, jsonb) TO authenticated;

-- Wallet: deposits and withdrawals
CREATE OR REPLACE FUNCTION public.wallet_move(_amount numeric, _kind text)
RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _bal numeric;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'No autenticado'; END IF;
  IF _amount IS NULL OR _amount <= 0 THEN RAISE EXCEPTION 'Monto inválido'; END IF;
  SELECT balance INTO _bal FROM public.profiles WHERE id = _uid FOR UPDATE;
  IF _kind = 'retiro' THEN
    IF _bal < _amount THEN RAISE EXCEPTION 'Saldo insuficiente'; END IF;
    UPDATE public.profiles SET balance = balance - _amount WHERE id = _uid RETURNING balance INTO _bal;
    INSERT INTO public.wallet_transactions (user_id, label, amount) VALUES (_uid, 'Retiro', -_amount);
  ELSE
    UPDATE public.profiles SET balance = balance + _amount WHERE id = _uid RETURNING balance INTO _bal;
    INSERT INTO public.wallet_transactions (user_id, label, amount) VALUES (_uid, 'Depósito', _amount);
  END IF;
  RETURN _bal;
END; $$;
REVOKE ALL ON FUNCTION public.wallet_move(numeric, text) FROM public;
GRANT EXECUTE ON FUNCTION public.wallet_move(numeric, text) TO authenticated;

-- Settlement helper used by trusted server code
CREATE OR REPLACE FUNCTION public.settle_bet(_bet_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _has_open boolean; _has_lost boolean; _all_void boolean; _bet public.bets%ROWTYPE; _payout numeric;
BEGIN
  SELECT * INTO _bet FROM public.bets WHERE id = _bet_id FOR UPDATE;
  IF _bet.id IS NULL OR _bet.status <> 'abierta' THEN RETURN 'skip'; END IF;
  SELECT bool_or(result = 'abierta'), bool_or(result = 'perdida'), bool_and(result = 'anulada')
    INTO _has_open, _has_lost, _all_void FROM public.bet_selections WHERE bet_id = _bet_id;
  IF _has_lost THEN
    UPDATE public.bets SET status = 'perdida', payout = 0, settled_at = now() WHERE id = _bet_id;
    RETURN 'perdida';
  END IF;
  IF _has_open THEN RETURN 'abierta'; END IF;
  IF _all_void THEN
    UPDATE public.bets SET status = 'anulada', payout = _bet.stake, settled_at = now() WHERE id = _bet_id;
    UPDATE public.profiles SET balance = balance + _bet.stake WHERE id = _bet.user_id;
    INSERT INTO public.wallet_transactions (user_id, label, amount) VALUES (_bet.user_id, 'Apuesta anulada (reembolso)', _bet.stake);
    RETURN 'anulada';
  END IF;
  SELECT round(_bet.stake * exp(sum(ln(CASE WHEN result = 'anulada' THEN 1 ELSE odds END))), 2)
    INTO _payout FROM public.bet_selections WHERE bet_id = _bet_id;
  UPDATE public.bets SET status = 'ganada', payout = _payout, settled_at = now() WHERE id = _bet_id;
  UPDATE public.profiles SET balance = balance + _payout WHERE id = _bet.user_id;
  INSERT INTO public.wallet_transactions (user_id, label, amount) VALUES (_bet.user_id, 'Apuesta ganada', _payout);
  RETURN 'ganada';
END; $$;
REVOKE ALL ON FUNCTION public.settle_bet(uuid) FROM public;
