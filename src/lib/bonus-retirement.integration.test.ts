import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const retirement = readFileSync(new URL('../../supabase/terminate-deposit-bonuses.sql', import.meta.url), 'utf8');
const review = readFileSync(new URL('../../supabase/bonus-retirement-review.sql', import.meta.url), 'utf8');
const combinedReview = readFileSync(new URL('../../supabase/bonus-retirement-review-single.sql', import.meta.url), 'utf8');
const cancelInsurance = readFileSync(new URL('../../supabase/cancel-confirmed-bonus-insurance.sql', import.meta.url), 'utf8');
const verifiedProceeds = readFileSync(new URL('../../supabase/retire-verified-bonus-proceeds.sql', import.meta.url), 'utf8');
const user = '00000000-0000-0000-0000-000000000001';
const admin = '00000000-0000-0000-0000-000000000002';

async function fixture() {
  const db = new PGlite();
  await db.exec(`
    CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS 'SELECT nullif(current_setting(''request.jwt.claim.sub'',true),'''')::uuid';
    GRANT USAGE ON SCHEMA auth TO authenticated,anon;
    CREATE TYPE public.app_role AS ENUM ('admin','user');
    CREATE TYPE public.bet_status AS ENUM ('abierta','ganada','perdida','anulada');
    CREATE TABLE user_roles(user_id uuid,role app_role);
    CREATE FUNCTION has_role(_user_id uuid,_role app_role) RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path=public AS 'SELECT EXISTS(SELECT 1 FROM user_roles WHERE user_id=_user_id AND role=_role)';
    CREATE TABLE profiles(id uuid PRIMARY KEY,email text,balance numeric NOT NULL DEFAULT 0,bonus numeric DEFAULT 0,bonus_locked numeric DEFAULT 0,currency text DEFAULT 'USD',insurance_status text DEFAULT 'inactiva',insurance_activated_at timestamptz,insurance_expires_at timestamptz);
    CREATE TABLE deposit_requests(id uuid PRIMARY KEY,user_id uuid,amount numeric,method text DEFAULT 'Transferencia',status text DEFAULT 'pendiente',decided_by uuid,decided_at timestamptz,created_at timestamptz DEFAULT now());
    CREATE TABLE bets(id uuid PRIMARY KEY,user_id uuid,code text,stake numeric,bonus_used numeric DEFAULT 0,payout numeric DEFAULT 0,pending_payout numeric DEFAULT 0,status bet_status DEFAULT 'abierta',created_at timestamptz DEFAULT now(),settled_at timestamptz);
    CREATE TABLE bet_selections(bet_id uuid,result bet_status DEFAULT 'abierta');
    CREATE TABLE wallet_transactions(id uuid DEFAULT gen_random_uuid(),user_id uuid,label text,amount numeric,created_at timestamptz DEFAULT now());
    CREATE TABLE withdrawal_requests(id uuid,user_id uuid,amount numeric,status text,created_at timestamptz,decided_at timestamptz);
    CREATE FUNCTION usd_to_local(amount numeric,currency text) RETURNS numeric LANGUAGE sql AS 'SELECT amount';
    INSERT INTO profiles(id,email,balance,bonus,bonus_locked,insurance_status) VALUES
      ('${user}','user@example.test',251,200,300,'activa'),('${admin}','admin@example.test',1000,100,400,'inactiva');
    INSERT INTO user_roles VALUES('${admin}','admin');
    INSERT INTO deposit_requests(id,user_id,amount) VALUES('20000000-0000-0000-0000-000000000001','${user}',100);
    INSERT INTO bets(id,user_id,code,stake,bonus_used,status,payout,pending_payout) VALUES
      ('10000000-0000-0000-0000-000000000001','${user}','PURE',50,50,'abierta',0,0),
      ('10000000-0000-0000-0000-000000000002','${user}','MIXED',100,40,'abierta',0,0),
      ('10000000-0000-0000-0000-000000000003','${user}','CASH',80,0,'abierta',0,0),
      ('10000000-0000-0000-0000-000000000004','${user}','BONUSWIN',50,50,'ganada',400,100),
      ('10000000-0000-0000-0000-000000000005','${user}','CASHWIN',50,0,'ganada',400,100),
      ('10000000-0000-0000-0000-000000000006','${user}','MIXEDWIN',100,40,'ganada',400,100);
    INSERT INTO bet_selections SELECT id,'abierta' FROM bets WHERE status='abierta';
    INSERT INTO wallet_transactions(user_id,label,amount) VALUES('${user}','Apuesta ganada',300);
  `);
  return db;
}

async function run(check: (db: PGlite) => Promise<void>) {
  const db = await fixture();
  try { await db.exec(retirement); await check(db); } finally { await db.close(); }
}

async function value(db: PGlite, sql: string) {
  const result = await db.query<{ value: string | number }>(sql);
  const row = result.rows[0];
  assert.ok(row, 'Expected a concrete database result');
  return row.value;
}

test('existing unused bonuses are zero for every account without taking cash', async () => {
  await run(async db => {
    assert.equal(Number(await value(db,'SELECT count(*) AS value FROM profiles WHERE bonus<>0 OR bonus_locked<>0')),0);
    assert.equal(Number(await value(db,`SELECT balance AS value FROM profiles WHERE id='${admin}'`)),1000);
    assert.equal(Number(await value(db,"SELECT count(*) AS value FROM bonus_retirement_audit WHERE operation='unused-bonus-v1'")),2);
  });
});

test('signup and legacy profile credits cannot recreate either bonus bucket', async () => {
  await run(async db => {
    await db.exec(`INSERT INTO profiles(id,bonus,bonus_locked) VALUES('00000000-0000-0000-0000-000000000003',500,500); UPDATE profiles SET bonus=500,bonus_locked=500;`);
    assert.equal(Number(await value(db,'SELECT count(*) AS value FROM profiles WHERE bonus<>0 OR bonus_locked<>0')),0);
  });
});

test('approved deposits credit exactly cash once and never grant a bonus', async () => {
  await run(async db => {
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${admin}',false); SELECT admin_decide_deposit('20000000-0000-0000-0000-000000000001',true); SELECT admin_decide_deposit('20000000-0000-0000-0000-000000000001',true);`);
    assert.equal(Number(await value(db,`SELECT balance AS value FROM profiles WHERE id='${user}'`)),411);
    assert.equal(Number(await value(db,"SELECT count(*) AS value FROM wallet_transactions WHERE label LIKE 'Depósito aprobado%'")),1);
    assert.equal(Number(await value(db,'SELECT sum(bonus+bonus_locked) AS value FROM profiles')),0);
  });
});

test('only open bonus-funded tickets are voided and only 60 real stake is refunded', async () => {
  await run(async db => {
    assert.equal(await value(db,"SELECT status::text AS value FROM bets WHERE code='CASH'"),'abierta');
    assert.equal(Number(await value(db,"SELECT count(*) AS value FROM bets WHERE code IN ('PURE','MIXED') AND status='anulada'")),2);
    assert.equal(Number(await value(db,`SELECT balance AS value FROM profiles WHERE id='${user}'`)),311);
    assert.equal(Number(await value(db,"SELECT sum(cash_refunded) AS value FROM bonus_retirement_audit WHERE operation='open-bet-v1'")),60);
    assert.equal(Number(await value(db,'SELECT count(*) AS value FROM bets')),6);
    assert.equal(Number(await value(db,'SELECT count(*) AS value FROM bet_selections')),3);
  });
});

test('rerunning retirement cannot refund the same ticket twice', async () => {
  await run(async db => {
    await db.exec(retirement);
    assert.equal(Number(await value(db,`SELECT balance AS value FROM profiles WHERE id='${user}'`)),311);
    assert.equal(Number(await value(db,"SELECT count(*) AS value FROM wallet_transactions WHERE label LIKE 'Anulación de apuesta%'")),1);
  });
});

test('direct bonus ticket inserts fail without blocking cash tickets', async () => {
  await run(async db => {
    await assert.rejects(db.exec(`INSERT INTO bets(id,user_id,stake,bonus_used) VALUES('10000000-0000-0000-0000-000000000007','${user}',10,10);`),/desactivados/);
    await db.exec(`INSERT INTO bets(id,user_id,code,stake,bonus_used) VALUES('10000000-0000-0000-0000-000000000008','${user}','NEWCASH',10,0);`);
    assert.equal(Number(await value(db,"SELECT count(*) AS value FROM bets WHERE code='NEWCASH'")),1);
  });
});

test('uncredited pure bonus payouts are removed but cash pending payouts still release', async () => {
  await run(async db => {
    assert.equal(Number(await value(db,"SELECT pending_payout AS value FROM bets WHERE code='BONUSWIN'")),0);
    await db.exec(`SELECT release_pending_payouts('${user}');`);
    assert.equal(Number(await value(db,"SELECT pending_payout AS value FROM bets WHERE code='CASHWIN'")),0);
    assert.equal(Number(await value(db,"SELECT pending_payout AS value FROM bets WHERE code='MIXEDWIN'")),100);
    assert.equal(Number(await value(db,`SELECT balance AS value FROM profiles WHERE id='${user}'`)),411);
  });
});

test('unverified historic cash winnings and insurance are preserved for review', async () => {
  await run(async db => {
    assert.equal(await value(db,`SELECT insurance_status AS value FROM profiles WHERE id='${user}'`),'activa');
    assert.equal(Number(await value(db,"SELECT payout AS value FROM bets WHERE code='BONUSWIN'")),400);
    assert.equal(Number(await value(db,"SELECT count(*) AS value FROM wallet_transactions WHERE label='Apuesta ganada' AND amount=300")),1);
    const reports = await db.exec(review);
    const first = reports[0];
    assert.ok(first);
    const won = first.rows.find(row => row['code']==='BONUSWIN');
    assert.ok(won);
    assert.equal(Number(won['historical_cash_credit_before_retirement']),300);
  });
});

test('ordinary accounts cannot approve deposits or read retirement snapshots', async () => {
  await run(async db => {
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${user}',false);`);
    await assert.rejects(db.exec("SELECT admin_decide_deposit('20000000-0000-0000-0000-000000000001',true);"),/No autorizado/);
    await db.exec('SET ROLE authenticated;');
    assert.equal(Number(await value(db,'SELECT count(*) AS value FROM bonus_retirement_audit')),0);
    await db.exec('RESET ROLE;');
  });
});

test('single-result review includes full funding and insurance evidence without changing funds', async () => {
  await run(async db => {
    const before = Number(await value(db,`SELECT balance AS value FROM profiles WHERE id='${user}'`));
    const reports = await db.exec(combinedReview);
    assert.equal(reports.length,1);
    const first = reports[0];
    assert.ok(first);
    assert.equal(first.rows.length,1);
    const row = first.rows[0];
    assert.ok(row);
    assert.equal(row['insurance_status'],'activa');
    assert.equal(Number(row['balance']),311);
    assert.equal((row['complete_wallet_history'] as unknown[]).length,2);
    assert.equal((row['complete_deposit_history'] as unknown[]).length,1);
    assert.equal((row['complete_bet_history'] as unknown[]).length,6);
    assert.equal((row['complete_withdrawal_history'] as unknown[]).length,0);
    assert.equal((row['retirement_adjustments'] as unknown[]).length,4);
    assert.equal(Number(await value(db,`SELECT balance AS value FROM profiles WHERE id='${user}'`)),before);
    assert.equal(await value(db,`SELECT insurance_status AS value FROM profiles WHERE id='${user}'`),'activa');
  });
});

async function confirmedInsuranceFixture(db: PGlite, withPayment = true) {
  await db.exec(`
    INSERT INTO profiles(id,balance,insurance_status,insurance_activated_at,insurance_expires_at)
    VALUES('a2b9d77f-aa5a-4a5f-af54-b2ea5fb3028a',161.50,'activa','2026-11-20T20:07:00Z','2027-11-20T20:07:00Z');
    INSERT INTO bets(id,user_id,code,stake,bonus_used,status,payout,settled_at)
    VALUES('d5b1df9d-4621-4cbf-ba56-dfdb5b82d801','a2b9d77f-aa5a-4a5f-af54-b2ea5fb3028a','AV-7F32055F',100,100,'ganada',511.50,'2026-11-20T20:06:44.967029Z');
    ${withPayment ? "INSERT INTO wallet_transactions(user_id,label,amount,created_at) VALUES('a2b9d77f-aa5a-4a5f-af54-b2ea5fb3028a','Seguro de apuestas (1 año)',-250,'2026-11-20T20:07:00Z');" : ''}
  `);
}

test('operator-confirmed 511.50-funded insurance becomes inactive without taking or refunding cash', async () => {
  const db = await fixture();
  try {
    await confirmedInsuranceFixture(db);
    await db.exec(retirement);
    await db.exec(cancelInsurance);
    assert.equal(await value(db,"SELECT insurance_status AS value FROM profiles WHERE id='a2b9d77f-aa5a-4a5f-af54-b2ea5fb3028a'"),'inactiva');
    assert.equal(Number(await value(db,"SELECT balance AS value FROM profiles WHERE id='a2b9d77f-aa5a-4a5f-af54-b2ea5fb3028a'")),161.50);
    assert.equal(await value(db,`SELECT insurance_status AS value FROM profiles WHERE id='${user}'`),'activa');
    assert.equal(Number(await value(db,"SELECT count(*) AS value FROM wallet_transactions WHERE user_id='a2b9d77f-aa5a-4a5f-af54-b2ea5fb3028a'")),1);
    await db.exec(cancelInsurance);
    assert.equal(Number(await value(db,"SELECT count(*) AS value FROM bonus_retirement_audit WHERE operation='confirmed-insurance-51150-v1'")),1);
  } finally { await db.close(); }
});

test('511.50 insurance cancellation stops without a matching recorded payment', async () => {
  const db = await fixture();
  try {
    await confirmedInsuranceFixture(db,false);
    await db.exec(retirement);
    await assert.rejects(db.exec(cancelInsurance),/matching insurance payment was not found/);
    await db.exec('ROLLBACK;');
    assert.equal(await value(db,"SELECT insurance_status AS value FROM profiles WHERE id='a2b9d77f-aa5a-4a5f-af54-b2ea5fb3028a'"),'activa');
    assert.equal(Number(await value(db,"SELECT balance AS value FROM profiles WHERE id='a2b9d77f-aa5a-4a5f-af54-b2ea5fb3028a'")),161.50);
  } finally { await db.close(); }
});

const gerardo = 'a2b9d77f-aa5a-4a5f-af54-b2ea5fb3028a';
const nelson = '9e92faa7-220f-4f51-9855-de264304f2b7';

// Literal reported amounts are recreated in isolated PostgreSQL, never hosted accounts.
async function verifiedProceedsFixture(db: PGlite) {
  await db.exec(`
    ALTER TABLE profiles ADD COLUMN membership_status text DEFAULT 'activa';
    INSERT INTO profiles(id,balance,bonus_locked,insurance_status,insurance_activated_at,insurance_expires_at) VALUES
      ('${gerardo}',161.50,400,'activa','2026-11-20T20:08:02.322174Z','2027-11-20T20:08:02.322174Z'),
      ('${nelson}',83371.01,0,'activa','2026-10-22T01:34:48.486082Z','2027-10-22T01:34:48.486082Z'),
      ('119b14ac-fe5c-4baf-8005-093f2f55d989',80808.24,0,'activa','2026-09-01T22:20:39.574967Z','2027-09-01T22:20:39.574967Z');
    INSERT INTO deposit_requests(id,user_id,amount,status,decided_at) VALUES
      ('67671350-36c1-4886-a1a6-e6163dae62ab','${gerardo}',100,'aprobada','2026-11-20T15:05:23.894251Z'),
      ('982f74b3-2c8f-46de-9596-c16a440dffa1','${nelson}',100,'aprobada','2026-10-20T22:39:30.731163Z'),
      ('e3f42786-8b9a-4a56-869e-0df755ab558c','${nelson}',250,'aprobada','2026-10-22T01:34:00.653Z');
    INSERT INTO bets(id,user_id,code,stake,bonus_used,status,payout,created_at,settled_at) VALUES
      ('d5b1df9d-4621-4cbf-ba56-dfdb5b82d801','${gerardo}','AV-7F32055F',100,100,'ganada',511.50,'2026-11-20T15:49:33.844677Z','2026-11-20T20:06:44.967029Z'),
      ('34a250ef-e2c3-4929-aa42-20d19bfb9973','${gerardo}','AV-1D786062',100,0,'abierta',0,'2026-11-20T20:27:06.57004Z',NULL),
      ('52676367-c5c3-427b-8b92-ab1df24e6374','${nelson}','AV-1BE87ACF',100,100,'ganada',731.88,'2026-10-23T13:07:44.206313Z','2026-11-04T21:25:27.044406Z'),
      ('f4d52d3c-8fd3-41b9-8789-bc79c9544f44','${nelson}','AV-0ABF8CA8',150,0,'abierta',0,'2026-11-20T19:07:14.449116Z',NULL);
    INSERT INTO wallet_transactions(id,user_id,label,amount,created_at) VALUES
      (gen_random_uuid(),'${gerardo}','Bono de bienvenida',500,'2026-11-20T13:40:39.031617Z'),
      (gen_random_uuid(),'${gerardo}','Bono de bienvenida liberado',100,'2026-11-20T15:05:23.894251Z'),
      (gen_random_uuid(),'${gerardo}','Depósito aprobado (Chivo)',100,'2026-11-20T15:05:23.894251Z'),
      (gen_random_uuid(),'${gerardo}','Membresía VIP estandar (30 días)',-100,'2026-11-20T15:05:41.737853Z'),
      (gen_random_uuid(),'${gerardo}','Bono: apuesta 2 selección(es)',-100,'2026-11-20T15:49:33.844677Z'),
      ('dd56c0fb-c16f-40fb-949d-7397d3800982','${gerardo}','Apuesta ganada',511.50,'2026-11-20T20:06:44.967029Z'),
      ('5b201620-e5f6-4b24-ad91-9c825b006279','${gerardo}','Seguro de apuestas (1 año)',-250,'2026-11-20T20:08:02.322174Z'),
      (gen_random_uuid(),'${gerardo}','Apuesta 3 selección(es)',-100,'2026-11-20T20:27:06.57004Z'),
      (gen_random_uuid(),'${nelson}','Bono de bienvenida',500,'2026-10-20T21:50:58.929348Z'),
      (gen_random_uuid(),'${nelson}','Depósito aprobado (Transferencia)',100,'2026-10-20T22:39:30.731163Z'),
      (gen_random_uuid(),'${nelson}','Membresía VIP estandar (30 días)',-100,'2026-10-20T22:46:28.660799Z'),
      (gen_random_uuid(),'${nelson}','Depósito',250,'2026-10-22T01:34:00.587604Z'),
      (gen_random_uuid(),'${nelson}','Seguro de apuestas (1 año)',-250,'2026-10-22T01:34:48.486082Z'),
      ('d30446a9-4e02-48a3-9ea6-891c7e50b374','${nelson}','Apuesta ganada',731.88,'2026-11-04T21:25:27.044406Z'),
      (gen_random_uuid(),'${nelson}','Membresía VIP estandar (30 días)',-100,'2026-11-20T12:58:43.197718Z'),
      (gen_random_uuid(),'${nelson}','Apuesta 3 selección(es)',-150,'2026-11-20T19:07:14.449116Z');
  `);
  // Four lost bonus tickets plus the root bonus win each have one promotional debit.
  for (let i = 0; i < 5; i++) {
    const day = 22 + i;
    await db.exec(`INSERT INTO wallet_transactions(user_id,label,amount,created_at)
      VALUES('${nelson}','Bono: apuesta 4 selección(es)',-100,'2026-10-${day}T12:00:00Z');`);
    if (i < 4) await db.exec(`INSERT INTO bets(id,user_id,code,stake,bonus_used,status,payout,created_at,settled_at)
      VALUES(gen_random_uuid(),'${nelson}','LOST-${i}',100,100,'perdida',0,'2026-10-${day}T12:00:00Z','2026-10-${day}T15:00:00Z');`);
  }
  const descendantWins = [
    [150,1941.25,5], [150,2205.63,7], [150,1575,8], [150,5060.22,9],
    [150,1497,10], [150,4538.40,11], [500,38300.85,12], [150,2698.41,13],
    [150,24290.28,14], [150,1359.95,16], [100,727.14,17], [150,795,18],
  ] as const;
  for (const [stake,payout,day] of descendantWins) {
    await db.exec(`INSERT INTO bets(id,user_id,code,stake,bonus_used,status,payout,created_at,settled_at)
      VALUES(gen_random_uuid(),'${nelson}','DERIVED-${day}',${stake},0,'ganada',${payout},'2026-11-${day.toString().padStart(2,'0')}T19:00:00Z','2026-11-${day.toString().padStart(2,'0')}T23:00:00Z');
      INSERT INTO wallet_transactions(user_id,label,amount,created_at) VALUES
      ('${nelson}','Apuesta 3 selección(es)',-${stake},'2026-11-${day.toString().padStart(2,'0')}T19:00:00Z'),
      ('${nelson}','Apuesta ganada',${payout},'2026-11-${day.toString().padStart(2,'0')}T23:00:00Z');`);
  }
  await db.exec(`INSERT INTO bet_selections SELECT id,status FROM bets WHERE user_id IN ('${gerardo}','${nelson}');`);
  await db.exec(retirement);
}

async function verifiedRun(check: (db: PGlite) => Promise<void>) {
  const db = await fixture();
  try { await verifiedProceedsFixture(db); await check(db); } finally { await db.close(); }
}

test('verified 511.50 proceeds remove exactly 161.50, void the derived 100 bet and cancel only bonus-paid insurance', async () => {
  await verifiedRun(async db => {
    await db.exec(verifiedProceeds);
    assert.equal(Number(await value(db,`SELECT balance AS value FROM profiles WHERE id='${gerardo}'`)),0);
    assert.equal(await value(db,`SELECT insurance_status AS value FROM profiles WHERE id='${gerardo}'`),'inactiva');
    assert.equal(await value(db,"SELECT status::text AS value FROM bets WHERE code='AV-1D786062'"),'anulada');
    assert.equal(Number(await value(db,"SELECT payout AS value FROM bets WHERE code='AV-1D786062'")),0);
    assert.equal(Number(await value(db,`SELECT amount AS value FROM wallet_transactions WHERE user_id='${gerardo}' AND label='Reversión de saldo derivado de bonos (revisión)'`)),-161.50);
    assert.equal(await value(db,`SELECT membership_status AS value FROM profiles WHERE id='${gerardo}'`),'activa');
  });
});

test('verified 731.88-derived chain removes 83371.01, voids the 150 open stake and preserves earlier insurance', async () => {
  await verifiedRun(async db => {
    await db.exec(verifiedProceeds);
    assert.equal(Number(await value(db,`SELECT balance AS value FROM profiles WHERE id='${nelson}'`)),0);
    assert.equal(await value(db,`SELECT insurance_status AS value FROM profiles WHERE id='${nelson}'`),'activa');
    assert.equal(await value(db,"SELECT status::text AS value FROM bets WHERE code='AV-0ABF8CA8'"),'anulada');
    assert.equal(Number(await value(db,`SELECT count(*) AS value FROM bets WHERE user_id='${nelson}'`)),18);
    assert.equal(Number(await value(db,"SELECT balance AS value FROM profiles WHERE id='119b14ac-fe5c-4baf-8005-093f2f55d989'")),80808.24);
    assert.equal(await value(db,"SELECT insurance_status AS value FROM profiles WHERE id='119b14ac-fe5c-4baf-8005-093f2f55d989'"),'activa');
  });
});

test('a changed account rolls back the entire cleanup including the first account', async () => {
  await verifiedRun(async db => {
    await db.exec(`UPDATE profiles SET balance=balance+1 WHERE id='${nelson}';`);
    await assert.rejects(db.exec(verifiedProceeds),/changed or does not match/);
    await db.exec('ROLLBACK;');
    assert.equal(Number(await value(db,`SELECT balance AS value FROM profiles WHERE id='${gerardo}'`)),161.50);
    assert.equal(await value(db,"SELECT status::text AS value FROM bets WHERE code='AV-1D786062'"),'abierta');
    assert.equal(Number(await value(db,"SELECT count(*) AS value FROM bonus_retirement_audit WHERE operation='verified-derived-account-v1'")),0);
  });
});

test('retired tickets cannot be recredited, reopened or given another pending payout', async () => {
  await verifiedRun(async db => {
    await db.exec(verifiedProceeds);
    await assert.rejects(db.exec("UPDATE bets SET status='ganada',payout=1000 WHERE code='AV-1D786062';"),/financially retired/);
    await assert.rejects(db.exec("UPDATE bets SET pending_payout=100 WHERE code='AV-7F32055F';"),/financially retired/);
    assert.equal(Number(await value(db,`SELECT balance AS value FROM profiles WHERE id='${gerardo}'`)),0);
  });
});

test('repeating verified cleanup never removes a subsequently approved real deposit', async () => {
  await verifiedRun(async db => {
    await db.exec(verifiedProceeds);
    await db.exec(`INSERT INTO deposit_requests(id,user_id,amount) VALUES('20000000-0000-0000-0000-000000000009','${gerardo}',100);
      SELECT set_config('request.jwt.claim.sub','${admin}',false);
      SELECT admin_decide_deposit('20000000-0000-0000-0000-000000000009',true);`);
    await db.exec(verifiedProceeds);
    assert.equal(Number(await value(db,`SELECT balance AS value FROM profiles WHERE id='${gerardo}'`)),100);
    assert.equal(Number(await value(db,"SELECT count(*) AS value FROM bonus_retirement_audit WHERE operation='verified-derived-account-v1'")),2);
  });
});

test('verified proceeds cleanup also supports the already-audited insurance-only cancellation', async () => {
  await verifiedRun(async db => {
    await db.exec(cancelInsurance);
    await db.exec(verifiedProceeds);
    assert.equal(Number(await value(db,`SELECT balance AS value FROM profiles WHERE id='${gerardo}'`)),0);
    assert.equal(await value(db,`SELECT insurance_status AS value FROM profiles WHERE id='${gerardo}'`),'inactiva');
  });
});
