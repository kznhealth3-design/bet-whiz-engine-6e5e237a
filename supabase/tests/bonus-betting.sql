INSERT INTO profiles(id,balance,bonus,membership_status) VALUES(auth.uid(),100,500,'pendiente');
INSERT INTO bonus_event_states(event_id,commence_time,live,completed) VALUES('future','2099-01-01',false,false);
SELECT place_bet(50,'[{"eventId":"future","match":"Future match","odds":2,"commenceTime":"2099-01-01T00:00:00Z","market":"1X2","useBonus":true}]');
DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM profiles WHERE balance=100 AND bonus=450) THEN RAISE EXCEPTION 'Bonus ON must debit only bonus'; END IF; END $$;
SELECT place_bet(25,'[{"eventId":"future","match":"Future match","odds":2,"commenceTime":"2099-01-01T00:00:00Z","market":"1X2","useBonus":false}]');
DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM profiles WHERE balance=75 AND bonus=450) THEN RAISE EXCEPTION 'Bonus OFF must debit only cash'; END IF; END $$;
DO $$ BEGIN
 BEGIN PERFORM place_bet(25,'[{"odds":2,"commenceTime":"2020-01-01T00:00:00Z","useBonus":true}]'); RAISE EXCEPTION 'Live bonus was accepted';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'El bono solo%' THEN RAISE; END IF; END;
END $$;
DO $$ BEGIN
 BEGIN PERFORM place_bet(100,'[{"odds":2,"commenceTime":"2099-01-01T00:00:00Z"}]'); RAISE EXCEPTION 'Cash wager silently used bonus';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM <> 'Saldo disponible insuficiente' THEN RAISE; END IF; END;
END $$;

DO $$ BEGIN
 BEGIN PERFORM place_bet(10,'[{"eventId":"unverified","odds":2,"commenceTime":"2099-01-01T00:00:00Z","useBonus":true}]'); RAISE EXCEPTION 'Unverified event accepted';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'El bono solo%' THEN RAISE; END IF; END;
END $$;
UPDATE bonus_event_states SET live=true WHERE event_id='future';
DO $$ BEGIN
 BEGIN PERFORM place_bet(10,'[{"eventId":"future","odds":2,"commenceTime":"2099-01-01T00:00:00Z","useBonus":true}]'); RAISE EXCEPTION 'Spoofed live event accepted';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'El bono solo%' THEN RAISE; END IF; END;
END $$;
