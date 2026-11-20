-- READ ONLY: run in the database used by Vercel, not in the Vercel console.
-- Returns ONE result table, so editors that display only the last query retain
-- the account, insurance and transaction evidence together.
-- Copy/export the complete results (including the JSON columns).
-- No balances, bets, insurance or other records are modified.
SELECT p.id AS user_id, p.email, p.currency, p.balance,
  p.insurance_status, p.insurance_activated_at, p.insurance_expires_at,
  COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'id',t.id,'created_at',t.created_at,'label',t.label,'amount',t.amount
    ) ORDER BY t.created_at,t.id)
    FROM public.wallet_transactions t WHERE t.user_id=p.id
  ),'[]'::jsonb) AS complete_wallet_history,
  COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'id',d.id,'amount',d.amount,'method',d.method,'status',d.status,
      'created_at',d.created_at,'decided_at',d.decided_at
    ) ORDER BY d.created_at,d.id)
    FROM public.deposit_requests d WHERE d.user_id=p.id
  ),'[]'::jsonb) AS complete_deposit_history,
  COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'id',w.id,'amount',w.amount,'status',w.status,
      'created_at',w.created_at,'decided_at',w.decided_at
    ) ORDER BY w.created_at,w.id)
    FROM public.withdrawal_requests w WHERE w.user_id=p.id
  ),'[]'::jsonb) AS complete_withdrawal_history,
  COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'id',b.id,'code',b.code,'stake',b.stake,'bonus_used',b.bonus_used,
      'status',b.status,'payout',b.payout,'pending_payout',b.pending_payout,
      'created_at',b.created_at,'settled_at',b.settled_at
    ) ORDER BY b.created_at,b.id)
    FROM public.bets b WHERE b.user_id=p.id
  ),'[]'::jsonb) AS complete_bet_history,
  COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'operation',a.operation,'entity_id',a.entity_id,
      'before_data',a.before_data,'cash_refunded',a.cash_refunded,'created_at',a.created_at
    ) ORDER BY a.created_at,a.entity_id)
    FROM public.bonus_retirement_audit a WHERE a.user_id=p.id
  ),'[]'::jsonb) AS retirement_adjustments
FROM public.profiles p
WHERE EXISTS (
  SELECT 1 FROM public.bets b
  WHERE b.user_id=p.id AND b.bonus_used>0 AND b.status='ganada'
)
ORDER BY p.id;