import { useEffect, useState } from "react";
import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { getMyBets } from "@/lib/betting.functions";
import { getMyKyc, submitKyc } from "@/lib/kyc.functions";
import { useIsAdmin } from "@/lib/use-is-admin";
import {
  BadgeCheck,
  Bell,
  Crown,
  HelpCircle,
  LogOut,
  Moon,
  Sun,
  Settings,
  Shield,
  ShieldCheck,
  Star,
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { money } from "@/lib/sports";
import { openSmartsuppChat } from "@/lib/support";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Perfil y membresía VIP | VIPBET" },
      {
        name: "description",
        content:
          "Administra tu cuenta, verificación, límites de juego responsable y beneficios de tu membresía VIP.",
      },
      { property: "og:title", content: "Perfil | VIPBET" },
      { property: "og:description", content: "Tu cuenta, beneficios VIP y juego responsable." },
    ],
  }),
  component: ProfilePage,
});

const BENEFITS = [
  "Cuotas mejoradas en eventos seleccionados",
  "Retiros prioritarios en menos de 2 horas",
  "Cashout instantáneo sin comisión",
  "Atención personalizada 24/7",
];

type PanelKey = "kyc" | "security" | "responsible" | "settings" | "help";

const LS = {
  kyc: "vipbet.kyc",
  limit: "vipbet.dailyLimit",
  settings: "vipbet.settings",
};

function readLS<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLS(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}

function GuestProfile() {
  return (
    <div className="px-3 pb-6 pt-6">
      <div className="surface-card rounded-2xl border border-gold/40 p-6 text-center">
        <Crown className="mx-auto size-10 text-gold" />
        <h1 className="mt-3 font-display text-lg font-bold">TU PERFIL VIP TE ESPERA</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Inicia sesión o crea tu cuenta para ver tu saldo, tus apuestas, tu membresía y los
          pronósticos VIP.
        </p>
        <div className="mt-5 space-y-2">
          <Link
            to="/auth"
            search={{ redirect: "/profile" }}
            className="gold-gradient block rounded-lg py-3 font-display text-sm font-bold text-primary-foreground"
          >
            INICIAR SESIÓN
          </Link>
          <Link
            to="/auth"
            search={{ redirect: "/profile" }}
            className="block rounded-lg border border-gold/60 py-3 font-display text-sm font-bold text-gold"
          >
            CREAR CUENTA
          </Link>
        </div>
      </div>
    </div>
  );
}

function ProfilePage() {
  const { balance, user, signOut, authReady } = useApp();
  const navigate = useNavigate();
  const { data: isAdmin = false } = useIsAdmin(user?.id);
  const [panel, setPanel] = useState<PanelKey | null>(null);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const { data: bets = [] } = useQuery({
    queryKey: ["bets", user?.id],
    enabled: !!user,
    queryFn: () => getMyBets(),
  });

  const links: { label: string; Icon: typeof Bell; onClick: () => void }[] = [
    { label: "Verificación de identidad", Icon: BadgeCheck, onClick: () => setPanel("kyc") },
    { label: "Notificaciones", Icon: Bell, onClick: () => void navigate({ to: "/notifications" }) },
    { label: "Seguridad y contraseña", Icon: Shield, onClick: () => setPanel("security") },
    { label: "Juego responsable", Icon: Star, onClick: () => setPanel("responsible") },
    { label: "Ajustes", Icon: Settings, onClick: () => setPanel("settings") },
    { label: "Ayuda y soporte", Icon: HelpCircle, onClick: () => setPanel("help") },
  ];

  if (authReady && !user) return <GuestProfile />;

  return (
    <div className="px-3 pb-4 pt-3">
      <div className="surface-card mb-3 rounded-xl">
        <ThemeToggleRow />
      </div>
      <div className="surface-card flex items-center gap-3 rounded-xl p-4">
        <span className="gold-gradient flex size-14 items-center justify-center rounded-full font-display text-xl font-bold text-primary-foreground">
          {(user?.email ?? "VIP").slice(0, 2).toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="truncate font-display text-lg font-bold">{user?.email ?? "Invitado"}</p>
          <p className="flex items-center gap-1 text-xs text-gold">
            <Crown className="size-3.5" /> Membresía VIP Estándar
          </p>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <Stat label="Saldo" value={money(balance)} />
        <Stat label="Apuestas" value={String(bets.length)} />
        <Stat label="Nivel" value="Estándar" />
      </div>

      <h2 className="mt-5 font-display text-sm font-bold">BENEFICIOS DE MI MEMBRESÍA</h2>
      <div className="surface-card mt-2 divide-y divide-border rounded-xl">
        {BENEFITS.map((b) => (
          <p key={b} className="flex items-center gap-2 px-3 py-3 text-sm">
            <Crown className="size-4 shrink-0 text-gold" /> {b}
          </p>
        ))}
      </div>

      <div className="surface-card mt-3 divide-y divide-border rounded-xl">
        {links.map(({ label, Icon, onClick }) => (
          <button
            key={label}
            onClick={onClick}
            className="flex w-full items-center gap-3 px-3 py-3 text-left text-sm active:bg-muted/40"
          >
            <Icon className="size-4 text-gold" /> {label}
          </button>
        ))}
        {isAdmin && (
          <button
            onClick={() => void navigate({ to: "/admin" })}
            className="flex w-full items-center gap-3 px-3 py-3 text-left text-sm active:bg-muted/40"
          >
            <ShieldCheck className="size-4 text-gold" /> Panel de administración
          </button>
        )}
        <button
          onClick={() => setConfirmLogout(true)}
          className="flex w-full items-center gap-3 px-3 py-3 text-left text-sm text-live"
        >
          <LogOut className="size-4" /> Cerrar sesión
        </button>
      </div>

      <p className="mt-4 text-center text-[10px] text-muted-foreground">
        Juega con responsabilidad. Prohibido para menores de 18 años.
      </p>

      <Dialog open={panel !== null} onOpenChange={(o) => !o && setPanel(null)}>
        <DialogContent className="max-w-[92vw] rounded-xl">
          {panel === "kyc" && <KycPanel onDone={() => setPanel(null)} />}
          {panel === "security" && <SecurityPanel onDone={() => setPanel(null)} />}
          {panel === "responsible" && <ResponsiblePanel onDone={() => setPanel(null)} />}
          {panel === "settings" && <SettingsPanel />}
          {panel === "help" && <HelpPanel />}
        </DialogContent>
      </Dialog>

      <Dialog open={confirmLogout} onOpenChange={(o) => !o && !loggingOut && setConfirmLogout(false)}>
        <DialogContent className="max-w-[88vw] rounded-xl">
          <DialogHeader>
            <DialogTitle className="font-display">¿CERRAR SESIÓN?</DialogTitle>
            <DialogDescription>
              Se cerrará tu sesión en este dispositivo. Tendrás que iniciar sesión de nuevo para
              apostar o retirar.
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="flex-1"
              disabled={loggingOut}
              onClick={() => setConfirmLogout(false)}
            >
              Cancelar
            </Button>
            <Button
              className="flex-1"
              disabled={loggingOut}
              onClick={async () => {
                setLoggingOut(true);
                try {
                  await signOut();
                  toast.success("Sesión cerrada");
                  await navigate({ to: "/" });
                } finally {
                  setLoggingOut(false);
                  setConfirmLogout(false);
                }
              }}
            >
              {loggingOut ? "Cerrando…" : "Sí, cerrar sesión"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function KycPanel({ onDone }: { onDone: () => void }) {
  const { user } = useApp();
  const { data: kyc, refetch } = useQuery({
    queryKey: ["kyc", user?.id],
    enabled: !!user,
    queryFn: () => getMyKyc(),
  });
  const [fullName, setFullName] = useState("");
  const [docType, setDocType] = useState("cedula");
  const [docId, setDocId] = useState("");
  const [busy, setBusy] = useState(false);

  const status = kyc?.status ?? "no_verificado";
  const label =
    status === "aprobada"
      ? "Verificada"
      : status === "pendiente"
        ? "En revisión"
        : status === "rechazada"
          ? "Rechazada"
          : "Sin verificar";

  return (
    <>
      <DialogHeader>
        <DialogTitle>Verificación de identidad</DialogTitle>
        <DialogDescription>
          Estado actual: <b>{label}</b>
          {status === "rechazada" && kyc?.admin_note ? ` · ${kyc.admin_note}` : ""}
        </DialogDescription>
      </DialogHeader>
      {status === "aprobada" ? (
        <p className="text-sm text-muted-foreground">
          Tu identidad ya fue verificada por el equipo. No necesitas enviar nada más.
        </p>
      ) : status === "pendiente" ? (
        <p className="text-sm text-muted-foreground">
          Tus datos están en revisión. Te avisaremos por correo y en tus notificaciones en un
          máximo de 24 horas.
        </p>
      ) : (
        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="kyc-name">Nombre completo</Label>
            <Input id="kyc-name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="kyc-type">Tipo de documento</Label>
            <select
              id="kyc-type"
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
              className="w-full rounded-lg border border-border bg-elevated px-3 py-2 text-sm outline-none"
            >
              <option value="cedula">Cédula / DNI</option>
              <option value="pasaporte">Pasaporte</option>
              <option value="licencia">Licencia de conducir</option>
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="kyc-doc">Número de documento</Label>
            <Input id="kyc-doc" value={docId} onChange={(e) => setDocId(e.target.value)} />
          </div>
          <Button
            className="w-full"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await submitKyc({ data: { fullName, docType, docId } });
                await refetch();
                toast.success("Documentos enviados. Revisión en 24 h.");
                onDone();
              } catch (e) {
                toast.error(e instanceof Error ? e.message : "No se pudo enviar");
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Enviando…" : "Enviar verificación"}
          </Button>
        </div>
      )}
    </>
  );
}

function SecurityPanel({ onDone }: { onDone: () => void }) {
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <>
      <DialogHeader>
        <DialogTitle>Seguridad y contraseña</DialogTitle>
        <DialogDescription>Cambia la contraseña de tu cuenta.</DialogDescription>
      </DialogHeader>
      <div className="space-y-3">
        <div className="space-y-1">
          <Label htmlFor="pw">Nueva contraseña</Label>
          <Input id="pw" type="password" value={pw} onChange={(e) => setPw(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="pw2">Confirmar contraseña</Label>
          <Input id="pw2" type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
        </div>
        <Button
          className="w-full"
          disabled={busy}
          onClick={async () => {
            if (pw.length < 6) {
              toast.error("Mínimo 6 caracteres");
              return;
            }
            if (pw !== pw2) {
              toast.error("Las contraseñas no coinciden");
              return;
            }
            setBusy(true);
            const { error } = await supabase.auth.updateUser({ password: pw });
            setBusy(false);
            if (error) {
              toast.error(error.message);
              return;
            }
            toast.success("Contraseña actualizada");
            onDone();
          }}
        >
          {busy ? "Guardando…" : "Actualizar contraseña"}
        </Button>
      </div>
    </>
  );
}

function ResponsiblePanel({ onDone }: { onDone: () => void }) {
  const [limit, setLimit] = useState(String(readLS(LS.limit, 0)));
  return (
    <>
      <DialogHeader>
        <DialogTitle>Juego responsable</DialogTitle>
        <DialogDescription>
          Define un límite diario de apuestas. Escribe 0 para desactivarlo.
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-3">
        <div className="space-y-1">
          <Label htmlFor="limit">Límite diario (Bs.)</Label>
          <Input
            id="limit"
            inputMode="decimal"
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
          />
        </div>
        <Button
          className="w-full"
          onClick={() => {
            const n = Number(limit);
            if (!Number.isFinite(n) || n < 0) {
              toast.error("Monto inválido");
              return;
            }
            writeLS(LS.limit, n);
            toast.success(n > 0 ? `Límite diario: ${money(n)}` : "Límite desactivado");
            onDone();
          }}
        >
          Guardar límite
        </Button>
        <p className="text-[11px] text-muted-foreground">
          Si necesitas ayuda con el juego compulsivo, abre el chat de soporte desde el menú de ayuda.
        </p>
      </div>
    </>
  );
}

type SettingsState = {
  push: boolean;
  promos: boolean;
  sounds: boolean;
  emailNotifications: boolean;
};

function SettingsPanel() {
  const { user, emailNotifications, refresh } = useApp();
  const [s, setS] = useState<SettingsState>(() => ({
    ...readLS(LS.settings, { push: true, promos: true, sounds: false }),
    emailNotifications,
  }));
  const [savingEmail, setSavingEmail] = useState(false);

  useEffect(() => {
    setS((current) => ({ ...current, emailNotifications }));
  }, [emailNotifications]);

  const update = (patch: Partial<SettingsState>) => {
    const next = { ...s, ...patch };
    setS(next);
    writeLS(LS.settings, next);
    toast.success("Ajustes guardados");
  };

  const updateEmailNotifications = async (checked: boolean) => {
    if (!user || savingEmail) return;
    const previous = s.emailNotifications;
    setS((current) => ({ ...current, emailNotifications: checked }));
    setSavingEmail(true);
    const { error } = await supabase
      .from("profiles")
      .update({ email_notifications: checked })
      .eq("id", user.id);
    setSavingEmail(false);
    if (error) {
      setS((current) => ({ ...current, emailNotifications: previous }));
      toast.error("No se pudo guardar la preferencia de email");
      return;
    }
    writeLS(LS.settings, { ...s, emailNotifications: checked });
    refresh();
    toast.success(checked ? "Emails activados" : "Emails desactivados");
  };

  const rows: { key: "push" | "promos" | "sounds"; label: string }[] = [
    { key: "push", label: "Alertas de resultados" },
    { key: "promos", label: "Promociones y bonos" },
    { key: "sounds", label: "Sonidos en la app" },
  ];
  return (
    <>
      <DialogHeader>
        <DialogTitle>Ajustes</DialogTitle>
        <DialogDescription>Preferencias de la aplicación.</DialogDescription>
      </DialogHeader>
      <div className="divide-y divide-border">
        {rows.map((r) => (
          <div key={r.key} className="flex items-center justify-between py-3 text-sm">
            {r.label}
            <Switch checked={s[r.key]} onCheckedChange={(v) => update({ [r.key]: v })} />
          </div>
        ))}
        <div className="flex items-center justify-between gap-3 py-3 text-sm">
          <span>Recibir notificaciones por email</span>
          <Switch
            checked={s.emailNotifications}
            disabled={savingEmail}
            onCheckedChange={(v) => void updateEmailNotifications(v)}
          />
        </div>
      </div>
    </>
  );
}

function HelpPanel() {
  return (
    <>
      <DialogHeader>
        <DialogTitle>Ayuda y soporte</DialogTitle>
        <DialogDescription>Estamos disponibles 24/7 para clientes VIP.</DialogDescription>
      </DialogHeader>
      <div className="space-y-3 text-sm">
        <p className="text-muted-foreground">
          Nuestro equipo de soporte atiende por chat en vivo. Toca el botón para iniciar la
          conversación.
        </p>
        <button
          type="button"
          onClick={() => void openSmartsuppChat()}
          className="gold-gradient w-full rounded-xl py-3 font-display text-sm font-bold text-primary-foreground"
        >
          ABRIR CHAT DE SOPORTE
        </button>
        <p className="text-[11px] text-muted-foreground">
          Tiempo de respuesta promedio: menos de 10 minutos.
        </p>
      </div>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="surface-card rounded-xl p-3 text-center">
      <p className="text-[10px] text-muted-foreground">{label}</p>
      <p className="mt-1 truncate text-sm font-bold text-gold">{value}</p>
    </div>
  );
}

function ThemeToggleRow() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);
  const toggle = (on: boolean) => {
    setDark(on);
    document.documentElement.classList.toggle("dark", on);
    try {
      localStorage.setItem("theme-v2", on ? "dark" : "light");
    } catch {}
  };
  return (
    <label className="flex w-full items-center justify-between gap-3 px-3 py-3 text-left text-sm">
      <span className="flex items-center gap-3">{dark ? <Moon className="size-4 text-gold" /> : <Sun className="size-4 text-gold" />} Tema oscuro</span>
      <Switch checked={dark} onCheckedChange={toggle} aria-label="Tema oscuro" />
    </label>
  );
}
