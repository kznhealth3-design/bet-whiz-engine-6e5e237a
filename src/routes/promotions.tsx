import { createFileRoute } from "@tanstack/react-router";
import { Gift } from "lucide-react";
import { toast } from "sonner";
import { PROMOS } from "@/lib/demo-data";

export const Route = createFileRoute("/promotions")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Promociones y bonos | VIPBET" },
      {
        name: "description",
        content:
          "Consulta las promociones disponibles, las apuestas deportivas y los servicios VIP de APUESTAVIP.",
      },
      { property: "og:title", content: "Promociones | VIPBET" },
      { property: "og:description", content: "Promociones y servicios VIP de APUESTAVIP." },
    ],
  }),
  component: PromotionsPage,
});

function PromotionsPage() {
  return (
    <div className="px-3 pb-4 pt-3">
      <h1 className="font-display text-lg font-bold">PROMOCIONES</h1>
      <div className="mt-3 space-y-3">
        {PROMOS.map((p) => (
          <div key={p.id} className="surface-card rounded-xl p-4">
            <span className="flex size-10 items-center justify-center rounded-lg bg-elevated">
              <Gift className="size-5 text-gold" />
            </span>
            <h2 className="mt-3 font-display text-base font-bold">
              {p.title} <span className="text-gold">{p.highlight}</span>
            </h2>
            <p className="mt-1 whitespace-pre-line text-xs text-muted-foreground">{p.subtitle}</p>
            <button
              onClick={() => toast.success("Promoción activada en tu cuenta")}
              className="gold-gradient mt-3 rounded-lg px-4 py-2 font-display text-xs font-bold text-primary-foreground"
            >
              {p.cta}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
