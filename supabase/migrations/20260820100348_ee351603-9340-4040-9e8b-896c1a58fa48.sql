
REVOKE ALL ON FUNCTION public.place_bet(numeric, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.wallet_move(numeric, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.settle_bet(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.place_bet(numeric, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.wallet_move(numeric, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.settle_bet(uuid) TO service_role;
