import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/vip/legal";
import { MIN_DEPOSIT_USD, useFx } from "@/lib/fx";
import { MIN_WITHDRAW_USD } from "@/lib/banks";
import { INSURANCE_MAX_REFUND, INSURANCE_PRICE, MEMBERSHIP_PLANS } from "@/lib/vip";
import { money } from "@/lib/sports";

export const Route = createFileRoute("/help")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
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
  const { toLocal } = useFx();
  const m = (usd: number) => money(toLocal(usd));

  return (
    <LegalPage title="Centro de ayuda">
      <h2>¿Cómo deposito?</h2>
      <p>
        Entra en Billetera, escribe el importe (mínimo {m(MIN_DEPOSIT_USD)}) y confirma. Tu solicitud queda
        pendiente durante 3 horas mientras el equipo verifica el pago. Recibirás un correo y una
        notificación cuando se apruebe.
      </p>

      <h2>¿Cuánto tarda un retiro?</h2>
      <p>
        El mínimo es de {m(MIN_WITHDRAW_USD)}. Tras la aprobación, el abono en tu banco puede tardar hasta 24
        horas hábiles.
      </p>

      <h2>¿Qué es el código VAT?</h2>
      <p>
        Es un código fiscal único asignado a tu cuenta por el equipo. Se solicita al confirmar un
        retiro para verificar que el titular bancario y el titular de la cuenta coinciden.
      </p>

      <h2>¿Qué incluye la membresía VIP?</h2>
      <p>
        Pronósticos del equipo VIP, grupo privado de Telegram y atención prioritaria. Se activa
        desde {m(MEMBERSHIP_PLANS[0]!.price)} según el plan elegido (30, 60 o 90 días).
      </p>

      <h2>¿Cómo funciona el seguro de apuestas?</h2>
      <p>
        Cuesta {m(INSURANCE_PRICE)} al año y reembolsa tus apuestas perdidas hasta un total de{" "}
        {m(INSURANCE_MAX_REFUND)}.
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
