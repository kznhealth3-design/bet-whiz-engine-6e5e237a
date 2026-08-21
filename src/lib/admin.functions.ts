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

export const adminDeleteUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userId: string }) => d)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    if (data.userId === context.userId) throw new Error("No puedes eliminar tu propia cuenta");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminActivateMembership = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userId: string; plan?: string }) => d)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("admin_activate_membership", {
      _user_id: data.userId,
      ...(data.plan ? { _plan: data.plan } : {}),
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminSetVat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userId: string; code: string }) => {
    if (!d.code?.trim()) throw new Error("Código VAT inválido");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("admin_set_vat", {
      _user_id: data.userId,
      _code: data.code.trim().toUpperCase(),
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminListWithdrawals = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { data, error } = await context.supabase
      .from("withdrawal_requests")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const adminDecideWithdrawal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string; approve: boolean }) => d)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("admin_decide_withdrawal", {
      _id: data.id,
      _approve: data.approve,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });


export type PickLegInput = {
  eventId: string;
  sportKey: string;
  league: string;
  match: string;
  market: string;
  marketKey: string;
  pick: string;
  point?: number | null;
  odds: number;
  commenceTime?: string | null;
};

export type PickGroupInput = {
  legs: PickLegInput[];
  minStakeUsd: number;
  note?: string;
};

export const adminListPicks = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    // Los pronósticos ya jugados (partido terminado hace más de 4 h) se borran
    // solos para que el panel solo muestre lo vigente.
    const cutoff = new Date(Date.now() - 4 * 3600_000).toISOString();
    await context.supabase.from("vip_picks").delete().lt("commence_time", cutoff);
    const { data, error } = await context.supabase
      .from("vip_picks")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(120);
    if (error) throw new Error(error.message);
    return data ?? [];
  });


/** Publica un pronóstico VIP (simple o combinado) tomado de los partidos reales de la app. */
export const adminCreatePick = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: PickGroupInput) => {
    if (!Array.isArray(d.legs) || d.legs.length === 0) throw new Error("Selecciona al menos un partido");
    if (!(d.minStakeUsd > 0)) throw new Error("Monto mínimo inválido");
    for (const l of d.legs) {
      if (!l.match?.trim()) throw new Error("Partido inválido");
      if (!l.pick?.trim()) throw new Error("Pronóstico inválido");
      if (!(l.odds > 1)) throw new Error("Cuota inválida");
    }
    return d;
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const groupId = crypto.randomUUID();
    const rows = data.legs.map((l) => ({
      group_id: groupId,
      event_id: l.eventId,
      sport_key: l.sportKey,
      league: l.league || "",
      match_name: l.match,
      market: l.market,
      market_key: l.marketKey,
      pick: l.pick,
      point: l.point ?? null,
      odds: l.odds,
      min_stake_usd: data.minStakeUsd,
      note: data.note ?? null,
      commence_time: l.commenceTime || null,
      created_by: context.userId,
    }));
    const { error } = await context.supabase.from("vip_picks").insert(rows);
    if (error) throw new Error(error.message);
    return { ok: true, groupId };
  });


export const adminSetPickActive = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { groupId: string; active: boolean }) => d)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { error } = await context.supabase
      .from("vip_picks")
      .update({ active: data.active })
      .eq("group_id", data.groupId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminDeletePick = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { groupId: string }) => d)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { error } = await context.supabase.from("vip_picks").delete().eq("group_id", data.groupId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
