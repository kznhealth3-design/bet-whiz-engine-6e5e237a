import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";

type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];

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
  marketOutcomes?: Array<{ name: string; price: number; point?: number | null }> | undefined;
  commenceTime?: string | null;
};

export const getProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const baseColumns =
      "id, email, display_name, balance, bonus, first_name, middle_name, last_name, phone, date_of_birth, country, currency, membership_plan, membership_status, membership_activated_at, membership_expires_at, insurance_status, insurance_activated_at, insurance_expires_at, vip_maintenance, email_verified, terms_accepted_at, vat_code";
    const profileColumns = `${baseColumns}, cot_code, bonus_locked, email_notifications`;
    // Nunca dejamos que una columna faltante en producción vacíe la cuenta:
    // probamos de la selección completa a la mínima.
    let data: Record<string, unknown> | null = null;
    let lastError: string | null = null;
    for (const columns of [profileColumns, `${baseColumns}, bonus_locked`, baseColumns, "*"]) {
      const res = await context.supabase
        .from("profiles")
        .select(columns)
        .eq("id", context.userId)
        .maybeSingle();
      if (!res.error) {
        data = (res.data ?? null) as Record<string, unknown> | null;
        lastError = null;
        break;
      }
      lastError = res.error.message;
    }
    if (lastError) throw new Error(lastError);
    if (data && data["bonus_locked"] === undefined) data["bonus_locked"] = 0;

    if (data) {
      // Legacy repair: accounts created before the FX fix received the welcome
      // bonus as a raw 500 in their local currency. Convert it once.
      const row = data as Record<string, unknown>;
      const currency = String(row["currency"] ?? "USD").toUpperCase();
      const bonus = Number(row["bonus"] ?? 0);
      const locked = Number(row["bonus_locked"] ?? 0);
      if (currency !== "USD" && (bonus === 500 || locked === 500)) {
        const { data: local } = await context.supabase.rpc("usd_to_local", {
          _usd: 500,
          _currency: currency,
        });
        const converted = Number(local ?? 0);
        if (converted > 500) {
          const patch: { bonus?: number; bonus_locked?: number } = {};
          if (bonus === 500) patch.bonus = converted;
          if (locked === 500) patch.bonus_locked = converted;
          const { error: fixError } = await context.supabase
            .from("profiles")
            .update(patch)
            .eq("id", context.userId);
          if (!fixError) Object.assign(row, patch);
        }
      }
      return data as unknown as ProfileRow;
    }



    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const metadata = (context.claims?.user_metadata ?? {}) as Record<string, unknown>;
    const email = typeof context.claims?.email === "string" ? context.claims.email : null;
    const firstName = typeof metadata["first_name"] === "string" ? metadata["first_name"] : null;
    const lastName = typeof metadata["last_name"] === "string" ? metadata["last_name"] : null;
    const currency =
      typeof metadata["currency"] === "string" ? metadata["currency"].toUpperCase() : "USD";
    const { data: localizedWelcomeBonus, error: conversionError } = await context.supabase.rpc(
      "usd_to_local",
      { _usd: 500, _currency: currency },
    );
    if (conversionError) throw new Error(conversionError.message);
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
        currency,
        bonus: 0,
        bonus_locked: Number(localizedWelcomeBonus),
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
    const { moneyFor } = await import("./money.server");
    const { INSURANCE_MAX_REFUND } = await import("./vip");
    const fx = await moneyFor(context.userId);
    const cap = fx.fmt(INSURANCE_MAX_REFUND);
    await notifyUser(context.userId, {
      title: "Seguro de apuestas activado",
      body: `Tu seguro está activo por 1 año con reembolso de hasta ${cap}.`,
      kind: "seguro",
      html: `<p>Tu <b>seguro de apuestas</b> quedó activado por 12 meses.</p><p>Reembolsamos tus apuestas perdidas hasta un total de <b>${cap}</b>.</p>`,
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
  .inputValidator((d: { stake: number; selections: SelectionInput[]; useBonus?: boolean }) => {
    if (!Array.isArray(d.selections) || d.selections.length === 0)
      throw new Error("El boleto está vacío");
    if (!(d.stake > 0)) throw new Error("Monto inválido");
    return { ...d, useBonus: d.useBonus === true };
  })
  .handler(async ({ data, context }) => {
    let selections = data.selections;
    if (data.useBonus) {
      const { fetchEventStates } = await import("./odds.server");
      const states = await fetchEventStates(selections.map(s => s.eventId));
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      selections = selections.map(s => {
        const state = states.find(event => event.id === s.eventId);
        const start = state ? Date.parse(state.commenceTime) : NaN;
        if (!state || state.live || state.completed || !Number.isFinite(start) || start <= Date.now()) {
          throw new Error("El bono solo se puede usar en partidos próximos con horario confirmado.");
        }
        return { ...s, commenceTime: state.commenceTime };
      });
      const { error: verificationError } = await supabaseAdmin.from("bonus_event_states").upsert(
        states.map(state => ({ event_id: state.id, commence_time: state.commenceTime, live: state.live, completed: state.completed, checked_at: new Date().toISOString() })),
      );
      if (verificationError) throw new Error("No se pudo verificar el partido. Inténtalo de nuevo.");
    }
    const { data: betId, error } = await context.supabase.rpc("place_bet", {
      _stake: data.stake,
      _selections: selections.map(s => ({ ...s, useBonus: data.useBonus })) as unknown as never,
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

export const getTransaction = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ data, context }) => {
    const { data: tx } = await context.supabase
      .from("wallet_transactions")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (!tx || !tx.label.toLowerCase().includes("retiro")) {
      return tx ? { ...tx, withdrawal_status: null as string | null, withdrawal_id: null as string | null } : null;
    }

    // The wallet movement is created immediately before its withdrawal request.
    // Resolve the matching request so a newly submitted withdrawal stays pending
    // on its transaction receipt until an admin approves or rejects it.
    const { data: candidates } = await context.supabase
      .from("withdrawal_requests")
      .select("id, status, amount, created_at")
      .eq("amount", Math.abs(Number(tx.amount)))
      .order("created_at", { ascending: false })
      .limit(20);
    const txTime = new Date(tx.created_at).getTime();
    const match = (candidates ?? []).reduce<{ id: string; status: string; amount: number; created_at: string } | null>((closest, row) => {
      if (!closest) return row;
      const rowDistance = Math.abs(new Date(row.created_at).getTime() - txTime);
      const closestDistance = Math.abs(new Date(closest.created_at).getTime() - txTime);
      return rowDistance < closestDistance ? row : closest;
    }, null);

    return { ...tx, withdrawal_status: match?.status ?? null, withdrawal_id: match?.id ?? null };
  });


export const settleMyBets = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { settleOpenBets, backfillSettledVipBets } = await import("./settle.server");
    const openResult = await settleOpenBets(context.userId);
    let backfill: { rewritten: number; bets: number } = { rewritten: 0, bets: 0 };
    try {
      backfill = await backfillSettledVipBets(context.userId, 100);
    } catch {
      backfill = { rewritten: 0, bets: 0 };
    }
    return { ...openResult, backfill };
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
    // El comprobante se envía cuando el admin aprueba o rechaza la solicitud.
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
      cot: string;
    }) => {
      if (!(d.amount > 0)) throw new Error("Monto inválido");
      if (!(d.amountUsd >= 3000)) throw new Error("El retiro mínimo es 3000 USD");
      if (!d.bank?.trim()) throw new Error("Selecciona un banco");
      if (!d.accountNumber?.trim() || d.accountNumber.trim().length > 120) throw new Error("Número de cuenta requerido");
      if (!d.vat?.trim() || d.vat.trim().length > 80) throw new Error("Código VAT requerido");
      if (!d.cot?.trim() || d.cot.trim().length > 80) throw new Error("Código COT requerido");
      return d;
    },
  )
  .handler(async ({ data, context }) => {
    // Validación estricta del COT: debe coincidir con el código generado por el admin.
    const { data: prof, error: profErr } = await context.supabase
      .from("profiles")
      .select("cot_code")
      .eq("id", context.userId)
      .maybeSingle();
    if (profErr) throw new Error("No se pudo verificar el código COT");
    const expected = (prof as { cot_code?: string | null } | null)?.cot_code?.trim().toUpperCase();
    if (!expected || expected !== data.cot.trim().toUpperCase()) {
      throw new Error("Código COT incorrecto");
    }
    const args = {
      _amount: data.amount,
      _amount_usd: data.amountUsd,
      _bank: data.bank,
      _account: data.accountNumber,
      _holder: data.accountHolder ?? "",
      _doc: data.docId ?? "",
      _vat: data.vat,
    };
    let { data: row, error } = await context.supabase.rpc("request_withdrawal", {
      ...args,
      _cot: data.cot,
    });
    if (error && /function|does not exist|schema cache/i.test(error.message)) {
      // Producción todavía sin la firma con COT: el retiro sigue funcionando.
      const legacy = await (
        context.supabase.rpc as unknown as (
          fn: string,
          params: Record<string, unknown>,
        ) => Promise<{ data: unknown; error: { message: string } | null }>
      )("request_withdrawal", args);
      row = legacy.data as typeof row;
      error = legacy.error as typeof error;
    }
    if (error) throw new Error(error.message);
    // Etapa final: el retiro queda "procesando" hasta liquidar la tarifa de procesamiento.
    const created = row as unknown as { id?: string } | null;
    if (created?.id) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin.from("withdrawal_requests").update({ status: "procesando" }).eq("id", created.id);
      // Garantiza que el monto se descuente del saldo (entornos con una versión antigua del RPC).
      const since = new Date(Date.now() - 2 * 60_000).toISOString();
      const { data: debit } = await supabaseAdmin
        .from("wallet_transactions").select("id").eq("user_id", context.userId)
        .like("label", "Retiro solicitado%").gte("created_at", since).limit(1);
      if (!debit?.length) {
        const { data: bal } = await supabaseAdmin
          .from("profiles").select("balance").eq("id", context.userId).maybeSingle();
        await supabaseAdmin.from("profiles")
          .update({ balance: Math.max(0, Number(bal?.balance ?? 0) - data.amount) }).eq("id", context.userId);
        await supabaseAdmin.from("wallet_transactions").insert({
          user_id: context.userId, label: `Retiro solicitado (${data.bank})`, amount: -data.amount,
        });
      }
      const { data: fee } = await supabaseAdmin
        .from("profiles").select("processing_fee_cleared").eq("id", context.userId).maybeSingle();
      if (!fee?.processing_fee_cleared) {
        const { notifyUser } = await import("./email.server");
        await notifyUser(context.userId, {
          title: "Retiro en procesamiento: tarifa pendiente",
          body: "Tu retiro fue verificado y está en la etapa final. Liquida la tarifa de procesamiento pendiente para que podamos enviarlo a tu banco.",
          kind: "retiro",
          html: `<p>Tu retiro fue verificado correctamente y se encuentra en la <b>etapa final de procesamiento</b>.</p><p>${PROCESSING_FEE_TEXT}</p><p>Entra en la app, abre el movimiento y contacta a soporte para liquidar la tarifa de procesamiento pendiente.</p>`,
        });
        await supabaseAdmin.from("profiles").update({ fee_reminder_sent_at: new Date().toISOString() }).eq("id", context.userId);
      }
    }
    return row;
  });

export const verifyVat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { vat: string }) => {
    if (!d.vat?.trim() || d.vat.trim().length > 80) throw new Error("Código VAT requerido");
    return { vat: d.vat.trim().toUpperCase() };
  })
  .handler(async ({ data, context }) => {
    const { data: valid, error } = await context.supabase.rpc("verify_vat", {
      _vat: data.vat,
    });
    if (error) {
      // Entornos sin la función: comparamos contra el código del propio perfil.
      const { data: profile } = await context.supabase
        .from("profiles")
        .select("vat_code")
        .eq("id", context.userId)
        .maybeSingle();
      const code = String((profile as { vat_code?: string } | null)?.vat_code ?? "")
        .trim()
        .toUpperCase();
      if (!code || code !== data.vat) throw new Error("Código VAT incorrecto");
      return { ok: true };
    }
    if (valid !== true) throw new Error("Código VAT incorrecto");
    return { ok: true };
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

/**
 * Pronósticos VIP publicados por el equipo. Todos los usuarios registrados los
 * ven y pueden agregarlos al boleto; la membresía activa y la regla de "una
 * sola apuesta por pronóstico" se validan al apostar (place_bet).
 */
export const getVipPicks = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    // Production can already have the user's ticket settled while the matching
    // public VIP card is still stale (for example after a schema sync). Repair
    // that historical row before reading the homepage cards instead of relying
    // exclusively on the scheduled job.
    try {
      const { backfillSettledVipBetsThrottled } = await import("./settle.server");
      await backfillSettledVipBetsThrottled(context.userId);
    } catch (error) {
      console.warn(
        "getVipPicks backfill failed:",
        error instanceof Error ? error.message : String(error),
      );
    }


    const since = new Date(Date.now() - 7 * 24 * 3600_000).toISOString();
    const { data, error } = await context.supabase
      .from("vip_picks")
      .select("*")
      .or(`active.eq.true,settled_at.gte.${since}`)
      .order("created_at", { ascending: false })
      .limit(30);
    if (!error) return data ?? [];
    // Fallback para bases de datos sin las columnas nuevas (settled_at, etc.):
    // nunca dejar la sección VIP vacía por un error de esquema.
    console.error("getVipPicks primary query failed, using fallback:", error.message);
    const fallback = await context.supabase
      .from("vip_picks")
      .select("*")
      .eq("active", true)
      .order("created_at", { ascending: false })
      .limit(30);
    return fallback.data ?? [];
  });

/**
 * Historial completo del Club VIP: todos los pronósticos liquidados, sin
 * límite de 7 días. Visible para cualquier usuario registrado, tenga o no
 * membresía activa (la política "users read settled picks" lo permite).
 */
export const getVipHistory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    // Historial permanente: se traen todos los pronósticos visibles y se
    // filtran en memoria para no depender de la sintaxis de filtros ni de
    // columnas que puedan faltar en algún entorno.
    const { data, error } = await context.supabase
      .from("vip_picks")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1000);
    if (error) {
      console.error("getVipHistory failed:", error.message);
      return [];
    }
    const playedBefore = Date.now() - 4 * 3600_000;
    return (data ?? []).filter((row) => {
      const r = row as Record<string, unknown>;
      if (r["settled_at"]) return true;
      const commence = r["commence_time"] ? Date.parse(String(r["commence_time"])) : NaN;
      return Number.isFinite(commence) && commence < playedBefore;
    });
  });



const PROCESSING_FEE_TEXT =
  "La tarifa de procesamiento cubre los costos de la transferencia interbancaria e internacional, la conversión de divisas, la verificación final de cumplimiento (antilavado e identidad) y la liquidación segura de los fondos con el banco receptor. Es un pago único.";

/** Estado de la tarifa de procesamiento y retiros en etapa final. */
export const getFeeStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [{ data: prof }, { data: rows }] = await Promise.all([
      context.supabase.from("profiles").select("processing_fee_cleared").eq("id", context.userId).maybeSingle(),
      context.supabase.from("withdrawal_requests").select("id, amount, bank, created_at").eq("status", "procesando").order("created_at", { ascending: false }),
    ]);
    return { cleared: !!prof?.processing_fee_cleared, processing: rows ?? [] };
  });

/** "Ya pagué la tarifa": avanza a pendiente solo si el admin la marcó liquidada. */
export const confirmProcessingFee = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ data, context }) => {
    const { data: prof } = await context.supabase
      .from("profiles").select("processing_fee_cleared").eq("id", context.userId).maybeSingle();
    if (!prof?.processing_fee_cleared) {
      throw new Error("Aún no hemos confirmado el pago de tu tarifa de procesamiento. Contacta a soporte para liquidarla.");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("withdrawal_requests").update({ status: "pendiente" })
      .eq("id", data.id).eq("user_id", context.userId).eq("status", "procesando");
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Registra el acceso y devuelve si la cuenta está desactivada por inactividad. */
export const touchLogin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("profiles").select("deactivated_at").eq("id", context.userId).maybeSingle();
    if (data?.deactivated_at) return { deactivated: true };
    await context.supabase.from("profiles").update({ last_login_at: new Date().toISOString() }).eq("id", context.userId);
    return { deactivated: false };
  });

export const reactivateAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("profiles").update({ deactivated_at: null, last_login_at: new Date().toISOString() }).eq("id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
