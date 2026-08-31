CREATE OR REPLACE FUNCTION public.trigger_live_pulse()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _url text;
BEGIN
  SELECT value INTO _url
  FROM public.app_config
  WHERE key = 'live_pulse_url'
  LIMIT 1;

  IF _url IS NULL OR trim(_url) = '' THEN
    RAISE WARNING 'live_pulse_url is not configured';
    RETURN;
  END IF;

  PERFORM net.http_post(
    url := _url,
    headers := jsonb_build_object(
      'apikey', 'sb_publishable_p4HRaVtK39mu3j4yYSw7LQ_Z4U0ixwz',
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  );
END;
$$;

REVOKE ALL ON FUNCTION public.trigger_live_pulse() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.trigger_live_pulse() TO service_role;

DO $$
DECLARE
  _job record;
BEGIN
  FOR _job IN
    SELECT jobid FROM cron.job WHERE jobname = 'apuestavip-live-pulse'
  LOOP
    PERFORM cron.unschedule(_job.jobid);
  END LOOP;

  PERFORM cron.schedule(
    'apuestavip-live-pulse',
    '*/10 * * * *',
    'SELECT public.trigger_live_pulse()'
  );
END;
$$;