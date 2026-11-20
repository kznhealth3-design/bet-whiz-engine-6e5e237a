-- VERCEL DATABASE ONLY: run in the SQL editor of the database used by Vercel.
-- Back up that database first. This is NOT a Vercel console command.
-- Ends all deposit bonuses, clears unused credit, and voids open bonus-funded bets.
-- Cash stake in mixed-funded open tickets is refunded; bonus stake is not.
-- History is retained. Settled cash winnings and insurance are NOT blindly changed:
-- run bonus-retirement-review.sql and review provenance before those adjustments.
-- Re-running this script never repeats refunds. No external services are contacted.
BEGIN;
SET LOCAL lock_timeout = '10s';
LOCK TABLE public.profiles, public.bets, public.bet_selections,
  public.wallet_transactions, public.deposit_requests IN ACCESS EXCLUSIVE MODE;

CREATE TABLE IF NOT EXISTS public.bonus_retirement_audit (
  operation text NOT NULL,
  entity_id uuid NOT NULL,
  user_id uuid NOT NULL,
  before_data jsonb NOT NULL,
  cash_refunded numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (operation, entity_id)
);
GRANT SELECT ON public.bonus_retirement_audit TO authenticated;
GRANT ALL ON public.bonus_retirement_audit TO service_role;
ALTER TABLE public.bonus_retirement_audit ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admins read bonus retirement" ON public.bonus_retirement_audit;
CREATE POLICY "admins read bonus retirement" ON public.bonus_retirement_audit
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Check malformed funding instead of inventing cash refund amounts.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM public.bets WHERE bonus_used < 0 OR bonus_used > stake) THEN
    RAISE EXCEPTION 'Invalid historic bonus funding: review bets before running retirement.';
  END IF;
END $$;

INSERT INTO public.bonus_retirement_audit(operation, entity_id, user_id, before_data)
SELECT 'unused-bonus-v1', id, id,
  jsonb_build_object('balance',p.balance,'bonus',p.bonus,'bonus_locked',p.bonus_locked,'currency',p.currency)
FROM public.profiles p WHERE bonus <> 0 OR bonus_locked <> 0
ON CONFLICT DO NOTHING;

-- A trigger protects signup and every old deposit-credit RPC, including old clients.
CREATE OR REPLACE FUNCTION public.enforce_retired_deposit_bonus()
RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
  NEW.bonus := 0;
  NEW.bonus_locked := 0;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS zzz_retired_deposit_bonus ON public.profiles;
CREATE TRIGGER zzz_retired_deposit_bonus BEFORE INSERT OR UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.enforce_retired_deposit_bonus();
ALTER TABLE public.profiles ALTER COLUMN bonus SET DEFAULT 0;
ALTER TABLE public.profiles ALTER COLUMN bonus_locked SET DEFAULT 0;
UPDATE public.profiles SET bonus=0, bonus_locked=0 WHERE bonus<>0 OR bonus_locked<>0;

-- Keep the role check, pending-only decision, cash amount, and original RPC signature.
CREATE OR REPLACE FUNCTION public.admin_decide_deposit(_id uuid, _approve boolean, _amount numeric DEFAULT NULL)
RETURNS public.deposit_requests LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _r public.deposit_requests; _final numeric;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'No autorizado'; END IF;
  SELECT * INTO _r FROM public.deposit_requests WHERE id=_id FOR UPDATE;
  IF _r.id IS NULL THEN RAISE EXCEPTION 'Solicitud no encontrada'; END IF;
  IF _r.status <> 'pendiente' THEN RETURN _r; END IF;
  IF _approve THEN
    _final := COALESCE(_amount, _r.amount);
    IF _final IS NULL OR _final<=0 THEN RAISE EXCEPTION 'Monto inválido'; END IF;
    UPDATE public.profiles SET balance=balance+_final WHERE id=_r.user_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Perfil no encontrado'; END IF;
    INSERT INTO public.wallet_transactions(user_id,label,amount)
      VALUES(_r.user_id,'Depósito aprobado ('||_r.method||')',_final);
    UPDATE public.deposit_requests SET status='aprobada',amount=_final,
      decided_by=auth.uid(),decided_at=now() WHERE id=_id RETURNING * INTO _r;
  ELSE
    UPDATE public.deposit_requests SET status='cancelada',decided_by=auth.uid(),decided_at=now()
      WHERE id=_id RETURNING * INTO _r;
  END IF;
  RETURN _r;
END $$;
REVOKE ALL ON FUNCTION public.admin_decide_deposit(uuid,boolean,numeric) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_decide_deposit(uuid,boolean,numeric) TO authenticated;

-- Refund only actual cash stake once; never delete tickets, selections or payments.
DO $$ DECLARE b public.bets; refund numeric; BEGIN
  FOR b IN SELECT * FROM public.bets WHERE status='abierta' AND bonus_used>0 ORDER BY id LOOP
    refund := b.stake-b.bonus_used;
    INSERT INTO public.bonus_retirement_audit(operation,entity_id,user_id,before_data,cash_refunded)
    VALUES('open-bet-v1',b.id,b.user_id,
      jsonb_build_object('bet',to_jsonb(b),'selections',
        (SELECT COALESCE(jsonb_agg(to_jsonb(s)),'[]'::jsonb) FROM public.bet_selections s WHERE bet_id=b.id)),refund)
    ON CONFLICT DO NOTHING;
    IF NOT FOUND THEN RAISE EXCEPTION 'Previously retired bet unexpectedly reopened: %', b.id; END IF;
    IF refund>0 THEN
      UPDATE public.profiles SET balance=balance+refund WHERE id=b.user_id;
      IF NOT FOUND THEN RAISE EXCEPTION 'Missing profile for bet %',b.id; END IF;
      INSERT INTO public.wallet_transactions(user_id,label,amount)
      VALUES(b.user_id,'Anulación de apuesta con bono '||b.code||' (reembolso de saldo real)',refund);
    END IF;
    UPDATE public.bet_selections SET result='anulada' WHERE bet_id=b.id;
    UPDATE public.bets SET status='anulada',payout=refund,pending_payout=0,settled_at=now() WHERE id=b.id;
  END LOOP;
END $$;

-- Remove only directly traceable, NOT-yet-credited, wholly bonus-funded payouts.
INSERT INTO public.bonus_retirement_audit(operation,entity_id,user_id,before_data)
SELECT 'pending-bonus-payout-v1',id,user_id,to_jsonb(b) FROM public.bets b
WHERE bonus_used>0 AND bonus_used=stake AND pending_payout>0
ON CONFLICT DO NOTHING;
UPDATE public.bets SET pending_payout=0 WHERE bonus_used>0 AND bonus_used=stake AND pending_payout>0;

-- Defense in depth: reject future bonus tickets even from legacy/direct RPC callers.
CREATE OR REPLACE FUNCTION public.reject_retired_bonus_ticket()
RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
  IF TG_OP='INSERT' AND COALESCE(NEW.bonus_used,0)>0 THEN
    RAISE EXCEPTION 'Los bonos de depósito han sido desactivados.';
  END IF;
  IF TG_OP='UPDATE' AND OLD.status='abierta' AND OLD.bonus_used>0 AND NEW.status='ganada' THEN
    RAISE EXCEPTION 'La apuesta con bono requiere anulación y revisión.';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS retired_bonus_ticket ON public.bets;
CREATE TRIGGER retired_bonus_ticket BEFORE INSERT OR UPDATE ON public.bets
FOR EACH ROW EXECUTE FUNCTION public.reject_retired_bonus_ticket();

-- Do not release contested bonus-derived payouts while historical funding is reviewed.
-- Existing non-bonus pending payouts continue working exactly as before.
CREATE OR REPLACE FUNCTION public.release_pending_payouts(_user_id uuid)
RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _p public.profiles; _cap numeric; _room numeric; _b record; _amt numeric; _total numeric:=0;
BEGIN
  SELECT * INTO _p FROM public.profiles WHERE id=_user_id FOR UPDATE;
  IF _p.id IS NULL THEN RETURN 0; END IF;
  _cap:=public.usd_to_local(500000,COALESCE(_p.currency,'USD'));
  _room:=_cap-_p.balance;
  IF _room<=0 THEN RETURN 0; END IF;
  FOR _b IN SELECT id,pending_payout FROM public.bets
    WHERE user_id=_user_id AND pending_payout>0 AND COALESCE(bonus_used,0)=0
    ORDER BY settled_at NULLS LAST,created_at FOR UPDATE LOOP
    EXIT WHEN _room<=0;
    _amt:=LEAST(_room,_b.pending_payout);
    UPDATE public.bets SET pending_payout=pending_payout-_amt WHERE id=_b.id;
    _room:=_room-_amt; _total:=_total+_amt;
    INSERT INTO public.wallet_transactions(user_id,label,amount)
      VALUES(_user_id,'Apuesta ganada (pago liberado)',_amt);
  END LOOP;
  IF _total>0 THEN UPDATE public.profiles SET balance=balance+_total WHERE id=_user_id; END IF;
  RETURN _total;
END $$;
REVOKE ALL ON FUNCTION public.release_pending_payouts(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.release_pending_payouts(uuid) TO service_role;
COMMIT;

SELECT operation,count(*) AS records,sum(cash_refunded) AS cash_refunded
FROM public.bonus_retirement_audit GROUP BY operation ORDER BY operation;
