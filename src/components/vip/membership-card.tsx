import { useEffect, useState } from "react";
import { Crown } from "lucide-react";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";

function CountdownTimer({ expiresAt }: { expiresAt: string }) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const diff = Math.max(0, new Date(expiresAt).getTime() - now);
  const units = [
    { value: Math.floor(diff / 86_400_000), label: "DÍAS" },
    { value: Math.floor((diff % 86_400_000) / 3_600_000), label: "HORAS" },
    { value: Math.floor((diff % 3_600_000) / 60_000), label: "MIN" },
    { value: Math.floor((diff % 60_000) / 1000), label: "SEG" },
  ];

  return (
    <div className="border-t border-border py-1.5">
      <p className="text-center text-[7px] font-bold tracking-wider text-gold">TIEMPO RESTANTE</p>
      <div className="mt-0.5 flex justify-between px-2">
        {units.map(({ value, label }) => (
          <div key={label} className="flex flex-1 flex-col items-center">
            <div className="vip-countdown-unit flex h-6 w-full max-w-[40px] items-center justify-center rounded text-[11px] font-bold">
              <span className="font-display font-bold">{String(value).padStart(2, "0")}</span>
            </div>
            <span className="mt-0.5 text-[6px] font-bold tracking-wider text-gold">{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function DateField({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[8px] font-semibold text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-[10px] font-semibold leading-tight">{value}</p>
    </div>
  );
}

export function MembershipCard() {
  const { membershipActive, membershipExpired, membershipExpiresAt, fullName, plan } = useApp();
  const formatDate = (date: Date) =>
    date.toLocaleDateString("es-ES", { day: "2-digit", month: "short", year: "numeric" });

  return (
    <div
      className={cn(
        "vip-gold-card mx-auto mt-2 w-full max-w-[360px] overflow-hidden rounded-lg border p-2.5",
        membershipExpired
          ? "border-destructive"
          : membershipActive
            ? "border-gold/70"
            : "border-pending/70",
      )}
    >
      <div className="relative z-10 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[8px] font-semibold text-muted-foreground">MI MEMBRESÍA</h2>
          <span className={cn("rounded px-1.5 py-0.5 text-[9px] font-bold", membershipExpired ? "bg-destructive text-destructive-foreground" : membershipActive ? "bg-success text-success-foreground" : "bg-pending/15 text-pending ring-1 ring-pending/50")}>
            {membershipExpired ? "VENCIDA" : membershipActive ? "ACTIVA" : "PENDIENTE"}
          </span>
        </div>
        <div className="-mt-0.5 text-center">
          <p className="vip-card-serif text-xs leading-none text-gold">VIP</p>
          <p className="vip-card-title vip-card-serif mt-0.5 text-xl font-bold uppercase leading-tight">{plan.label}</p>
        </div>
        <div className="my-1 flex h-10 items-center justify-between px-3 text-gold" aria-hidden="true">
          <svg viewBox="0 0 52 40" className="vip-card-chip h-6 w-8" fill="none">
            <rect x="1" y="1" width="50" height="38" rx="6" fill="url(#vip-chip-metal)" stroke="currentColor" />
            <defs><linearGradient id="vip-chip-metal" x2="1" y2="1"><stop className="vip-chip-light" /><stop offset=".5" className="vip-chip-mid" /><stop offset="1" className="vip-chip-light" /></linearGradient></defs>
            <path d="M17 1v10l-5 4v10l5 4v10M35 1v10l5 4v10l-5 4v10M1 13h12M1 27h12M39 13h12M39 27h12M17 11h18M17 29h18" className="vip-chip-lines" />
          </svg>
          <div className="vip-card-monogram flex size-8 items-center justify-center">
            <svg viewBox="0 0 80 80" className="absolute -inset-1 size-10" fill="none" stroke="currentColor" strokeWidth=".8"><path d="M40 2 78 40 40 78 2 40Z" /><path d="M12 12h56v56H12Z" /><path d="m7 20 53-13 13 53-53 13Z" /><path d="m20 7 53 13-13 53L7 60Z" /></svg>
            <span className="vip-card-serif text-2xl font-bold">{plan.label.slice(0, 1).toUpperCase()}</span>
          </div>
          <div className="vip-card-seal flex size-11 flex-col items-center justify-center rounded-full border border-gold text-center">
            <Crown className="size-2.5" />
            <span className="vip-card-serif text-[9px]">VIP</span>
            <span className="vip-card-serif w-full border-y border-gold/60 py-0.5 text-[7px] font-bold uppercase leading-none">{plan.label}</span>
            <span className="mt-0.5 text-[6px]">MIEMBRO</span>
          </div>
        </div>
        <div className="grid grid-cols-[2fr_1fr] gap-3 border-t border-border py-1.5">
          <div className="min-w-0"><p className="text-[8px] font-semibold text-muted-foreground">NOMBRE</p><p className="mt-0.5 break-words text-[11px] font-semibold leading-tight">{fullName}</p></div>
          <DateField label="PLAN" value={plan.label} />
        </div>
        <div className="grid grid-cols-3 gap-2 pb-1">
          <DateField label="INICIO" value={membershipActive ? formatDate(new Date()) : "—"} />
          <DateField label="DURACIÓN" value={`${plan.days} DÍAS`} />
          <DateField label="VENCIMIENTO" value={membershipExpiresAt ? formatDate(new Date(membershipExpiresAt)) : "—"} />
        </div>
        {membershipActive && membershipExpiresAt ? (
          <CountdownTimer expiresAt={membershipExpiresAt} />
        ) : (
          <div className="border-t border-border pt-1.5 text-center">
            <p className={cn("text-[9px]", membershipExpired ? "font-bold text-destructive" : "text-muted-foreground")}>
              {membershipExpired ? "Tu membresía ha vencido — reactívala para seguir en el VIP" : "Activa tu membresía para ver el contador"}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}