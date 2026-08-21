-- Fix missing grants for admin and user RPC functions
GRANT EXECUTE ON FUNCTION public.admin_activate_membership(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_vat(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_decide_withdrawal(uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.request_withdrawal(numeric, numeric, text, text, text, text, text) TO authenticated;

-- Ensure has_role is available to authenticated users (already exists but for safety)
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

-- Ensure other admin functions have proper grants
GRANT EXECUTE ON FUNCTION public.admin_decide_deposit(uuid, boolean, numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_vip_maintenance(uuid, boolean) TO authenticated;
