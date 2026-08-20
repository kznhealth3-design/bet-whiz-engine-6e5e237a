import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const amIAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    return { isAdmin: data === true };
  });

async function assertAdmin(context: { supabase: any; userId: string }) {
  const { data } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (data !== true) throw new Error("No autorizado");
}

async function expirePending() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.rpc("expire_deposits");
}

export const adminListUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    await expirePending();
    const { data, error } = await context.supabase
      .from("profiles")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const adminGetUser = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userId: string }) => d)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { data: profile } = await context.supabase
      .from("profiles")
      .select("*")
      .eq("id", data.userId)
      .maybeSingle();
    const { data: deposits } = await context.supabase
      .from("deposit_requests")
      .select("*")
      .eq("user_id", data.userId)
      .order("created_at", { ascending: false })
      .limit(30);
    const { data: bets } = await context.supabase
      .from("bets")
      .select("id, code, stake, status, payout, created_at")
      .eq("user_id", data.userId)
      .order("created_at", { ascending: false })
      .limit(15);
    return { profile, deposits: deposits ?? [], bets: bets ?? [] };
  });

export const adminListDeposits = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    await expirePending();
    const { data, error } = await context.supabase
      .from("deposit_requests")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const adminDecideDeposit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string; approve: boolean; amount?: number }) => d)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("admin_decide_deposit", {
      _id: data.id,
      _approve: data.approve,
      ...(typeof data.amount === "number" ? { _amount: data.amount } : {}),
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminSetVipMaintenance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userId: string; on: boolean }) => d)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("admin_set_vip_maintenance", {
      _user_id: data.userId,
      _on: data.on,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
