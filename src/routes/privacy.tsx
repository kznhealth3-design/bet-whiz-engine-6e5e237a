import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/vip/legal";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Política de privacidad | APUESTAVIP" },
      {
        name: "description",
        content:
          "Cómo APUESTAVIP recoge, usa y protege tus datos personales, y cuáles son tus derechos.",
      },
      { property: "og:title", content: "Política de privacidad | APUESTAVIP" },
      { property: "og:description", content: "Tratamiento y protección de tus datos en APUESTAVIP." },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <LegalPage title="Política de privacidad">
      <h2>1. Responsable del tratamiento</h2>
      <p>
        APUESTAVIP (apuestavip.site) es responsable del tratamiento de los datos personales que nos
        facilitas al registrarte y al utilizar la plataforma.
      </p>

      <h2>2. Datos que recogemos</h2>
      <li>Identificativos: nombre, segundo nombre, apellidos y fecha de nacimiento.</li>
      <li>Contacto: correo electrónico y teléfono.</li>
      <li>Ubicación declarada: país de residencia y moneda de la cuenta.</li>
      <li>Financieros: depósitos, retiros, banco, número de cuenta y titular.</li>
      <li>Actividad: apuestas realizadas, resultados, saldo y notificaciones.</li>
      <li>Técnicos: dirección IP, dispositivo y registros de acceso.</li>

      <h2>3. Finalidades</h2>
      <li>Crear y gestionar tu cuenta y verificar tu identidad y edad.</li>
      <li>Procesar depósitos, retiros y liquidación de apuestas.</li>
      <li>Enviarte avisos operativos por correo y en la app.</li>
      <li>Prevenir el fraude, el blanqueo de capitales y el juego de menores.</li>
      <li>Cumplir obligaciones legales y fiscales.</li>

      <h2>4. Base jurídica</h2>
      <p>
        Ejecución del contrato (prestación del servicio), cumplimiento de obligaciones legales,
        interés legítimo en la prevención del fraude y, para comunicaciones comerciales, tu
        consentimiento.
      </p>

      <h2>5. Destinatarios</h2>
      <p>
        Compartimos datos únicamente con proveedores necesarios para operar: infraestructura y base
        de datos, proveedor de correo transaccional, proveedores de datos deportivos y entidades
        financieras. Todos actúan bajo contrato de encargo de tratamiento.
      </p>

      <h2>6. Conservación</h2>
      <p>
        Conservamos tus datos mientras la cuenta esté activa y, tras su cierre, durante los plazos
        legales de prescripción aplicables en materia fiscal y de prevención del blanqueo.
      </p>

      <h2>7. Tus derechos</h2>
      <p>
        Puedes ejercer los derechos de acceso, rectificación, supresión, oposición, limitación y
        portabilidad escribiendo a soporte desde el correo asociado a tu cuenta. También puedes
        retirar tu consentimiento a las comunicaciones comerciales en cualquier momento.
      </p>

      <h2>8. Seguridad</h2>
      <p>
        Aplicamos cifrado en tránsito, control de acceso por roles y políticas de seguridad a nivel
        de fila en la base de datos para que cada usuario acceda únicamente a su propia información.
      </p>

      <h2>9. Menores</h2>
      <p>
        La plataforma está prohibida para menores de 18 años. Si detectamos una cuenta de un menor,
        la cerraremos y anularemos las operaciones realizadas.
      </p>
    </LegalPage>
  );
}
