import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";

export function LegalPage({
  title,
  updated = "1 de agosto de 2026",
  children,
}: {
  title: string;
  updated?: string;
  children: ReactNode;
}) {
  return (
    <div className="px-4 pb-10 pt-4">
      <Link to="/" className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        <ChevronLeft className="size-4" /> Volver al inicio
      </Link>
      <h1 className="mt-3 font-display text-xl font-bold uppercase">{title}</h1>
      <p className="mt-1 text-[10px] text-muted-foreground">Última actualización: {updated}</p>
      <div className="legal-body mt-4 space-y-3 text-[12px] leading-relaxed text-muted-foreground [&_h2]:mt-5 [&_h2]:font-display [&_h2]:text-sm [&_h2]:font-bold [&_h2]:text-foreground [&_li]:ml-4 [&_li]:list-disc [&_strong]:text-foreground">
        {children}
      </div>
    </div>
  );
}
