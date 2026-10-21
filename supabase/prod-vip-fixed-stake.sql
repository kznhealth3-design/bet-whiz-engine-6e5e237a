-- APUESTAVIP: monto fijo en pronósticos VIP.
-- El monto que fija el equipo VIP es el único que el usuario puede apostar:
-- no se acepta ni más ni menos. Se aplica a simples y a combinadas con un
-- pronóstico VIP (el monto de la combinada debe ser exactamente el del
-- pronóstico VIP). Ejecutar una sola vez; es idempotente.
DO $patch$
DECLARE definition text;
BEGIN
  SELECT pg_get_functiondef('public.place_bet(numeric,jsonb)'::regprocedure) INTO definition;
  IF position('monto de los pronósticos VIP es fijo' in definition) > 0 THEN RETURN; END IF;
  definition := replace(definition,
    'SELECT string_agg(DISTINCT s->>''match'', '', '') INTO _started FROM',
    'IF EXISTS(SELECT 1 FROM jsonb_array_elements(_selections) s JOIN public.vip_picks v ON v.match_name=s->>''match'' AND v.active WHERE s->>''market'' LIKE ''VIP %'' AND COALESCE(v.min_stake_usd,0)>0 AND round(public.usd_to_local(v.min_stake_usd,_p.currency),2)<>round(_stake,2)) THEN RAISE EXCEPTION ''El monto de los pronósticos VIP es fijo: debes apostar exactamente el monto publicado para cada pronóstico.''; END IF;
SELECT string_agg(DISTINCT s->>''match'', '', '') INTO _started FROM');
  IF position('monto de los pronósticos VIP es fijo' in definition) = 0 THEN RAISE EXCEPTION 'No se pudo actualizar place_bet: ancla no encontrada'; END IF;
  EXECUTE definition;
END $patch$;
