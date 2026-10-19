-- APUESTAVIP: run on the external database used by Vercel, not on a different project.
-- Prerequisites: existing profiles.bonus_locked and usd_to_local from the previous setup.
BEGIN;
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

REVOKE ALL ON FUNCTION public.admin_decide_deposit(uuid,boolean,numeric) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_decide_deposit(uuid,boolean,numeric) TO authenticated;

-- Recover missed credits without adding real balance or creating a new entitlement.
-- Existing welcome-bonus ledger credits (including legacy signup bonuses) count
-- toward the entitlement. Re-running this script does not credit them again.
DO $$
DECLARE _p record; _deposited numeric; _credited numeric; _release numeric;
BEGIN
  FOR _p IN SELECT id,bonus_locked FROM public.profiles WHERE bonus_locked>0 FOR UPDATE LOOP
    SELECT COALESCE(sum(amount),0) INTO _deposited FROM public.deposit_requests
      WHERE user_id=_p.id AND status='aprobada';
    SELECT COALESCE(sum(amount),0) INTO _credited FROM public.wallet_transactions
      WHERE user_id=_p.id AND amount>0 AND label LIKE 'Bono de bienvenida%';
    _release:=round(LEAST(_p.bonus_locked,GREATEST(_deposited-_credited,0)),2);
    IF _release>0 THEN
      UPDATE public.profiles SET bonus=bonus+_release,bonus_locked=bonus_locked-_release WHERE id=_p.id;
      INSERT INTO public.wallet_transactions(user_id,label,amount)
        VALUES(_p.id,'Bono de bienvenida liberado (regularización)',_release);
    END IF;
  END LOOP;
END $$;
COMMIT;
