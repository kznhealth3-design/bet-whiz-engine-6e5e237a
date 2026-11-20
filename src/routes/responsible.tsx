import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/vip/legal";

export const Route = createFileRoute("/responsible")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Juego responsable | APUESTAVIP" },
      {
        name: "description",
        content:
          "Consejos, límites de depósito y herramientas de autoexclusión para apostar de forma segura en APUESTAVIP.",
      },
      { property: "og:title", content: "Juego responsable | APUESTAVIP" },
      { property: "og:description", content: "Apuesta con control: límites, pausas y ayuda." },
    ],
  }),
  component: ResponsiblePage,
});

function ResponsiblePage() {
  return (
    <LegalPage title="Juego responsable">
      <h2>Apostar debe ser entretenimiento</h2>
      <p>
        Las apuestas no son una fuente de ingresos ni una solución a problemas económicos. Juega
        solo con dinero que puedas permitirte perder y establece un presupuesto antes de empezar.
      </p>

      <h2>Buenas prácticas</h2>
      <li>Fija un límite de depósito semanal y respétalo.</li>
      <li>No intentes recuperar pérdidas aumentando los importes.</li>
      <li>Haz pausas frecuentes y no apuestes bajo los efectos del alcohol.</li>
      <li>No apuestes cuando estés estresado o enfadado.</li>
      <li>Revisa tu historial de apuestas con regularidad.</li>

      <h2>Señales de alarma</h2>
      <li>Apuestas más tiempo o dinero del que habías previsto.</li>
      <li>Ocultas tu actividad de juego a tu familia.</li>
      <li>Pides dinero prestado para apostar.</li>
      <li>El juego afecta a tu trabajo, estudios o relaciones.</li>

      <h2>Herramientas disponibles</h2>
      <p>
        Desde tu perfil puedes fijar límites de apuesta y de depósito. Si necesitas una pausa, el
        equipo de soporte puede aplicar una autoexclusión temporal de 7, 30 o 90 días, o un cierre
        definitivo de la cuenta.
      </p>

      <h2>Protección de menores</h2>
      <p>
        El acceso está prohibido a menores de 18 años. Si compartes dispositivo, utiliza software de
        control parental y no guardes tus credenciales.
      </p>

      <h2>Pide ayuda</h2>
      <p>
        Si crees que el juego se ha convertido en un problema, contacta con una asociación de ayuda
        al jugador de tu país y escríbenos para bloquear tu cuenta de inmediato.
      </p>
    </LegalPage>
  );
}
