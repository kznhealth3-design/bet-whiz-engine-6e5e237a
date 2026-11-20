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

/** Official Bitcoin (BTC) mark drawn inline so it never fails to load. */
export function BtcLogo({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`${className} shrink-0`} aria-hidden="true">
      <circle cx="12" cy="12" r="12" fill="#F7931A" />
      <rect x="8.6" y="4" width="1.5" height="3.4" rx="0.3" fill="#fff" />
      <rect x="11.9" y="4" width="1.5" height="3.4" rx="0.3" fill="#fff" />
      <rect x="8.6" y="16.8" width="1.5" height="3.4" rx="0.3" fill="#fff" />
      <rect x="11.9" y="16.8" width="1.5" height="3.4" rx="0.3" fill="#fff" />
      <rect x="7" y="7" width="2.6" height="10.2" rx="0.3" fill="#fff" />
      <path d="M9.6 7h3.4a2.55 2.55 0 0 1 0 5.1H9.6z" fill="#fff" />
      <path d="M9.6 12.1h4a2.55 2.55 0 0 1 0 5.1h-4z" fill="#fff" />
    </svg>
  );
}
