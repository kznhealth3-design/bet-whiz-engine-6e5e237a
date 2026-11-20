-- VERCEL-CONNECTED DATABASE ONLY. Redeploy the updated app BEFORE running this.
-- Based on the complete funding histories supplied by the operator:
--   Gerardo: 511.50 win - 250 insurance - 100 open stake = 161.50 remaining.
--   Nelson: original real deposits fully spent before the 731.88 bonus win;
--           all subsequent betting funds reconcile to 83,371.01 remaining.
-- Clears those two VERIFIED derived balances and cancels their derived open bets
-- WITHOUT refunding promotional money. Cancels only Gerardo's bonus-paid insurance.
-- Nelson's earlier insurance and all memberships are preserved.
-- The admin account is NOT changed: its insurance predates the bonus, and mixed
-- funds/withdrawals require a separate review rather than an invented allocation.
-- Bet/payment rows and original bonus_used values remain available for audit.
-- If either account changed since the supplied report, EVERYTHING rolls back.
-- Safe to rerun: accounts already retired are skipped, never debited again.
BEGIN;
SET LOCAL lock_timeout='10s';
LOCK TABLE public.profiles,public.bets,public.bet_selections,
 public.wallet_transactions,public.deposit_requests,public.withdrawal_requests,
 public.bonus_retirement_audit IN ACCESS EXCLUSIVE MODE;

DO $$
DECLARE
 expected record; p public.profiles; root public.bets; credit public.wallet_transactions;
 b public.bets; cash_before numeric; cash_total numeric; ledger_wins numeric; bet_wins numeric;
 payment_count integer;
BEGIN
 FOR expected IN SELECT * FROM (VALUES
   ('a2b9d77f-aa5a-4a5f-af54-b2ea5fb3028a'::uuid,
    'd5b1df9d-4621-4cbf-ba56-dfdb5b82d801'::uuid,
    'dd56c0fb-c16f-40fb-949d-7397d3800982'::uuid,
    'AV-7F32055F',511.50::numeric,161.50::numeric,8,2,100::numeric,true,
    '2026-11-20T20:08:02.322174Z'::timestamptz),
   ('9e92faa7-220f-4f51-9855-de264304f2b7'::uuid,
    '52676367-c5c3-427b-8b92-ab1df24e6374'::uuid,
    'd30446a9-4e02-48a3-9ea6-891c7e50b374'::uuid,
    'AV-1BE87ACF',731.88::numeric,83371.01::numeric,37,18,150::numeric,false,
    '2026-10-22T01:34:48.486082Z'::timestamptz)
 ) AS x(user_id,root_id,credit_id,root_code,root_payout,expected_balance,
        tx_count,bet_count,open_stake,cancel_insurance,insurance_date)
 LOOP
   IF EXISTS(SELECT 1 FROM public.bonus_retirement_audit
      WHERE operation='verified-derived-account-v1' AND entity_id=expected.user_id) THEN
     RAISE NOTICE 'Already retired account %, skipping without touching new funds.',expected.user_id;
     CONTINUE;
   END IF;
   SELECT * INTO p FROM public.profiles WHERE id=expected.user_id;
   IF p.id IS NULL OR p.currency IS DISTINCT FROM 'USD'
      OR p.balance IS DISTINCT FROM expected.expected_balance THEN
     RAISE EXCEPTION 'Account % changed or does not match the reviewed USD balance; no cleanup applied.',expected.user_id;
   END IF;
   IF (SELECT count(*) FROM public.wallet_transactions WHERE user_id=p.id)<>expected.tx_count
      OR (SELECT count(*) FROM public.bets WHERE user_id=p.id)<>expected.bet_count
      OR EXISTS(SELECT 1 FROM public.withdrawal_requests WHERE user_id=p.id) THEN
     RAISE EXCEPTION 'History changed for account %; obtain a fresh review before cleanup.',p.id;
   END IF;
   SELECT * INTO root FROM public.bets WHERE id=expected.root_id AND user_id=p.id;
   SELECT * INTO credit FROM public.wallet_transactions WHERE id=expected.credit_id AND user_id=p.id;
   IF root.id IS NULL OR root.code IS DISTINCT FROM expected.root_code
      OR root.status IS DISTINCT FROM 'ganada' OR root.stake IS DISTINCT FROM 100
      OR root.bonus_used IS DISTINCT FROM 100 OR root.payout IS DISTINCT FROM expected.root_payout
      OR root.pending_payout IS DISTINCT FROM 0 OR credit.id IS NULL
      OR credit.label IS DISTINCT FROM 'Apuesta ganada'
      OR credit.amount IS DISTINCT FROM expected.root_payout
      OR credit.created_at IS DISTINCT FROM root.settled_at THEN
     RAISE EXCEPTION 'Source bonus win/payment does not match the reviewed evidence for %.',p.id;
   END IF;
   SELECT COALESCE(sum(amount),0) INTO cash_before FROM public.wallet_transactions
    WHERE user_id=p.id AND created_at<credit.created_at AND label !~* '^bono';
   SELECT COALESCE(sum(amount),0) INTO cash_total FROM public.wallet_transactions
    WHERE user_id=p.id AND label !~* '^bono';
   IF cash_before<>0 OR cash_total<>p.balance THEN
     RAISE EXCEPTION 'Real-money funding does not reconcile for %; legitimate funds must not be removed.',p.id;
   END IF;
   IF EXISTS(SELECT 1 FROM public.deposit_requests WHERE user_id=p.id
      AND status='aprobada' AND decided_at>=credit.created_at)
      OR EXISTS(SELECT 1 FROM public.wallet_transactions WHERE user_id=p.id
       AND created_at>=credit.created_at AND label !~* '^bono'
       AND ((amount>0 AND label<>'Apuesta ganada')
         OR (amount<0 AND label NOT LIKE 'Apuesta % selección(es)'
          AND label<>'Membresía VIP estandar (30 días)'
          AND label<>'Seguro de apuestas (1 año)'))) THEN
     RAISE EXCEPTION 'Additional real-money funding/adjustments found for %; stop for review.',p.id;
   END IF;
   SELECT sum(amount) INTO ledger_wins FROM public.wallet_transactions
    WHERE user_id=p.id AND created_at>=credit.created_at AND label='Apuesta ganada';
   SELECT sum(payout) INTO bet_wins FROM public.bets
    WHERE user_id=p.id AND (id=root.id OR created_at>credit.created_at) AND status='ganada';
   IF ledger_wins IS DISTINCT FROM bet_wins
      OR EXISTS(SELECT 1 FROM public.bets WHERE user_id=p.id AND created_at>credit.created_at
       AND (bonus_used<>0 OR status NOT IN ('ganada','abierta') OR pending_payout<>0))
      OR (SELECT count(*) FROM public.bets WHERE user_id=p.id AND status='abierta')<>1
      OR (SELECT sum(stake) FROM public.bets WHERE user_id=p.id AND status='abierta')
          IS DISTINCT FROM expected.open_stake THEN
     RAISE EXCEPTION 'Descendant bets/payouts do not match the fully bonus-derived history for %.',p.id;
   END IF;
   IF expected.cancel_insurance THEN
     SELECT count(*) INTO payment_count FROM public.wallet_transactions
      WHERE user_id=p.id AND label='Seguro de apuestas (1 año)' AND amount=-250
        AND created_at=expected.insurance_date AND created_at>credit.created_at;
     IF payment_count<>1 OR NOT (
       (p.insurance_status='activa' AND p.insurance_activated_at=expected.insurance_date)
       OR (p.insurance_status='inactiva' AND EXISTS(SELECT 1 FROM public.bonus_retirement_audit
         WHERE operation='confirmed-insurance-51150-v1' AND entity_id=root.id))
     ) THEN
       RAISE EXCEPTION 'Current insurance does not match the verified bonus-paid activation for %.',p.id;
     END IF;
   ELSE
     IF p.insurance_status IS DISTINCT FROM 'activa'
        OR p.insurance_activated_at IS DISTINCT FROM expected.insurance_date
        OR p.insurance_activated_at>=credit.created_at THEN
       RAISE EXCEPTION 'Earlier legitimate insurance changed for %; stop for review.',p.id;
     END IF;
   END IF;

   INSERT INTO public.bonus_retirement_audit(operation,entity_id,user_id,before_data)
    VALUES('verified-derived-account-v1',p.id,p.id,jsonb_build_object(
      'balance',p.balance,'currency',p.currency,'cash_before_bonus_win',cash_before,
      'source_bet_id',root.id,'source_credit_id',credit.id,
      'insurance_status',p.insurance_status,'insurance_activated_at',p.insurance_activated_at,
      'insurance_expires_at',p.insurance_expires_at,'cancel_insurance',expected.cancel_insurance,
      'wallet_transaction_count',expected.tx_count,'bet_count',expected.bet_count
    ));
   FOR b IN SELECT * FROM public.bets WHERE user_id=p.id
      AND (id=root.id OR created_at>credit.created_at) ORDER BY created_at,id LOOP
     INSERT INTO public.bonus_retirement_audit(operation,entity_id,user_id,before_data)
      VALUES('derived-bet-finance-v1',b.id,p.id,jsonb_build_object('bet',to_jsonb(b),
        'selections',(SELECT COALESCE(jsonb_agg(to_jsonb(s)),'[]'::jsonb)
          FROM public.bet_selections s WHERE s.bet_id=b.id),
        'source_bet_id',root.id,'funding','Verified zero real balance before bonus win; no later real credits'));
     IF b.status='abierta' THEN
       UPDATE public.bet_selections SET result='anulada' WHERE bet_id=b.id;
       UPDATE public.bets SET status='anulada',payout=0,pending_payout=0,settled_at=now() WHERE id=b.id;
     END IF;
   END LOOP;
   UPDATE public.profiles SET balance=balance-expected.expected_balance,
     insurance_status=CASE WHEN expected.cancel_insurance THEN 'inactiva' ELSE insurance_status END,
     insurance_activated_at=CASE WHEN expected.cancel_insurance THEN NULL ELSE insurance_activated_at END,
     insurance_expires_at=CASE WHEN expected.cancel_insurance THEN NULL ELSE insurance_expires_at END
     WHERE id=p.id;
   INSERT INTO public.wallet_transactions(user_id,label,amount)
    VALUES(p.id,'Reversión de saldo derivado de bonos (revisión)',-expected.expected_balance);
 END LOOP;
END $$;

-- Prevent settlement/correction from changing the financial state of retired tickets.
-- Nonfinancial dates/copy may still update; original winnings remain in the audit/history.
CREATE OR REPLACE FUNCTION public.guard_retired_ticket_finance()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM public.bonus_retirement_audit
    WHERE operation='derived-bet-finance-v1' AND entity_id=OLD.id)
    AND jsonb_build_array(NEW.user_id,NEW.status,NEW.stake,NEW.bonus_used,NEW.payout,NEW.pending_payout)
        IS DISTINCT FROM jsonb_build_array(OLD.user_id,OLD.status,OLD.stake,OLD.bonus_used,OLD.payout,OLD.pending_payout) THEN
   RAISE EXCEPTION 'This ticket was financially retired; it cannot be recredited or reopened.';
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_retired_ticket_finance ON public.bets;
CREATE TRIGGER guard_retired_ticket_finance BEFORE UPDATE ON public.bets
 FOR EACH ROW EXECUTE FUNCTION public.guard_retired_ticket_finance();
COMMIT;

SELECT p.id AS user_id,p.email,p.balance,p.currency,p.insurance_status,
 (SELECT count(*) FROM public.bets b WHERE b.user_id=p.id AND b.status='abierta') AS open_bets,
 EXISTS(SELECT 1 FROM public.bonus_retirement_audit a
  WHERE a.user_id=p.id AND a.operation='verified-derived-account-v1') AS cleanup_recorded
FROM public.profiles p WHERE p.id IN (
 'a2b9d77f-aa5a-4a5f-af54-b2ea5fb3028a','9e92faa7-220f-4f51-9855-de264304f2b7')
ORDER BY p.id;
