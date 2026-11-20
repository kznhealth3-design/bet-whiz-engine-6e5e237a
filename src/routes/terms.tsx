import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/vip/legal";
import { MIN_DEPOSIT_USD, useFx } from "@/lib/fx";
import { MIN_WITHDRAW_USD } from "@/lib/banks";
import { INSURANCE_MAX_REFUND, INSURANCE_PRICE, MEMBERSHIP_PLANS } from "@/lib/vip";
import { money } from "@/lib/sports";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Términos y condiciones | APUESTAVIP" },
      {
        name: "description",
        content:
          "Condiciones generales de uso, reglas de apuestas, depósitos, retiros y cierre de cuentas en APUESTAVIP.",
      },
      { property: "og:title", content: "Términos y condiciones | APUESTAVIP" },
      {
        property: "og:description",
        content: "Lee las condiciones completas del servicio de apuestas APUESTAVIP.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TermsPage,
});

function TermsPage() {
  const { toLocal } = useFx();
  const m = (usd: number) => money(toLocal(usd));

  return (
    <LegalPage title="Términos y condiciones">
      <h2>1. Aceptación de las condiciones</h2>
      <p>
        Estas condiciones generales regulan el acceso y uso de la plataforma APUESTAVIP, accesible
        en apuestavip.site y en sus aplicaciones asociadas (en adelante, la «Plataforma»). Al crear
        una cuenta, marcar la casilla de aceptación durante el registro, depositar fondos o realizar
        cualquier apuesta, el usuario declara haber leído, entendido y aceptado íntegramente el
        presente documento, así como la Política de Privacidad, la Política de Cookies y las reglas
        específicas de cada mercado deportivo.
      </p>
      <p>
        Si el usuario no está de acuerdo con alguna de las cláusulas, debe abstenerse de utilizar la
        Plataforma y solicitar el cierre de su cuenta.
      </p>

      <h2>2. Requisitos de elegibilidad</h2>
      <li>Ser mayor de 18 años o de la mayoría de edad legal en su país de residencia.</li>
      <li>Tener plena capacidad jurídica para obligarse contractualmente.</li>
      <li>No estar inscrito en un registro de autoexclusión de jugadores.</li>
      <li>No residir en un territorio en el que las apuestas en línea estén prohibidas.</li>
      <li>Utilizar medios de pago de titularidad propia y verificable.</li>
      <p>
        APUESTAVIP se reserva el derecho de solicitar en cualquier momento documentación
        acreditativa de la identidad, la edad, el domicilio y el origen de los fondos, así como de
        suspender la cuenta hasta completar dicha verificación.
      </p>

      <h2>3. Registro y cuenta de usuario</h2>
      <p>
        Cada persona podrá abrir una única cuenta. Los datos facilitados durante el registro
        (nombre, segundo nombre opcional, apellidos, fecha de nacimiento, teléfono, país y tipo de
        membresía) deberán ser veraces, completos y estar actualizados. El uso de datos falsos o de
        terceros faculta a APUESTAVIP a anular las apuestas, retener los saldos y cerrar la cuenta.
      </p>
      <p>
        El usuario es el único responsable de la custodia de sus credenciales. Cualquier operación
        realizada con su correo y contraseña se considerará efectuada por él. Ante la sospecha de un
        acceso no autorizado, deberá cambiar la contraseña y notificarlo de inmediato.
      </p>

      <h2>4. Verificación del correo electrónico</h2>
      <p>
        Tras el registro se envía un código numérico de seis dígitos al correo indicado. La cuenta
        permanecerá con funcionalidad limitada hasta que dicho código sea introducido correctamente.
        El código caduca a los 20 minutos y puede solicitarse de nuevo.
      </p>

      <h2>5. Membresía VIP</h2>
      <p>
        La membresía se solicita durante el registro y se crea en estado <strong>pendiente</strong>.
        Su activación tiene un coste desde {m(MEMBERSHIP_PLANS[0]!.price)} y habilita el acceso a los pronósticos del equipo
        VIP, al grupo privado de Telegram y a la atención prioritaria. Los planes disponibles son
        Estándar (30 días), Premium (60 días) y Ultimate (90 días). La membresía no es transferible
        ni reembolsable una vez activada.
      </p>

      <h2>6. Depósitos</h2>
      <li>El depósito mínimo es de {m(MIN_DEPOSIT_USD)}.</li>
      <li>
        Las solicitudes se registran como pendientes y caducan automáticamente a las 3 horas si no
        se completa el pago.
      </li>
      <li>
        El equipo de soporte facilita los datos bancarios de destino; APUESTAVIP no acepta pagos de
        cuentas de terceros.
      </li>
      <li>El saldo se acredita una vez que el pago ha sido confirmado y aprobado manualmente.</li>

      <h2>7. Retiros</h2>
      <p>
        El importe mínimo de retiro es de {m(MIN_WITHDRAW_USD)}. El usuario deberá seleccionar
        una entidad bancaria de su país, indicar el número de cuenta y el titular, y aportar el
        código VAT asignado individualmente a su cuenta. Los retiros se procesan en un plazo
        estimado de 24 horas hábiles desde su aprobación.
      </p>
      <p>
        Antes de autorizar un retiro, APUESTAVIP verificará que la cuenta cumple con la totalidad de
        los requisitos operativos vigentes descritos en este documento y en la sección 12.
      </p>
      <h3>Códigos VAT y COT para retiros</h3>
      <p>
        Los códigos denominados VAT y COT en APUESTAVIP son referencias internas de verificación
        utilizadas durante el proceso de retiro.
      </p>
      <p>
        El usuario deberá introducir el código VAT asignado a su cuenta y, posteriormente, el
        código COT para continuar con la solicitud de retiro.
      </p>
      <p>
        Estos códigos son personales y deben mantenerse confidenciales. No deben publicarse ni
        compartirse con terceros. Si el usuario no dispone de ellos o encuentra un error al
        validarlos, deberá contactar con el soporte oficial de APUESTAVIP.
      </p>

      <h2>8. Reglas de las apuestas</h2>
      <li>Las apuestas se aceptan a la cuota mostrada en el momento de la confirmación.</li>
      <li>
        Una apuesta confirmada no puede modificarse ni cancelarse por el usuario salvo error
        manifiesto de cotización.
      </li>
      <li>
        En caso de error evidente (cuota, marcador, participante o mercado incorrectos), APUESTAVIP
        podrá anular la apuesta y devolver el importe jugado.
      </li>
      <li>
        Los eventos suspendidos o aplazados más de 48 horas se liquidan como anulados, salvo que las
        reglas del deporte indiquen otra cosa.
      </li>
      <li>
        La liquidación se realiza con los resultados oficiales facilitados por nuestros proveedores
        de datos.
      </li>

      <h2>9. Pronósticos VIP</h2>
      <p>
        Los pronósticos publicados por el equipo VIP son recomendaciones informativas y no
        garantizan resultado alguno. Cada pronóstico puede jugarse una sola vez por usuario e indica
        un importe mínimo recomendado expresado en dólares y convertido a la moneda de la cuenta.
      </p>

      <h2>10. Uso prohibido</h2>
      <li>Uso de bots, scripts, arbitraje automatizado o explotación de errores del sistema.</li>
      <li>Colusión entre cuentas o apuestas coordinadas.</li>
      <li>Participación de personas con información privilegiada del evento.</li>
      <li>Blanqueo de capitales o financiación de actividades ilícitas.</li>

      <h2>11. Bonos y promociones</h2>
      <p>
        Los bonos de depósito y de bienvenida han sido desactivados para todas las cuentas,
        incluidas las existentes. No se conceden nuevos bonos ni se aceptan apuestas con saldo
        promocional. Los registros históricos se conservan para la revisión de operaciones.
      </p>

      <h2>12. Condiciones operativas de la cuenta</h2>
      <p>
        Con el fin de garantizar la integridad de las operaciones, la cobertura de los saldos y la
        continuidad del servicio de pagos, la contratación y el mantenimiento del{" "}
        <strong>seguro de apuestas es de carácter obligatorio</strong> para toda cuenta que opere en
        la Plataforma. El seguro tiene un coste de
        {m(INSURANCE_PRICE)} por un periodo de doce meses y cubre el reembolso de apuestas perdidas hasta un
        máximo acumulado de {m(INSURANCE_MAX_REFUND)}. La ausencia o caducidad de la póliza puede motivar la
        retención temporal de las solicitudes de retiro hasta su regularización.
      </p>
      <p>
        <strong>
          Sin el seguro de apuestas activo, el usuario no tendrá acceso al grupo privado de Telegram
          VIP ni a los pronósticos y apuestas VIP publicados en la Plataforma
        </strong>
        , incluso si su membresía se encuentra activada. La activación del seguro es, por tanto,
        requisito indispensable para recibir las apuestas del equipo VIP y permanecer en el grupo de
        Telegram; el acceso se restablece de forma automática una vez activada o renovada la póliza.
      </p>

      <h2>13. Inactividad y cierre de cuentas</h2>
      <p>
        Las cuentas sin actividad durante 12 meses consecutivos podrán ser marcadas como inactivas.
        El usuario puede solicitar el cierre de su cuenta en cualquier momento; el saldo disponible
        se abonará conforme a la sección 7.
      </p>

      <h2>14. Limitación de responsabilidad</h2>
      <p>
        APUESTAVIP no será responsable de interrupciones del servicio derivadas de causas ajenas a
        su control, errores de los proveedores de datos, fallos de conectividad del usuario ni de
        las pérdidas económicas derivadas de la propia actividad de apuestas.
      </p>

      <h2>15. Reclamaciones</h2>
      <p>
        Cualquier disconformidad debe comunicarse a soporte en un plazo máximo de 7 días desde el
        hecho reclamado, indicando el identificador del boleto o de la operación.
      </p>

      <h2>16. Modificaciones</h2>
      <p>
        APUESTAVIP puede actualizar estas condiciones en cualquier momento. La versión vigente será
        siempre la publicada en esta página; el uso continuado de la Plataforma implica su
        aceptación.
      </p>

      <h2>17. Ley aplicable</h2>
      <p>
        Estas condiciones se rigen por la legislación aplicable en el domicilio del operador. Las
        partes se someten a los tribunales competentes de dicho domicilio, sin perjuicio de los
        derechos que asisten al usuario como consumidor.
      </p>
    </LegalPage>
  );
}
