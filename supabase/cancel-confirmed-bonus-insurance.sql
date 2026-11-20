-- Run only in the database connected to Vercel.
-- TARGETED cancellation requested by the operator, who confirmed that the
-- 511.50 payout from AV-7F32055F funded this account's insurance.
-- This checks the account, winning ticket and recorded insurance payment first.
-- It never subtracts money, refunds a fee, deletes a record or changes membership.
-- Remaining bonus-derived cash still requires the separate funding review.
-- Prerequisite: terminate-deposit-bonuses.sql (creates the protected audit table).
BEGIN;
SET LOCAL lock_timeout='10s';
DO $$
DECLARE
  target_user uuid := 'a2b9d77f-aa5a-4a5f-af54-b2ea5fb3028a';
  target_bet uuid := 'd5b1df9d-4621-4cbf-ba56-dfdb5b82d801';
  p public.profiles;
  b public.bets;
  payment public.wallet_transactions;
BEGIN
  SELECT * INTO p FROM public.profiles WHERE id=target_user FOR UPDATE;
  IF p.id IS NULL THEN RAISE EXCEPTION 'The confirmed account was not found. No changes made.'; END IF;
  SELECT * INTO b FROM public.bets WHERE id=target_bet AND user_id=target_user FOR UPDATE;
  IF b.id IS NULL OR b.code IS DISTINCT FROM 'AV-7F32055F'
     OR b.status IS DISTINCT FROM 'ganada' OR b.payout IS DISTINCT FROM 511.50
     OR b.stake IS DISTINCT FROM 100 OR b.bonus_used IS DISTINCT FROM 100
     OR b.pending_payout IS DISTINCT FROM 0
     OR b.settled_at IS NULL THEN
    RAISE EXCEPTION 'The confirmed 511.50 bonus-funded winning ticket does not match. No changes made.';
  END IF;
  IF p.insurance_status='inactiva' THEN
    RAISE NOTICE 'Insurance is already inactive. No changes made.';
    RETURN;
  END IF;
  IF p.insurance_status IS DISTINCT FROM 'activa' OR p.insurance_activated_at IS NULL
     OR p.insurance_activated_at<b.settled_at THEN
    RAISE EXCEPTION 'Insurance activation does not match a payment after this bonus win. No changes made.';
  END IF;
  SELECT * INTO payment FROM public.wallet_transactions t
    WHERE t.user_id=target_user AND t.label='Seguro de apuestas (1 año)'
      AND t.amount<0 AND -t.amount<=b.payout
      AND t.created_at>=b.settled_at
      AND abs(extract(epoch FROM (t.created_at-p.insurance_activated_at)))<=60
    ORDER BY abs(extract(epoch FROM (t.created_at-p.insurance_activated_at))),t.id
    LIMIT 1 FOR UPDATE;
  IF payment.id IS NULL THEN
    RAISE EXCEPTION 'A matching insurance payment was not found. Share the read-only review results; no changes made.';
  END IF;
  INSERT INTO public.bonus_retirement_audit(operation,entity_id,user_id,before_data)
  VALUES('confirmed-insurance-51150-v1',target_bet,target_user,jsonb_build_object(
    'funding_confirmation','Operator confirmed the 511.50 bonus win funded this insurance',
    'insurance_status',p.insurance_status,
    'insurance_activated_at',p.insurance_activated_at,
    'insurance_expires_at',p.insurance_expires_at,
    'balance',p.balance,
    'source_bet_id',b.id,'source_payout',b.payout,
    'insurance_payment_id',payment.id,'insurance_payment_amount',payment.amount
  )) ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This cancellation was already recorded but insurance is active again. Review the new activation before changing it.';
  END IF;
  UPDATE public.profiles SET insurance_status='inactiva',
    insurance_activated_at=NULL,insurance_expires_at=NULL WHERE id=target_user;
END $$;
COMMIT;

SELECT id AS user_id,insurance_status,insurance_activated_at,insurance_expires_at,
  balance,currency
FROM public.profiles WHERE id='a2b9d77f-aa5a-4a5f-af54-b2ea5fb3028a';