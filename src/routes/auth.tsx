import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Logo } from "@/components/vip/logo";
import { cn } from "@/lib/utils";
import { COUNTRIES, countryOf, MEMBERSHIP_PLANS, type PlanKey } from "@/lib/vip";

export const Route = createFileRoute("/auth")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>) => ({
    redirect: typeof s['redirect'] === "string" ? (s['redirect'] as string) : "/",
  }),
  head: () => ({
    meta: [
      { title: "Acceder a tu cuenta | VIPBET" },
      {
        name: "description",
        content:
          "Crea tu cuenta VIPBET o inicia sesión para apostar en simples y combinadas con seguimiento de resultados en tiempo real.",
      },
      { property: "og:title", content: "Acceder | VIPBET" },
      { property: "og:description", content: "Inicia sesión y empieza a apostar en VIPBET." },
    ],
  }),
  component: AuthPage,
});

function safePath(p: string) {
  return p.startsWith("/") && !p.startsWith("//") ? p : "/";
}

function AuthPage() {
  const { redirect } = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [lastName, setLastName] = useState("");
  const [dob, setDob] = useState("");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState("");
  const [plan, setPlan] = useState<PlanKey>("estandar");
  const [busy, setBusy] = useState(false);

  const selectedCountry = countryOf(country);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: safePath(redirect) });
    });
  }, [navigate, redirect]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "signup") {
        if (!selectedCountry) throw new Error("Selecciona tu país");
        const age =
          (Date.now() - new Date(dob).getTime()) / (365.25 * 24 * 60 * 60 * 1000);
        if (!(age >= 18)) throw new Error("Debes ser mayor de 18 años");
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}${safePath(redirect)}`,
            data: {
              display_name: `${firstName} ${lastName}`.trim(),
              first_name: firstName,
              middle_name: middleName || null,
              last_name: lastName,
              date_of_birth: dob,
              phone,
              country: selectedCountry.code,
              currency: selectedCountry.currency,
              membership_plan: plan,
            },
          },
        });
        if (error) throw error;
        toast.success("Cuenta creada. ¡Bienvenido!");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success("Sesión iniciada");
      }
      const { data } = await supabase.auth.getSession();
      if (data.session) void navigate({ to: safePath(redirect) });
      else toast.info("Revisa tu correo para confirmar la cuenta");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo completar");
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (result.error) {
      toast.error("No se pudo iniciar con Google");
      return;
    }
    if (result.redirected) return;
    void navigate({ to: safePath(redirect) });
  }

  return (
    <div className="px-4 pb-10 pt-8">
      <div className="flex justify-center">
        <Logo />
      </div>
      <h1 className="mt-6 text-center font-display text-xl font-bold">
        {mode === "login" ? "INICIAR SESIÓN" : "CREAR CUENTA"}
      </h1>
      <p className="mt-1 text-center text-xs text-muted-foreground">
        Tu saldo, boletos y resultados quedan guardados en tu cuenta.
      </p>

      <div className="mt-5 flex gap-2">
        {(["login", "signup"] as const).map((m) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className={cn(
              "flex-1 rounded-lg border border-border py-2 text-xs font-bold",
              mode === m ? "gold-gradient text-primary-foreground" : "text-muted-foreground",
            )}
          >
            {m === "login" ? "ENTRAR" : "REGISTRARME"}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="surface-card mt-3 space-y-3 rounded-xl p-4">
        {mode === "signup" && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <Input label="Nombre" value={firstName} onChange={setFirstName} placeholder="Carlos" />
              <Input
                label="Segundo nombre (opcional)"
                value={middleName}
                onChange={setMiddleName}
                placeholder="Juan"
                required={false}
              />
            </div>
            <Input label="Apellido" value={lastName} onChange={setLastName} placeholder="Pérez" />
            <Input label="Fecha de nacimiento" value={dob} onChange={setDob} type="date" />

            <label className="block">
              <span className="text-[10px] uppercase tracking-wide text-muted-foreground">País</span>
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                required
                className="mt-1 w-full rounded-md border border-border bg-elevated px-3 py-2.5 text-sm outline-none focus:border-gold"
              >
                <option value="">Selecciona tu país</option>
                {COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} · {c.currency}
                  </option>
                ))}
              </select>
              {selectedCountry && (
                <span className="mt-1 block text-[10px] text-muted-foreground">
                  Tu cuenta operará en {selectedCountry.currency}.
                </span>
              )}
            </label>

            <Input
              label="Teléfono"
              value={phone}
              onChange={setPhone}
              type="tel"
              placeholder={`${selectedCountry?.dial ?? "+34"} 600 000 000`}
            />

            <div>
              <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                Tipo de membresía
              </span>
              <div className="mt-1 space-y-2">
                {MEMBERSHIP_PLANS.map((p) => (
                  <button
                    type="button"
                    key={p.key}
                    onClick={() => setPlan(p.key)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-lg border p-3 text-left",
                      plan === p.key ? "border-gold bg-gold/10" : "border-border bg-elevated",
                    )}
                  >
                    <span
                      className={cn(
                        "size-4 shrink-0 rounded-full border",
                        plan === p.key ? "border-gold bg-gold" : "border-muted-foreground",
                      )}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block font-display text-sm font-bold">
                        {p.label} · {p.days} días
                      </span>
                      <span className="block text-[11px] text-muted-foreground">{p.tagline}</span>
                    </span>
                    <span className="font-display text-sm font-bold text-gold">${p.price}</span>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
        <Input
          label="Correo"
          value={email}
          onChange={setEmail}
          type="email"
          placeholder="tucorreo@email.com"
        />
        <Input
          label="Contraseña"
          value={password}
          onChange={setPassword}
          type="password"
          placeholder="••••••••"
        />
        <button
          disabled={busy}
          className="gold-gradient flex w-full items-center justify-center gap-2 rounded-lg py-3 font-display text-sm font-bold text-primary-foreground disabled:opacity-60"
        >
          {busy && <Loader2 className="size-4 animate-spin" />}
          {mode === "login" ? "ENTRAR" : "CREAR CUENTA"}
        </button>
      </form>

      <button
        onClick={google}
        className="mt-3 w-full rounded-lg border border-border bg-elevated py-3 text-sm font-semibold"
      >
        Continuar con Google
      </button>

      <p className="mt-6 text-center text-[10px] text-muted-foreground">
        Juega con responsabilidad. Prohibido para menores de 18 años.
      </p>
    </div>
  );
}

function Input({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
  required = true,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <label className="block">
      <span className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</span>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        className="mt-1 w-full rounded-md border border-border bg-elevated px-3 py-2.5 text-sm outline-none focus:border-gold"
      />
    </label>
  );
}

