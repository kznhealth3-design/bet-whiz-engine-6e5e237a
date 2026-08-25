CREATE OR REPLACE FUNCTION public.trigger_live_pulse()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _url text;
  _secret text;
  _apikey text;
BEGIN
  SELECT value INTO _url FROM public.app_config WHERE key = 'live_pulse_url' LIMIT 1;
  IF _url IS NULL OR trim(_url) = '' THEN
    RAISE NOTICE 'live_pulse_url no configurada';
    RETURN;
  END IF;

  _secret := COALESCE(current_setting('app.settings.cron_secret', true), current_setting('app.settings.lovable_cron_secret', true), '');
  _apikey := COALESCE(current_setting('app.settings.supabase_publishable_key', true), current_setting('app.settings.supabase_anon_key', true), '');

  PERFORM net.http_post(
    url := _url,
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || _secret,
      'apikey', _apikey,
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.trigger_live_pulse() TO service_role;
