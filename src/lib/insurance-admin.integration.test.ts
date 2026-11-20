import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

// Execute the actual migration in isolated PostgreSQL; hosted data remains unchanged.
async function check(sql: string) {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role;
      CREATE SCHEMA auth;
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS 'SELECT nullif(current_setting(''request.jwt.claim.sub'',true),'''')::uuid';
      GRANT USAGE ON SCHEMA auth TO authenticated,anon;
      CREATE TYPE public.app_role AS ENUM ('admin','user');
      CREATE TABLE public.user_roles(user_id uuid,role public.app_role);
      CREATE FUNCTION public.has_role(_user_id uuid,_role public.app_role) RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path=public AS 'SELECT EXISTS(SELECT 1 FROM user_roles WHERE user_id=_user_id AND role=_role)';
      CREATE TABLE public.profiles(id uuid PRIMARY KEY,balance numeric,bonus numeric DEFAULT 0,bonus_locked numeric DEFAULT 0,currency text DEFAULT 'USD',insurance_status text DEFAULT 'inactiva',insurance_activated_at timestamptz,insurance_expires_at timestamptz);
      CREATE TABLE public.deposit_requests(user_id uuid,status text);
      CREATE TABLE public.wallet_transactions(user_id uuid,label text,amount numeric);
      CREATE TABLE public.bets(id uuid PRIMARY KEY,user_id uuid);
      CREATE TABLE public.bet_selections(bet_id uuid);
      CREATE FUNCTION public.usd_to_local(amount numeric,currency text) RETURNS numeric LANGUAGE sql AS 'SELECT amount';
      INSERT INTO profiles(id,balance) VALUES ('00000000-0000-0000-0000-000000000001',0),('00000000-0000-0000-0000-000000000002',1000),('00000000-0000-0000-0000-000000000003',1000);
      INSERT INTO user_roles VALUES ('00000000-0000-0000-0000-000000000003','admin');
      INSERT INTO deposit_requests VALUES ('00000000-0000-0000-0000-000000000002','aprobada');
      INSERT INTO bets VALUES ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001'),('10000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000002');
      INSERT INTO bet_selections SELECT id FROM bets;
      GRANT SELECT,UPDATE ON profiles TO authenticated;
      ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
      CREATE POLICY own_profile ON profiles TO authenticated USING(id=auth.uid()) WITH CHECK(id=auth.uid());
      ALTER TABLE bets ENABLE ROW LEVEL SECURITY;
      ALTER TABLE bet_selections ENABLE ROW LEVEL SECURITY;
      CREATE POLICY own_bets ON bets FOR SELECT TO authenticated USING(user_id=auth.uid());
      CREATE POLICY own_selections ON bet_selections FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM bets WHERE bets.id=bet_id AND bets.user_id=auth.uid()));
    `);
    await db.exec(readFileSync(new URL('../../drizzle/migrations/0025_insurance_funding_and_admin_bet_reads.sql', import.meta.url), 'utf8'));
    const results = await db.exec(`BEGIN; ${sql} ROLLBACK;`);
    assert.ok(results.length > 0, 'PostgreSQL rule assertions completed');
  } finally { await db.close(); }
}

test("insurance rejects an account without an approved deposit even with enough cash", async () => {
  await check(`DO $$ DECLARE u uuid; failed boolean:=false; BEGIN
    SELECT p.id INTO u FROM public.profiles p WHERE NOT EXISTS(SELECT 1 FROM public.deposit_requests d WHERE d.user_id=p.id AND d.status='aprobada') LIMIT 1;
    IF u IS NULL THEN RAISE EXCEPTION 'No eligible test account'; END IF;
    UPDATE public.profiles SET balance=1000000,insurance_status='inactiva' WHERE id=u;
    PERFORM set_config('request.jwt.claim.sub',u::text,true);
    BEGIN PERFORM public.activate_insurance(); EXCEPTION WHEN OTHERS THEN
      IF SQLERRM NOT LIKE '%depósito aprobado%' THEN RAISE; END IF; failed:=true;
    END;
    IF NOT failed THEN RAISE EXCEPTION 'Insurance accepted no approved deposit'; END IF;
    IF (SELECT balance FROM public.profiles WHERE id=u)<>1000000 THEN RAISE EXCEPTION 'Rejected activation changed funds'; END IF;
  END $$;`);
});

test("insurance rejects zero cash even when bonus and approved deposits exist", async () => {
  await check(`DO $$ DECLARE u uuid; failed boolean:=false; BEGIN
    SELECT p.id INTO u FROM public.profiles p WHERE EXISTS(SELECT 1 FROM public.deposit_requests d WHERE d.user_id=p.id AND d.status='aprobada') LIMIT 1;
    IF u IS NULL THEN RAISE EXCEPTION 'No deposited test account'; END IF;
    UPDATE public.profiles SET balance=0,bonus=1000000,insurance_status='inactiva' WHERE id=u;
    PERFORM set_config('request.jwt.claim.sub',u::text,true);
    BEGIN PERFORM public.activate_insurance(); EXCEPTION WHEN OTHERS THEN
      IF SQLERRM NOT LIKE '%Saldo insuficiente%' THEN RAISE; END IF; failed:=true;
    END;
    IF NOT failed THEN RAISE EXCEPTION 'Insurance accepted bonus instead of cash'; END IF;
  END $$;`);
});

test("approved-deposit insurance deducts its exact cash price once and records payment", async () => {
  await check(`DO $$ DECLARE u uuid; price numeric; before_count int; p public.profiles; BEGIN
    SELECT pr.id INTO u FROM public.profiles pr WHERE EXISTS(SELECT 1 FROM public.deposit_requests d WHERE d.user_id=pr.id AND d.status='aprobada') LIMIT 1;
    IF u IS NULL THEN RAISE EXCEPTION 'No deposited test account'; END IF;
    UPDATE public.profiles SET balance=1000000,insurance_status='inactiva' WHERE id=u;
    SELECT public.usd_to_local(250,currency) INTO price FROM public.profiles WHERE id=u;
    SELECT count(*) INTO before_count FROM public.wallet_transactions WHERE user_id=u AND label='Seguro de apuestas (1 año)';
    PERFORM set_config('request.jwt.claim.sub',u::text,true);
    p:=public.activate_insurance();
    IF p.balance<>1000000-price OR p.insurance_status<>'activa' THEN RAISE EXCEPTION 'Invalid paid activation'; END IF;
    p:=public.activate_insurance();
    IF p.balance<>1000000-price THEN RAISE EXCEPTION 'Insurance double charged'; END IF;
    IF (SELECT count(*) FROM public.wallet_transactions WHERE user_id=u AND label='Seguro de apuestas (1 año)')<>before_count+1 THEN RAISE EXCEPTION 'Missing or duplicate insurance debit'; END IF;
  END $$;`);
});

test("legacy wallet deposit calls cannot create funds", async () => {
  await check(`DO $$ DECLARE u uuid; failed boolean:=false; BEGIN
    SELECT id INTO u FROM public.profiles LIMIT 1;
    PERFORM set_config('request.jwt.claim.sub',u::text,true);
    BEGIN PERFORM public.wallet_move(100,'deposito'); EXCEPTION WHEN OTHERS THEN
      IF SQLERRM NOT LIKE '%aprobación%' THEN RAISE; END IF; failed:=true;
    END;
    IF NOT failed THEN RAISE EXCEPTION 'Self-credit deposit accepted'; END IF;
  END $$;`);
});

test("ordinary users cannot directly activate insurance or change their cash", async () => {
  await check(`SELECT set_config('request.jwt.claim.sub',(SELECT p.id::text FROM public.profiles p WHERE NOT public.has_role(p.id,'admin') LIMIT 1),true);
    SET LOCAL ROLE authenticated;
    DO $$ DECLARE failed boolean:=false; BEGIN
      IF auth.uid() IS NULL THEN RAISE EXCEPTION 'No ordinary account'; END IF;
      BEGIN UPDATE public.profiles SET insurance_status='activa',insurance_activated_at=now(),balance=balance+100 WHERE id=auth.uid(); EXCEPTION WHEN OTHERS THEN
        IF SQLERRM NOT LIKE '%operaciones autorizadas%' THEN RAISE; END IF; failed:=true;
      END;
      IF NOT failed THEN RAISE EXCEPTION 'Direct insurance/funds edit accepted'; END IF;
    END $$;`);
});

test("admin reads existing tickets and selections while ordinary users only read their own", async () => {
  await check(`SELECT set_config('test.expected_bets',(SELECT count(*)::text FROM public.bets),true),set_config('test.expected_selections',(SELECT count(*)::text FROM public.bet_selections),true);
    SELECT set_config('request.jwt.claim.sub',(SELECT user_id::text FROM public.user_roles WHERE role='admin' LIMIT 1),true);
    SET LOCAL ROLE authenticated;
    DO $$ BEGIN
      IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Missing admin test account'; END IF;
      IF (SELECT count(*) FROM public.bets)<>current_setting('test.expected_bets')::int THEN RAISE EXCEPTION 'Admin tickets hidden'; END IF;
      IF (SELECT count(*) FROM public.bet_selections)<>current_setting('test.expected_selections')::int THEN RAISE EXCEPTION 'Admin selections hidden'; END IF;
    END $$;
    RESET ROLE;
    SELECT set_config('request.jwt.claim.sub',(SELECT p.id::text FROM public.profiles p WHERE NOT public.has_role(p.id,'admin') LIMIT 1),true);
    SET LOCAL ROLE authenticated;
    DO $$ BEGIN
      IF EXISTS(SELECT 1 FROM public.bets WHERE user_id<>auth.uid()) THEN RAISE EXCEPTION 'Other users tickets exposed'; END IF;
    END $$;`);
});