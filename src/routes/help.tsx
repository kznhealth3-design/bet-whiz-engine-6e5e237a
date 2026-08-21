import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/vip/legal";

export const Route = createFileRoute("/help")({
  head: () => ({
    meta: [
      { title: "Centro de ayuda | APUESTAVIP" },
      {
        name: "description",
        content:
          "Preguntas frecuentes sobre depósitos, retiros, membresía VIP, seguro de apuestas y liquidación de boletos.",
      },
      { property: "og:title", content: "Centro de ayuda | APUESTAVIP" },
      { property: "og:description", content: "Resuelve tus dudas sobre APUESTAVIP en un minuto." },
    ],
  }),
  component: HelpPage,
});

function HelpPage() {
  return (
    <LegalPage title="Centro de ayuda">
      <h2>¿Cómo deposito?</h2>
      <p>
        Entra en Billetera, escribe el importe (mínimo 30 USD) y confirma. Tu solicitud queda
        pendiente durante 3 horas mientras el equipo verifica el pago. Recibirás un correo y una
        notificación cuando se apruebe.
      </p>

      <h2>¿Cuánto tarda un retiro?</h2>
      <p>
        El mínimo es de 3.000 USD. Tras la aprobación, el abono en tu banco puede tardar hasta 24
        horas hábiles.
      </p>

      <h2>¿Qué es el código VAT?</h2>
      <p>
        Es un código fiscal único asignado a tu cuenta por el equipo. Se solicita al confirmar un
        retiro para verificar que el titular bancario y el titular de la cuenta coinciden.
      </p>

      <h2>¿Qué incluye la membresía VIP?</h2>
      <p>
        Pronósticos del equipo VIP, grupo privado de Telegram y atención prioritaria. Se activa por
        100 USD según el plan elegido (30, 60 o 90 días).
      </p>

      <h2>¿Cómo funciona el seguro de apuestas?</h2>
      <p>
        Cuesta 250 USD al año y reembolsa tus apuestas perdidas hasta un total de 5.000 USD.
      </p>

      <h2>No recibí el código de verificación</h2>
      <p>
        Revisa la carpeta de spam. En la pantalla de verificación puedes pedir un código nuevo; el
        anterior caduca a los 20 minutos.
      </p>

      <h2>Olvidé mi contraseña</h2>
      <p>
        En la pantalla de acceso pulsa «¿Olvidaste tu contraseña?» y te enviaremos un enlace de
        restablecimiento a tu correo.
      </p>

      <h2>Contacto</h2>
      <p>Soporte: soporte@apuestavip.site — respondemos en menos de 24 horas.</p>
    </LegalPage>
  );
}
