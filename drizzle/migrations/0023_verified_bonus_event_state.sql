CREATE TABLE public.bonus_event_states (event_id text PRIMARY KEY, commence_time timestamptz NOT NULL, live boolean NOT NULL, completed boolean NOT NULL, checked_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.bonus_event_states TO service_role;
ALTER TABLE public.bonus_event_states ENABLE ROW LEVEL SECURITY;
DO $patch$
DECLARE definition text;
BEGIN
 SELECT pg_get_functiondef('public.place_bet(numeric,jsonb)'::regprocedure) INTO definition;
 definition := replace(definition, 'IF _use_bonus THEN', 'IF _use_bonus THEN
   IF EXISTS(SELECT 1 FROM jsonb_array_elements(_selections) s WHERE NOT EXISTS(SELECT 1 FROM public.bonus_event_states e WHERE e.event_id=s->>''eventId'' AND NOT e.live AND NOT e.completed AND e.commence_time>now() AND e.checked_at>now()-interval ''30 seconds'')) THEN
     RAISE EXCEPTION ''El bono solo se puede usar en partidos próximos con horario confirmado.'';
   END IF;');
 EXECUTE definition;
END $patch$;