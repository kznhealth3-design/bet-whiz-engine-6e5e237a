import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin, expirePending, listAdminProfiles, withUserInfo } from "./admin.server";
import { bankLogoUrl } from "./bank-logos";
import { assertWithdrawalReviewable, assertWithdrawalDecisionApplied } from "./withdrawal-actions";

/** Logo del banco como imagen embebida en el HTML del correo (URL absoluta). */
function bankLogoImg(bank: string): string {
  const url = bankLogoUrl(bank);
  return url
    ? `<img src="${url}" width="16" height="16" alt="" style="vertical-align:-3px;border-radius:3px" /> `
    : "";
}

export const amIAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    return { isAdmin: data === true };
  });

export const adminListUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    await expirePending();
    return listAdminProfiles();
  });

export const adminGetUser = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userId: string }) => d)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { data: profile, error: profileError } = await context.supabase
      .from("profiles")
      .select("*")
      .eq("id", data.userId)
      .maybeSingle();
    if (profileError) throw new Error(profileError.message);
    let { data: deposits, error: depositsError } = await context.supabase
      .from("deposit_requests")
      .select("*")
      .eq("user_id", data.userId)
      .eq("admin_hidden", false)
      .order("created_at", { ascending: false })
      .limit(30);
    if (depositsError && /admin_hidden|column|schema cache/i.test(depositsError.message)) {
      const legacy = await context.supabase
        .from("deposit_requests")
        .select("*")
        .eq("user_id", data.userId)
        .order("created_at", { ascending: false })
        .limit(30);
      deposits = legacy.data;
      depositsError = legacy.error;
    }
    if (depositsError) throw new Error(depositsError.message);
    const { data: bets, error: betsError } = await context.supabase
      .from("bets")
      .select("id, code, stake, status, payout, created_at, total_odds, potential, bonus_used, bet_selections(match_name, market, pick, odds, result)")
      .eq("user_id", data.userId)
      .order("created_at", { ascending: false })
      .limit(15);
    if (betsError) throw new Error(betsError.message);
    return { profile, deposits: deposits ?? [], bets: bets ?? [] };
  });

export const adminListDeposits = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    let { data, error } = await context.supabase
      .from("deposit_requests")
      .select("*")
      .eq("admin_hidden", false)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error && /admin_hidden|column|schema cache/i.test(error.message)) {
      const legacy = await context.supabase
        .from("deposit_requests")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      data = legacy.data;
      error = legacy.error;
    }
    if (error) throw new Error(error.message);
    return withUserInfo(data ?? []);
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
    const { data: row } = await context.supabase
      .from("deposit_requests")
      .select("user_id, amount")
      .eq("id", data.id)
      .maybeSingle();
    if (row) {
      const { notifyUser, receiptStatusHtml } = await import("./email.server");
      const { moneyFor } = await import("./money.server");
      const amountText = (await moneyFor(row.user_id)).fmtLocal(Number(row.amount));
      await notifyUser(
        row.user_id,
        data.approve
          ? {
              title: "Depósito aprobado",
              body: `Tu depósito de ${amountText} fue acreditado en tu saldo.`,
              kind: "deposito",
              html: receiptStatusHtml(
                "completed",
                `Tu depósito de <b>${amountText}</b> fue acreditado en tu saldo.`,
              ),
            }
          : {
              title: "Depósito cancelado",
              body: `Tu solicitud de depósito de ${amountText} fue cancelada.`,
              kind: "deposito",
              html: receiptStatusHtml(
                "cancelled",
                `Tu solicitud de depósito de <b>${amountText}</b> fue cancelada.`,
              ),
            },
      );
    }
    return { ok: true };
  });

/** Acredita saldo manualmente a un usuario (queda como depósito aprobado). */
export const adminCreditUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userId: string; amount: number; note?: string }) => {
    if (!d.userId?.trim() || !/^[0-9a-f-]{36}$/i.test(d.userId)) throw new Error("Usuario inválido");
    if (!(Number(d.amount) > 0)) throw new Error("Monto inválido");
    return { ...d, amount: Number(d.amount) };
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: profile, error: profileError } = await supabaseAdmin
      .from("profiles")
      .select("id, balance")
      .eq("id", data.userId)
      .maybeSingle();
    if (profileError) throw new Error(profileError.message);
    if (!profile) throw new Error("Usuario no encontrado");

    const { error: balanceError } = await supabaseAdmin
      .from("profiles")
      .update({ balance: Number(profile.balance ?? 0) + data.amount })
      .eq("id", data.userId);
    if (balanceError) throw new Error(balanceError.message);

    const { error: txError } = await supabaseAdmin.from("wallet_transactions").insert({
      user_id: data.userId,
      label: data.note?.trim() ? `Depósito: ${data.note.trim()}` : "Depósito",
      amount: data.amount,
    });
    if (txError) throw new Error(txError.message);

    await supabaseAdmin.from("deposit_requests").insert({
      user_id: data.userId,
      amount: data.amount,
      method: "admin",
      status: "aprobada",
      decided_by: context.userId,
      decided_at: new Date().toISOString(),
      ...(data.note?.trim() ? { admin_note: data.note.trim() } : {}),
    });

    const { notifyUser, receiptStatusHtml } = await import("./email.server");
    const { moneyFor } = await import("./money.server");
    const amountText = (await moneyFor(data.userId)).fmtLocal(data.amount);
    await notifyUser(data.userId, {
      title: "Saldo acreditado",
      body: `Se acreditaron ${amountText} en tu saldo.`,
      kind: "deposito",
      html: receiptStatusHtml(
        "completed",
        `Se acreditaron <b>${amountText}</b> en tu saldo.${data.note?.trim() ? ` Nota: ${data.note.trim()}.` : ""}`,
      ),
    });

    return { ok: true, amount: data.amount };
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
    const { notifyUser } = await import("./email.server");
    await notifyUser(
      data.userId,
      data.on
        ? {
            title: "Mantenimiento VIP activado",
            body: "Tu cuenta entró en mantenimiento VIP: recibirás los pronósticos del equipo.",
            kind: "mantenimiento",
            html: `<p>Tu cuenta está ahora en <b>mantenimiento VIP</b>.</p><p>El equipo te enviará pronósticos con el monto fijo que debes apostar. Revisa la sección VIP en la app.</p>`,
          }
        : {
            title: "Mantenimiento VIP desactivado",
            body: "Tu cuenta salió del modo mantenimiento VIP.",
            kind: "mantenimiento",
            html: `<p>El <b>mantenimiento VIP</b> de tu cuenta finalizó. Puedes seguir apostando con normalidad.</p>`,
          },
    );
    return { ok: true };
  });

export const adminSetProcessingFeeCleared = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userId: string; cleared: boolean }) => d)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("profiles")
      .update({ processing_fee_cleared: data.cleared })
      .eq("id", data.userId);
    if (error) throw new Error(error.message);
    if (data.cleared) {
      const { notifyUser } = await import("./email.server");
      await notifyUser(data.userId, {
        title: "Tarifa de procesamiento liquidada",
        body: "Confirmamos el pago de tu tarifa de procesamiento. Ya puedes continuar con tu retiro pulsando «Ya pagué y liquidé la tarifa de procesamiento».",
        kind: "retiro",
        html: `<p>Confirmamos el pago de tu <b>tarifa de procesamiento</b>.</p><p>Ya puedes continuar con tu retiro: abre el movimiento en la app y pulsa <b>«Ya pagué y liquidé la tarifa de procesamiento»</b>.</p>`,
      });
    }
    return { ok: true };
  });

export const adminDeleteUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userId: string }) => d)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    if (data.userId === context.userId) throw new Error("No puedes eliminar tu propia cuenta");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Borramos primero los datos que dependen del usuario; si quedan filas
    // referenciando auth.users, el borrado de la cuenta falla y el usuario
    // seguiría apareciendo en el panel.
    const { data: userBets } = await supabaseAdmin
      .from("bets")
      .select("id")
      .eq("user_id", data.userId);
    const betIds = (userBets ?? []).map((b) => b.id);
    if (betIds.length > 0) {
      await supabaseAdmin.from("bet_selections").delete().in("bet_id", betIds);
      await supabaseAdmin.from("bets").delete().in("id", betIds);
    }
    for (const table of [
      "wallet_transactions",
      "notifications",
      "deposit_requests",
      "withdrawal_requests",
      "kyc_requests",
      "email_verifications",
      "user_roles",
    ] as const) {
      await supabaseAdmin.from(table).delete().eq("user_id", data.userId);
    }
    // Referencias donde el usuario actuó como administrador.
    for (const table of ["deposit_requests", "withdrawal_requests", "kyc_requests"] as const) {
      await supabaseAdmin.from(table).update({ decided_by: null }).eq("decided_by", data.userId);
    }
    await supabaseAdmin
      .from("vip_picks")
      .update({ created_by: null })
      .eq("created_by", data.userId);
    await supabaseAdmin.from("profiles").delete().eq("id", data.userId);

    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.userId);
    if (error) throw new Error(error.message);

    // Confirmamos que la cuenta ya no existe en el sistema de autenticación.
    const { data: check } = await supabaseAdmin.auth.admin.getUserById(data.userId);
    if (check?.user) throw new Error("La cuenta no pudo eliminarse por completo");
    return { ok: true };
  });

export const adminDeleteDeposit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("deposit_requests")
      .update({ admin_hidden: true })
      .eq("id", data.id);
    if (error) {
      // Base de datos sin la columna admin_hidden: borramos solo el registro del panel.
      if (/admin_hidden|column|schema cache/i.test(error.message)) {
        const del = await supabaseAdmin.from("deposit_requests").delete().eq("id", data.id);
        if (del.error) throw new Error(del.error.message);
        return { ok: true };
      }
      throw new Error(error.message);
    }
    return { ok: true };

  });

export const adminDeleteWithdrawal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("withdrawal_requests").delete().eq("id", data.id);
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
    const { notifyUser } = await import("./email.server");
    await notifyUser(data.userId, {
      title: "Membresía VIP activada",
      body: "Tu membresía VIP fue activada por el equipo.",
      kind: "membresia",
      html: `<p>Tu <b>membresía VIP</b> fue activada. Ya tienes acceso completo a los pronósticos VIP.</p>`,
    });
    return { ok: true };
  });

export const adminSetVat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userId: string; code: string }) => {
    if (!d.userId?.trim() || !/^[0-9a-f-]{36}$/i.test(d.userId)) throw new Error("Usuario inválido");
    if (!d.code?.trim() || d.code.trim().length > 80) throw new Error("Código VAT inválido");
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

export const adminGenerateCot = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userId: string }) => {
    if (!d.userId?.trim() || !/^[0-9a-f-]{36}$/i.test(d.userId)) throw new Error("Usuario inválido");
    return d;
  })
  .handler(async ({ data, context }) => {
    let { data: code, error } = await context.supabase.rpc("admin_generate_cot", {
      _user_id: data.userId,
    });
    if (error && /function|does not exist|schema cache/i.test(error.message)) {
      await assertAdmin(context);
      const generated = `COT-${crypto.randomUUID().replaceAll("-", "").slice(0, 8).toUpperCase()}`;
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const fallback = await supabaseAdmin
        .from("profiles")
        .update({ cot_code: generated })
        .eq("id", data.userId)
        .select("cot_code")
        .single();
      code = fallback.data?.cot_code ?? null;
      error = fallback.error;
    }
    if (error) {
      if (/cot_code|schema cache/i.test(error.message)) {
        throw new Error(
          "La base de datos de producción todavía no tiene el código COT. Ejecuta el script supabase/prod-cot-sync.sql y vuelve a intentarlo.",
        );
      }
      throw new Error(error.message);
    }

    return { code: String(code ?? "") };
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
    return withUserInfo(data ?? []);
  });

export const adminDecideWithdrawal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string; approve: boolean; note?: string }) => {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(d.id) || typeof d.approve !== "boolean") {
      throw new Error("Decisión de retiro inválida");
    }
    return { id: d.id, approve: d.approve, note: (d.note ?? "").trim().slice(0, 500) };
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { data: current, error: readError } = await context.supabase
      .from("withdrawal_requests")
      .select("status")
      .eq("id", data.id)
      .single();
    if (readError) throw new Error(readError.message);
    if (!current) throw new Error("Solicitud no encontrada");
    assertWithdrawalReviewable(current.status);
    const { data: decision, error } = await context.supabase.rpc("admin_decide_withdrawal", {
      _id: data.id,
      _approve: data.approve,
    });
    if (error) throw new Error(error.message);
    assertWithdrawalDecisionApplied(decision?.status, data.approve);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const decisionUpdate: { admin_note: string | null; status?: string } = {
      admin_note: data.note || null,
    };
    // Older production versions of the database saved rejected withdrawals as
    // "cancelada". Normalize the final state here so every user-facing record
    // says rejected, regardless of the installed RPC version.
    if (!data.approve) decisionUpdate.status = "rechazada";
    const { error: updateError } = await supabaseAdmin
      .from("withdrawal_requests")
      .update(decisionUpdate)
      .eq("id", data.id);
    if (updateError) throw new Error(updateError.message);
    const { data: row } = await context.supabase
      .from("withdrawal_requests")
      .select("user_id, amount, bank, account_number, account_holder")
      .eq("id", data.id)
      .maybeSingle();
    if (row) {
      const { notifyUser, receiptStatusHtml } = await import("./email.server");
      const { moneyFor } = await import("./money.server");
      const amountText = (await moneyFor(row.user_id)).fmtLocal(Number(row.amount));
      const esc = (s: string) =>
        s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
      const noteText = data.note ? `\nNota: ${data.note}` : "";
      const noteHtml = data.note ? `<br/><br/><b>Nota:</b> ${esc(data.note)}` : "";
      const account = row.account_number ? esc(String(row.account_number)) : "";
      const holder = row.account_holder ? esc(String(row.account_holder)) : "";
      const accountLine =
        account || holder
          ? `${holder ? `Titular ${holder}` : "Cuenta"}${account ? ` · ${account}` : ""}`
          : "";
      const accountHtml = accountLine ? `<br/><br/><b>Cuenta:</b> ${accountLine}` : "";
      const accountText = accountLine ? `\nCuenta: ${accountLine}` : "";
      if (data.note) {
        const { data: originalWithdrawal } = await supabaseAdmin
          .from("wallet_transactions")
          .select("id")
          .eq("user_id", row.user_id)
          .eq("amount", -Number(row.amount))
          .ilike("label", "Retiro solicitado%")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (originalWithdrawal) {
          await supabaseAdmin
            .from("wallet_transactions")
            .update({
              label: data.approve
                ? `Retiro procesado · Nota: ${data.note}`
                : `Retiro rechazado · Nota: ${data.note}`,
            })
            .eq("id", originalWithdrawal.id);
        }
      }
      if (!data.approve && data.note) {
        const { data: refund } = await supabaseAdmin
          .from("wallet_transactions")
          .select("id")
          .eq("user_id", row.user_id)
          .eq("amount", Number(row.amount))
          .ilike("label", "Retiro rechazado%")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (refund) {
          await supabaseAdmin
            .from("wallet_transactions")
            .update({ label: `Retiro rechazado (reembolso) · Nota: ${data.note}` })
            .eq("id", refund.id);
        }
      }
      await notifyUser(
        row.user_id,
          data.approve
            ? {
                title: "Retiro procesado",
                body: `Tu retiro de ${amountText} fue aprobado y enviado a ${row.bank}.${accountText}${noteText}`,
                kind: "retiro",
                html: receiptStatusHtml(
                  "completed",
                  `Tu retiro de <b>${amountText}</b> fue aprobado y enviado a ${bankLogoImg(row.bank)}<b>${row.bank}</b>.${accountHtml}${noteHtml}`,
                ),
              }
            : {
                title: "Retiro rechazado",
                body: `Tu solicitud de retiro de ${amountText} fue rechazada.${accountText}${noteText}`,
                kind: "retiro",
                html: receiptStatusHtml(
                  "rejected",
                  `Tu solicitud de retiro de <b>${amountText}</b> a ${bankLogoImg(row.bank)}<b>${row.bank}</b> fue rechazada.${accountHtml}${noteHtml}`,
                ),
              },
        );
      }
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
  marketOutcomes: Array<{ name: string; price: number; point?: number | null }>;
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
    // Los pronósticos ya jugados (partido terminado hace más de 4 h) se
    // desactivan para que el panel solo muestre lo vigente. NUNCA se borran:
    // el historial del Club VIP debe conservarse para siempre.
    const cutoff = new Date(Date.now() - 4 * 3600_000).toISOString();
    await context.supabase
      .from("vip_picks")
      .update({ active: false })
      .eq("active", true)
      .lt("commence_time", cutoff);
    const { data, error } = await context.supabase
      .from("vip_picks")
      .select("*")
      .eq("active", true)
      .order("created_at", { ascending: false })
      .limit(120);

    if (error) throw new Error(error.message);
    return data ?? [];
  });

/** Publica un pronóstico VIP (simple o combinado) tomado de los partidos reales de la app. */
export const adminCreatePick = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: PickGroupInput) => {
    if (!Array.isArray(d.legs) || d.legs.length === 0)
      throw new Error("Selecciona al menos un partido");
    if (!(d.minStakeUsd > 0)) throw new Error("Monto fijo inválido");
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
      market_outcomes: l.marketOutcomes,
      min_stake_usd: data.minStakeUsd,
      note: data.note ?? null,
      commence_time: l.commenceTime || null,
      created_by: context.userId,
    }));
    const { error } = await context.supabase.from("vip_picks").insert(rows);
    if (error) throw new Error(error.message);
    // Aviso para todos los usuarios registrados (la membresía solo hace falta
    // para apostar, no para recibir/ver el boleto).
    const { data: targets } = await context.supabase.from("profiles").select("id");
    const { notifyUser } = await import("./email.server");
    const { moneyFor } = await import("./money.server");
    const fmtDate = (v?: string | null) =>
      v
        ? new Date(v).toLocaleString("es", {
            day: "2-digit",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          })
        : "Por confirmar";
    const kind = data.legs.length > 1 ? `COMBINADA DE ${data.legs.length}` : "APUESTA SIMPLE";
    // Igual que en la portada: se muestra el partido y el tipo de apuesta,
    // nunca el pronóstico ni la cuota.
    const legsHtml = data.legs
      .map(
        (l) => `<div style="padding:10px 0;border-top:1px solid #eee">
          <p style="margin:0;font-size:12px;color:#666">${l.league || "VIP"} · ${fmtDate(l.commenceTime)}</p>
          <p style="margin:2px 0 0;font-size:14px;font-weight:bold">${l.match}</p>
          <p style="margin:2px 0 0;font-size:12px;color:#666">🔒 Tipo de apuesta: <span style="color:#1a1a1a">${l.market}</span></p>
        </div>`,
      )
      .join("");
    for (const t of targets ?? []) {
      const minText = (await moneyFor(t.id)).fmt(data.minStakeUsd);
      await notifyUser(t.id, {
        title: "Nuevo pronóstico VIP disponible",
        body: `El equipo VIP publicó un nuevo boleto (monto fijo ${minText}). Ábrelo en la app.`,
        kind: "vip",
        html: `<div style="border:1px solid #d4af37;border-radius:12px;padding:12px">
            <p style="margin:0 0 4px;font-size:11px;font-weight:bold;color:#b8860b">${kind}</p>
            ${legsHtml}
          </div>
          <p>Entra a tu cuenta para ver el pronóstico, la cuota y el monto, y agregar el boleto antes del cierre.</p>
          <p style="font-size:12px;color:#666">Necesitas membresía activa para apostar los pronósticos VIP.</p>`,
      });
    }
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
    const { error } = await context.supabase
      .from("vip_picks")
      .delete()
      .eq("group_id", data.groupId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Verificación de identidad: bandeja del administrador. */
export const adminListKyc = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { data, error } = await context.supabase
      .from("kyc_requests")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return withUserInfo(data ?? []);
  });

export const adminDecideKyc = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string; approve: boolean; note?: string }) => d)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("admin_decide_kyc", {
      _id: data.id,
      _approve: data.approve,
      ...(data.note ? { _note: data.note } : {}),
    });
    if (error) throw new Error(error.message);
    const { data: row } = await context.supabase
      .from("kyc_requests")
      .select("user_id, full_name")
      .eq("id", data.id)
      .maybeSingle();
    if (row) {
      const { notifyUser } = await import("./email.server");
      await notifyUser(
        row.user_id,
        data.approve
          ? {
              title: "Identidad verificada",
              body: "Tu verificación de identidad fue aprobada.",
              kind: "verificacion",
              html: `<p>Tu <b>verificación de identidad</b> fue aprobada. Ya puedes solicitar retiros sin restricciones.</p>`,
            }
          : {
              title: "Verificación rechazada",
              body: "Tu verificación de identidad fue rechazada. Vuelve a enviarla con datos correctos.",
              kind: "verificacion",
              html: `<p>Tu <b>verificación de identidad</b> fue rechazada.${data.note ? ` Motivo: ${data.note}.` : ""}</p><p>Puedes enviarla de nuevo desde tu perfil con los datos correctos.</p>`,
            },
      );
    }
    return { ok: true };
  });
