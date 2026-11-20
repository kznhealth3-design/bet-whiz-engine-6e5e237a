-- READ ONLY. Run in the Vercel-connected database's SQL editor.
-- These are candidates, NOT proof of available bonus-derived cash or insurance funding.
-- Never deduct SUM(payout) from current balances: winnings may have been spent,
-- transferred into other bets, withdrawn, or combined with legitimate deposits.
-- Pending payout removals and open-bet refunds are stored in bonus_retirement_audit.

-- 1. Historical bonus bets, amounts actually credited, and account/insurance context.
SELECT p.id AS user_id,p.email,p.currency,p.balance,p.insurance_status,
 p.insurance_activated_at,p.insurance_expires_at,
 b.id AS bet_id,b.code,b.status,b.stake,b.bonus_used,b.payout,b.pending_payout,
 b.created_at,b.settled_at,
 CASE WHEN b.status='ganada' THEN GREATEST(b.payout-COALESCE(
   (SELECT (a.before_data->>'pending_payout')::numeric FROM public.bonus_retirement_audit a
    WHERE a.operation='pending-bonus-payout-v1' AND a.entity_id=b.id),b.pending_payout),0) ELSE 0 END
   AS historical_cash_credit_before_retirement,
 CASE WHEN b.bonus_used=b.stake THEN 'wholly bonus funded' ELSE 'mixed funding: review' END AS funding
FROM public.bets b JOIN public.profiles p ON p.id=b.user_id
WHERE b.bonus_used>0 ORDER BY p.id,b.created_at,b.id;

-- 2. Full, unpaginated transaction history only for accounts with bonus bets.
-- Review deposits, payouts, transfers, subsequent cash bets and insurance chronologically.
SELECT t.user_id,t.id AS transaction_id,t.created_at,t.label,t.amount
FROM public.wallet_transactions t
WHERE EXISTS(SELECT 1 FROM public.bets b WHERE b.user_id=t.user_id AND b.bonus_used>0)
ORDER BY t.user_id,t.created_at,t.id;

-- 3. Deposit evidence for those accounts. No bank or account-number data is included.
SELECT d.user_id,d.id AS deposit_id,d.amount,d.method,d.status,d.created_at,d.decided_at
FROM public.deposit_requests d
WHERE EXISTS(SELECT 1 FROM public.bets b WHERE b.user_id=d.user_id AND b.bonus_used>0)
ORDER BY d.user_id,d.created_at,d.id;

-- 4. Remaining withdrawals may contain already-spent winnings: do NOT debit twice.
SELECT w.user_id,w.id AS withdrawal_id,w.amount,w.status,w.created_at,w.decided_at
FROM public.withdrawal_requests w
WHERE EXISTS(SELECT 1 FROM public.bets b WHERE b.user_id=w.user_id AND b.bonus_used>0)
ORDER BY w.user_id,w.created_at,w.id;

-- 5. Subsequent real-balance bets may have reused bonus winnings; review these too.
SELECT b.user_id,b.id AS bet_id,b.code,b.stake,b.bonus_used,b.status,b.payout,
 b.pending_payout,b.created_at,b.settled_at
FROM public.bets b
WHERE EXISTS(SELECT 1 FROM public.bets initial WHERE initial.user_id=b.user_id AND initial.bonus_used>0)
ORDER BY b.user_id,b.created_at,b.id;
