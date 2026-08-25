REVOKE EXECUTE ON FUNCTION public.trigger_live_pulse() FROM public, authenticated, anon;
GRANT EXECUTE ON FUNCTION public.trigger_live_pulse() TO service_role;
