import { useState } from "react";
import { Building2, Globe } from "lucide-react";
import { bankLogoUrl } from "@/lib/bank-logos";

export function BankLogo({ name, className = "size-6" }: { name: string; className?: string }) {
  const url = bankLogoUrl(name);
  const [failed, setFailed] = useState(false);
  if (!url || failed) {
    const Icon = name === "Transferencia internacional" ? Globe : Building2;
    return (
      <span className={`${className} inline-flex shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground`}>
        <Icon className="size-3.5" />
      </span>
    );
  }
  return (
    <img
      src={url}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
    className={`${className} shrink-0 rounded-md bg-card object-contain p-0.5`}
    />
  );
}

/** Official Tether (USDT) mark drawn inline so it never fails to load. */
export function UsdtLogo({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`${className} shrink-0`} aria-hidden="true">
      <circle cx="12" cy="12" r="12" fill="#26A17B" />
      <ellipse cx="12" cy="11.4" rx="6.8" ry="3.3" fill="none" stroke="#fff" strokeWidth="1.1" />
      <rect x="6.6" y="8.2" width="10.8" height="2" rx="0.4" fill="#fff" />
      <rect x="10.9" y="8.2" width="2.2" height="9.6" fill="#fff" />
    </svg>
  );
}
