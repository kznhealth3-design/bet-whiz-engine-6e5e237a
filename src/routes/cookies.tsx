import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/vip/legal";

export const Route = createFileRoute("/cookies")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Política de cookies | APUESTAVIP" },
      {
        name: "description",
        content: "Qué cookies y almacenamiento local utiliza APUESTAVIP y cómo puedes gestionarlos.",
      },
      { property: "og:title", content: "Política de cookies | APUESTAVIP" },
      { property: "og:description", content: "Uso de cookies y almacenamiento local en APUESTAVIP." },
    ],
  }),
  component: CookiesPage,
});

function CookiesPage() {
  return (
    <LegalPage title="Política de cookies">
      <h2>1. Qué usamos</h2>
      <p>
        APUESTAVIP utiliza cookies y almacenamiento local del navegador estrictamente necesarios
        para el funcionamiento de la plataforma.
      </p>

      <h2>2. Tipos</h2>
      <li>
        <strong>Sesión:</strong> mantienen tu inicio de sesión activo entre visitas.
      </li>
      <li>
        <strong>Preferencias:</strong> guardan tu boleto de apuestas y ajustes de la interfaz.
      </li>
      <li>
        <strong>Seguridad:</strong> ayudan a detectar accesos no autorizados.
      </li>

      <h2>3. Gestión</h2>
      <p>
        Puedes borrar o bloquear las cookies desde la configuración de tu navegador. Ten en cuenta
        que, si las desactivas, no podrás iniciar sesión ni conservar tu boleto de apuestas.
      </p>

      <h2>4. Terceros</h2>
      <p>
        No utilizamos cookies publicitarias de terceros ni vendemos tu información de navegación.
      </p>
    </LegalPage>
  );
}
