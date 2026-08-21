type AuthContext = { supabase: any; userId: string };

export async function assertAdmin(context: AuthContext) {
  const { data: rpcResult, error: rpcError } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (!rpcError && rpcResult === true) return;

  const { data: role, error } = await context.supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", context.userId)
    .eq("role", "admin")
    .maybeSingle();

  if (error || role?.role !== "admin") throw new Error("No autorizado");
}

export async function expirePending() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.rpc("expire_deposits");
  if (error && error.code !== "PGRST202") throw new Error(error.message);
}

export async function listAdminProfiles() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: authPage, error: authError } = await supabaseAdmin.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  if (authError) throw new Error(authError.message);

  const { data: existing, error: profileError } = await supabaseAdmin
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: false });
  if (profileError) throw new Error(profileError.message);

  const knownIds = new Set((existing ?? []).map((profile) => profile.id));
  const missing = authPage.users
    .filter((user) => !knownIds.has(user.id))
    .map((user) => {
      const metadata = user.user_metadata ?? {};
      return {
        id: user.id,
        email: user.email ?? null,
        display_name:
          [metadata["first_name"], metadata["last_name"]].filter(Boolean).join(" ") ||
          metadata["display_name"] ||
          user.email?.split("@")[0] ||
          "Usuario",
        first_name: metadata["first_name"] ?? null,
        middle_name: metadata["middle_name"] ?? null,
        last_name: metadata["last_name"] ?? null,
        phone: metadata["phone"] ?? null,
        date_of_birth: metadata["date_of_birth"] || null,
        country: metadata["country"] ?? null,
        currency: metadata["currency"] || "USD",
        membership_plan: metadata["membership_plan"] || "estandar",
      };
    });

  if (missing.length > 0) {
    const { error: insertError } = await supabaseAdmin.from("profiles").upsert(missing);
    if (insertError) throw new Error(insertError.message);
  }

  const { data, error } = await supabaseAdmin
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}
