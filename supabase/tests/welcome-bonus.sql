-- Regression tests; execute in a disposable PostgreSQL-compatible database.
INSERT INTO public.profiles(id,balance,bonus,bonus_locked) VALUES('00000000-0000-0000-0000-000000000001',0,0,500);
INSERT INTO public.deposit_requests(id,user_id,amount,method,status) VALUES('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001',100,'Transferencia','pendiente');
SELECT public.admin_decide_deposit('00000000-0000-0000-0000-000000000002',true);
DO $$ BEGIN
IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE balance=100 AND bonus=100 AND bonus_locked=400) THEN RAISE EXCEPTION '100 deposit must release 100 bonus separately'; END IF;
END $$;
SELECT public.admin_decide_deposit('00000000-0000-0000-0000-000000000002',true);
DO $$ BEGIN
IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE balance=100 AND bonus=100 AND bonus_locked=400) THEN RAISE EXCEPTION 'Repeated approval must not double credit'; END IF;
END $$;
INSERT INTO public.deposit_requests(id,user_id,amount,method,status) VALUES('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000001',1000,'Transferencia','pendiente');
SELECT public.admin_decide_deposit('00000000-0000-0000-0000-000000000003',true);
DO $$ BEGIN
IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE balance=1100 AND bonus=500 AND bonus_locked=0) THEN RAISE EXCEPTION 'Welcome bonus must stop at 500'; END IF;
END $$;
INSERT INTO public.deposit_requests(id,user_id,amount,method,status) VALUES('00000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000001',100,'Transferencia','pendiente');
SELECT public.admin_decide_deposit('00000000-0000-0000-0000-000000000004',false);
DO $$ BEGIN
IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE balance=1100 AND bonus=500 AND bonus_locked=0) THEN RAISE EXCEPTION 'Rejected deposit must not credit bonus or balance'; END IF;
END $$;
