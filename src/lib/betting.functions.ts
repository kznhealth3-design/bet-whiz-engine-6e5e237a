import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type SelectionInput = {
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

export const getProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const profileColumns =
      "id, email, display_name, balance, bonus, first_name, middle_name, last_name, phone, date_of_birth, country, currency, membership_plan, membership_status, membership_activated_at, membership_expires_at, insurance_status, insurance_activated_at, insurance_expires_at, vip_maintenance, email_verified, terms_accepted_at";
    const { data, error } = await context.supabase
      .from("profiles")
      .select(profileColumns)
      .eq("id", context.userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (data) return data;

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const metadata = (context.claims?.user_metadata ?? {}) as Record<string, unknown>;
    const email = typeof context.claims?.email === "string" ? context.claims.email : null;
    const firstName = typeof metadata["first_name"] === "string" ? metadata["first_name"] : null;
    const lastName = typeof metadata["last_name"] === "string" ? metadata["last_name"] : null;
    const { data: created, error: createError } = await supabaseAdmin
      .from("profiles")
      .upsert({
        id: context.userId,
        email,
        display_name:
          [firstName, lastName].filter(Boolean).join(" ") ||
          (typeof metadata["display_name"] === "string" ? metadata["display_name"] : null) ||
          email?.split("@")[0] ||
          "Usuario",
        first_name: firstName,
        middle_name: typeof metadata["middle_name"] === "string" ? metadata["middle_name"] : null,
        last_name: lastName,
        phone: typeof metadata["phone"] === "string" ? metadata["phone"] : null,
        date_of_birth:
          typeof metadata["date_of_birth"] === "string" ? metadata["date_of_birth"] : null,
        country: typeof metadata["country"] === "string" ? metadata["country"] : null,
        currency: typeof metadata["currency"] === "string" ? metadata["currency"] : "USD",
        membership_plan:
          typeof metadata["membership_plan"] === "string"
            ? metadata["membership_plan"]
            : "estandar",
      })
      .select(profileColumns)
      .single();
    if (createError) throw new Error(createError.message);
    return created;
  });

export const activateMembership = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { plan?: string } | undefined) => d ?? {})
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("activate_membership", {
      ...(data.plan ? { _plan: data.plan } : {}),
    });
    if (error) throw new Error(error.message);
    const { notifyUser } = await import("./email.server");
    await notifyUser(context.userId, {
      title: "Membresía VIP activada",
      body: "Tu membresía está activa. Ya tienes acceso a los pronósticos VIP.",
      kind: "membresia",
      html: `<p>¡Listo! Tu <b>membresía VIP</b> quedó activada.</p><p>Ya puedes recibir los pronósticos del equipo VIP y entrar al grupo privado de Telegram.</p>`,
    });
    return { ok: true };
  });

export const activateInsurance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { error } = await context.supabase.rpc("activate_insurance");
    if (error) throw new Error(error.message);
    const { notifyUser } = await import("./email.server");
    await notifyUser(context.userId, {
      title: "Seguro de apuestas activado",
      body: "Tu seguro está activo por 1 año con reembolso de hasta 5.000 USD.",
      kind: "seguro",
      html: `<p>Tu <b>seguro de apuestas</b> quedó activado por 12 meses.</p><p>Reembolsamos tus apuestas perdidas hasta un total de <b>5.000 USD</b>.</p>`,
    });
    return { ok: true };
  });

export const getMyBets = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("bets")
      .select("*, bet_selections(*)")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const getBet = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ data, context }) => {
    const { data: bet } = await context.supabase
      .from("bets")
      .select("*, bet_selections(*)")
      .eq("id", data.id)
      .maybeSingle();
    return bet;
  });

export const placeBet = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { stake: number; selections: SelectionInput[] }) => {
    if (!Array.isArray(d.selections) || d.selections.length === 0)
      throw new Error("El boleto está vacío");
    if (!(d.stake > 0)) throw new Error("Monto inválido");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { data: betId, error } = await context.supabase.rpc("place_bet", {
      _stake: data.stake,
      _selections: data.selections as unknown as never,
    });
    if (error) throw new Error(error.message);
    return { betId: betId as unknown as string };
  });

export const walletMove = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { amount: number; kind: "deposito" | "retiro" }) => d)
  .handler(async ({ data, context }) => {
    const { data: balance, error } = await context.supabase.rpc("wallet_move", {
      _amount: data.amount,
      _kind: data.kind,
    });
    if (error) throw new Error(error.message);
    return { balance: Number(balance) };
  });

export const getTransactions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("wallet_transactions")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);
    return data ?? [];
  });

export const settleMyBets = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { settleOpenBets } = await import("./settle.server");
    return settleOpenBets(context.userId);
  });

export const requestDeposit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { amount: number; method: string }) => {
    if (!(d.amount > 0)) throw new Error("Monto inválido");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase.rpc("request_deposit", {
      _amount: data.amount,
      _method: data.method,
    });
    if (error) throw new Error(error.message);
    const r = row as { id?: string } | null;
    const ref = `DP-${String(r?.id ?? "").slice(0, 8).toUpperCase()}`;
    const { notifyUser } = await import("./email.server");
    await notifyUser(context.userId, {
      title: "Comprobante de solicitud de depósito",
      body: `Registramos tu depósito ${ref} por ${data.amount} (${data.method}).`,
      kind: "deposito",
      html: `<p>Registramos tu <b>solicitud de depósito</b>.</p>
      <p>Referencia: <b>${ref}</b><br/>Monto: <b>${data.amount}</b><br/>Método: <b>${data.method}</b><br/>Estado: <b>Pendiente</b></p>
      <p>Contacta con soporte para recibir los datos de pago. Si no se aprueba en 3 horas, la solicitud se cancela automáticamente.</p>`,
    });
    return row;
  });

export const getMyDeposits = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("deposit_requests")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(20);
    return data ?? [];
  });

export const requestWithdrawal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (d: {
      amount: number;
      amountUsd: number;
      bank: string;
      accountNumber: string;
      accountHolder: string;
      docId?: string;
      vat: string;
    }) => {
      if (!(d.amount > 0)) throw new Error("Monto inválido");
      if (!(d.amountUsd >= 3000)) throw new Error("El retiro mínimo es 3000 USD");
      if (!d.bank?.trim()) throw new Error("Selecciona un banco");
      if (!d.accountNumber?.trim()) throw new Error("Número de cuenta requerido");
      if (!d.vat?.trim()) throw new Error("Código VAT requerido");
      return d;
    },
  )
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase.rpc("request_withdrawal", {
      _amount: data.amount,
      _amount_usd: data.amountUsd,
      _bank: data.bank,
      _account: data.accountNumber,
      _holder: data.accountHolder ?? "",
      _doc: data.docId ?? "",
      _vat: data.vat,
    });
    if (error) throw new Error(error.message);
    const r = row as { id?: string } | null;
    const ref = `RT-${String(r?.id ?? "").slice(0, 8).toUpperCase()}`;
    const { notifyUser } = await import("./email.server");
    await notifyUser(context.userId, {
      title: "Comprobante de solicitud de retiro",
      body: `Registramos tu retiro ${ref} por ${data.amount} hacia ${data.bank}.`,
      kind: "retiro",
      html: `<p>Registramos tu <b>solicitud de retiro</b>.</p>
      <p>Referencia: <b>${ref}</b><br/>Monto: <b>${data.amount}</b><br/>Banco: <b>${data.bank}</b><br/>Cuenta: <b>****${String(data.accountNumber).slice(-4)}</b><br/>Estado: <b>En proceso</b></p>
      <p>El equipo revisará la operación y te avisaremos cuando el pago sea enviado.</p>`,
    });
    return row;
  });

export const getMyWithdrawals = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("withdrawal_requests")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(20);
    return data ?? [];
  });

/** Pronósticos VIP publicados por el equipo; solo visibles para cuentas en mantenimiento. */
export const getVipPicks = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("vip_picks")
      .select("*")
      .eq("active", true)
      .order("created_at", { ascending: false })
      .limit(30);
    const picks = data ?? [];
    if (picks.length === 0) return [];

    // Cada pronóstico VIP se puede apostar una sola vez: si el usuario ya lo
    // jugó, el grupo completo desaparece de su panel.
    const { data: bets } = await context.supabase.from("bets").select("id");
    const betIds = (bets ?? []).map((b) => b.id);
    const used = new Set<string>();
    if (betIds.length > 0) {
      const { data: sels } = await context.supabase
        .from("bet_selections")
        .select("event_id, market_key")
        .in("bet_id", betIds);
      for (const s of sels ?? []) used.add(`${s.event_id}|${s.market_key}`);
    }
    const playedGroups = new Set(
      picks
        .filter((p) => used.has(`${p.event_id ?? p.id}|${p.market_key}`))
        .map((p) => p.group_id ?? p.id),
    );
    return picks.filter((p) => !playedGroups.has(p.group_id ?? p.id));
  });
