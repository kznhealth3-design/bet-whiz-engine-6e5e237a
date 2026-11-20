import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/vip/legal";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Sobre APUESTAVIP | Casa de apuestas para Latinoamérica y España" },
      {
        name: "description",
        content:
          "Quiénes somos: cuotas en vivo de más de 80 países, pronósticos VIP y pagos en moneda local.",
      },
      { property: "og:title", content: "Sobre APUESTAVIP" },
      { property: "og:description", content: "Apuestas deportivas en vivo con equipo VIP propio." },
    ],
  }),
  component: AboutPage,
});

function AboutPage() {
  return (
    <LegalPage title="Sobre APUESTAVIP">
      <h2>Quiénes somos</h2>
      <p>
        APUESTAVIP es una plataforma de apuestas deportivas pensada para el público hispanohablante:
        cuotas en vivo de más de 80 países, mercados de fútbol, baloncesto, tenis, béisbol, hockey y
        más, con pagos en la moneda local de cada usuario.
      </p>

      <h2>Qué nos diferencia</h2>
      <li>Equipo VIP propio que publica pronósticos con importe mínimo recomendado.</li>
      <li>Liquidación automática con resultados oficiales.</li>
      <li>Seguro de apuestas con reembolso de hasta 5.000 USD.</li>
      <li>Soporte en español en menos de 24 horas.</li>

      <h2>Compromiso</h2>
      <p>
        Operamos con verificación de identidad, protección de menores y herramientas de juego
        responsable en todas nuestras cuentas.
      </p>

      <h2>Contacto</h2>
      <p>soporte@apuestavip.site · apuestavip.site</p>
    </LegalPage>
  );
}
