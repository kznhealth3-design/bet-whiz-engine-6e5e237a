CREATE TABLE IF NOT EXISTS public.app_config (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.app_config TO service_role;
GRANT SELECT ON public.app_config TO authenticated;
ALTER TABLE public.app_config ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "service_role manages app_config" ON public.app_config;
CREATE POLICY "service_role manages app_config" ON public.app_config FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "authenticated read app_config" ON public.app_config;
CREATE POLICY "authenticated read app_config" ON public.app_config FOR SELECT TO authenticated USING (true);

INSERT INTO public.app_config (key, value) VALUES ('live_pulse_url', 'https://id-preview--50fde9a4-f33e-4555-ad89-48d3bbfce731.lovable.app/api/public/live-pulse')
ON CONFLICT (key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.trigger_live_pulse()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _url text;
  _secret text;
BEGIN
  SELECT value INTO _url FROM public.app_config WHERE key = 'live_pulse_url' LIMIT 1;
  IF _url IS NULL OR trim(_url) = '' THEN
    RAISE NOTICE 'live_pulse_url no configurada';
    RETURN;
  END IF;

  _secret := COALESCE(current_setting('app.settings.cron_secret', true), current_setting('app.settings.lovable_cron_secret', true), '');

  PERFORM net.http_post(
    url := _url,
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || _secret,
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.trigger_live_pulse() TO service_role;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule('apuestavip-live-pulse');
    PERFORM cron.schedule(
      'apuestavip-live-pulse',
      '*/30 * * * *',
      'SELECT public.trigger_live_pulse()'
    );
  END IF;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'pg_cron no disponible: %', SQLERRM;
END;
$$;
