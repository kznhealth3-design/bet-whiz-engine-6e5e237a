import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { ArrowLeft, Bell } from "lucide-react";
import { getNotification } from "@/lib/notifications.functions";
import { useApp } from "@/lib/store";

export const Route = createFileRoute("/notification/$id")({
  ssr: false,
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Detalle de notificación | APUESTAVIP" },
      {
        name: "description",
        content: "Consulta el detalle completo del aviso de tu cuenta APUESTAVIP.",
      },
      { property: "og:title", content: "Detalle de notificación | APUESTAVIP" },
      { property: "og:description", content: "Detalle del aviso de tu cuenta APUESTAVIP." },
    ],
  }),
  component: NotificationDetail,
});

function NotificationDetail() {
  const { id } = Route.useParams();
  const { user } = useApp();
  const router = useRouter();
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["notification", id],
    enabled: !!user,
    queryFn: () => getNotification({ data: { id } }),
  });

  useEffect(() => {
    if (data) void qc.invalidateQueries({ queryKey: ["notifications"] });
  }, [data, qc]);

  return (
    <div className="px-3 pb-6 pt-3">
      <div className="flex items-center gap-2">
        <button
          aria-label="Volver"
          onClick={() => router.history.back()}
          className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border text-foreground active:bg-muted"
        >
          <ArrowLeft className="size-4" />
        </button>
        <h1 className="font-display text-lg font-bold">AVISO</h1>
      </div>

      {!user ? (
        <p className="mt-4 text-sm text-muted-foreground">Inicia sesión para ver este aviso.</p>
      ) : isLoading ? (
        <p className="mt-4 text-sm text-muted-foreground">Cargando…</p>
      ) : !data ? (
        <p className="mt-4 text-sm text-muted-foreground">Este aviso ya no está disponible.</p>
      ) : (
        <div className="surface-card mt-3 rounded-xl p-4">
          <div className="flex items-start gap-2">
            <Bell className="mt-0.5 size-4 shrink-0 text-gold" />
            <div className="min-w-0">
              <p className="text-sm font-bold text-foreground">{data.title}</p>
              <p className="mt-0.5 text-[11px] uppercase tracking-wider text-muted-foreground">
                {data.kind} ·{" "}
                {new Date(data.created_at).toLocaleString("es", {
                  day: "2-digit",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
            </div>
          </div>
          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
            {data.body}
          </p>
        </div>
      )}
    </div>
  );
}
