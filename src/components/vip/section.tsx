import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";

export function Section({
  title,
  live = false,
  to,
  children,
}: {
  title: string;
  live?: boolean;
  to?: "/live" | "/sports" | "/promotions";
  children: ReactNode;
}) {
  return (
    <section className="surface-card mx-3 mt-3 overflow-hidden rounded-xl">
      <div className="flex items-center justify-between border-b border-border px-3 py-3">
        <h2 className="flex items-center gap-2 font-display text-sm font-bold tracking-wide">
          {live && <span className="live-dot size-2 rounded-full bg-live" />}
          {title}
        </h2>
        {to && (
          <Link to={to} className="flex items-center gap-0.5 text-xs text-gold">
            Ver todo <ChevronRight className="size-3.5" />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}
