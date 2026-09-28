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
