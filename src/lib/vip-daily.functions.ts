import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getDailyVipPreviews = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { loadDailyVipPreviews } = await import("./vip-daily.server");
    return loadDailyVipPreviews();
  });
