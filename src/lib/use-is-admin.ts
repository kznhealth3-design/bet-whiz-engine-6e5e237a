import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useIsAdmin(userId?: string) {
  return useQuery({
    queryKey: ["admin-role", userId],
    enabled: Boolean(userId),
    retry: 1,
    queryFn: async () => {
      if (!userId) return false;

      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId)
        .eq("role", "admin")
        .maybeSingle();

      if (error) throw new Error(error.message);
      return data?.role === "admin";
    },
  });
}