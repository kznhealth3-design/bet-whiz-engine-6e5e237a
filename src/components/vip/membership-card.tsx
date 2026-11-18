import { useEffect, useState } from "react";
import { Calendar, Crown } from "lucide-react";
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
    <div className="border-t border-border bg-elevated/30 py-1.5">
      <p className="text-center text-[7px] font-bold tracking-wider text-gold">TIEMPO RESTANTE</p>
      <div className="mt-0.5 flex justify-between px-2">
        {units.map(({ value, label }) => (
          <div key={label} className="flex flex-1 flex-col items-center">
            <div className="gold-gradient flex h-6 w-full max-w-[40px] items-center justify-center rounded text-[11px] font-bold text-primary-foreground shadow-sm shadow-gold/20">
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
    <div className="flex items-start gap-1">
      <Calendar className="mt-0.5 size-3 shrink-0 text-gold" />
      <div className="min-w-0">
        <p className="text-[8px] tracking-wider text-muted-foreground">{label}</p>
        <p className="truncate text-[11px]">{value}</p>
      </div>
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
        "vip-gold-card mt-2 flex overflow-hidden rounded-lg border",
        membershipExpired
          ? "border-destructive"
          : membershipActive
            ? "border-gold/70"
            : "border-sky/70",
      )}
    >
      <div className="min-w-0 flex-1">
        <div
          className={cn(
            "flex items-center gap-1 border-b border-border px-2 py-1",
            membershipExpired ? "bg-destructive/10" : membershipActive ? "bg-gold/10" : "bg-sky/10",
          )}
        >
          <Crown className={cn("size-3.5", membershipExpired ? "text-destructive" : membershipActive ? "text-gold" : "text-sky")} />
          <h2 className={cn("font-display text-[11px] font-bold tracking-wide", membershipExpired ? "text-destructive" : membershipActive ? "text-gold" : "text-sky")}>
            MI MEMBRESÍA
          </h2>
        </div>
        <div className="grid grid-cols-3 gap-1 px-2 py-1.5">
          <div><p className="text-[7px] tracking-wider text-muted-foreground">NOMBRE</p><p className="mt-0.5 truncate text-[11px]">{fullName}</p></div>
          <div><p className="text-[7px] tracking-wider text-muted-foreground">PLAN</p><p className="mt-0.5 truncate text-[11px]">{plan.label}</p></div>
          <div>
            <p className="text-[7px] tracking-wider text-muted-foreground">ESTADO</p>
            <span className={cn("mt-0.5 inline-block rounded px-1 py-px text-[8px] font-bold", membershipExpired ? "bg-destructive text-destructive-foreground" : membershipActive ? "bg-success text-success-foreground" : "bg-sky/20 text-sky ring-1 ring-sky/50")}>
              {membershipExpired ? "VENCIDA" : membershipActive ? "ACTIVA" : "PENDIENTE"}
            </span>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-1 border-t border-border px-2 py-1.5">
          <DateField label="INICIO" value={membershipActive ? formatDate(new Date()) : "—"} />
          <DateField label="DURACIÓN" value={`${plan.days} DÍAS`} />
          <DateField label="VENCIMIENTO" value={membershipExpiresAt ? formatDate(new Date(membershipExpiresAt)) : "—"} />
        </div>
        {membershipActive && membershipExpiresAt ? (
          <CountdownTimer expiresAt={membershipExpiresAt} />
        ) : (
          <div className="border-t border-border bg-elevated/30 px-2 py-1.5 text-center">
            <p className={cn("text-[9px]", membershipExpired ? "font-bold text-destructive" : "text-muted-foreground")}>
              {membershipExpired ? "Tu membresía ha vencido — reactívala para seguir en el VIP" : "Activa tu membresía para ver el contador"}
            </p>
          </div>
        )}
      </div>
      <div className="dark flex w-[18%] shrink-0 flex-col items-center justify-center gap-0 bg-background text-gold">
        <Crown className="size-5" />
        <span className="gold-text font-display text-sm font-bold">VIP</span>
        <span className="text-[8px] font-semibold tracking-widest">{plan.label.toUpperCase()}</span>
      </div>
    </div>
  );
}