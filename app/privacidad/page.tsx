import { LegalPage } from "@/components/site/legal-page"
import iaConfig from "@/data/config/ia.json"
import { buildMetadata } from "@/lib/seo"

export const metadata = buildMetadata({
  title: "Política de privacidad",
  description: "Qué datos personales trata MiApoyo, para qué los usa, cuánto tiempo los guarda y cómo ejercer tus derechos.",
  path: "/privacidad",
})

const { retentionMonthsInactive, limits } = iaConfig

export default function PrivacidadPage() {
  return (
    <LegalPage
      title="Política de privacidad"
      updated="30 de noviembre de 2026"
      sections={[
        {
          heading: "Quién trata tus datos",
          body: ["MiApoyo es una iniciativa de ProgramBI. [Completar razón social, RUT y domicilio del responsable]."],
        },
        {
          heading: "Qué datos usamos",
          body: [
            "Si creas una cuenta, Supabase Auth gestiona tu correo y protege tu contraseña mediante un hash. Puedes completar de forma opcional tu nombre, celular, región y datos laborales. Guardamos ese perfil en tu cuenta de MiApoyo. Para prestar el servicio también procesamos el CV que subes, los mensajes que envías al asistente y las preferencias de alertas que configuras.",
            "Datos de uso del sitio, como páginas visitadas y clics, medidos con Google Analytics 4. Nunca enviamos a Google Analytics el texto de tu CV ni de tus conversaciones.",
          ],
        },
        {
          heading: "Análisis de currículum con IA",
          body: [
            "Finalidad: compararlo con el cargo que eliges, revisar su legibilidad y proponer una mejor redacción de tus logros. Solo lo hacemos si marcas la casilla de consentimiento, que no viene premarcada. Sin ese consentimiento no se procesa nada.",
            "Cómo se procesa: el archivo se lee en la memoria del servidor y se descarta al terminar el análisis. No guardamos el archivo, su texto ni el resultado. Antes de enviar el texto al modelo se enmascaran el RUT, los correos y los teléfonos. Los nombres y las direcciones no siempre se detectan: si no quieres que lleguen al proveedor, quítalos de tu CV antes de subirlo.",
            "Proveedor: el texto se envía a Anthropic, que opera el modelo de IA, mediante su API. Los CV y los chats no se usan para entrenar modelos. La retención de datos por parte del proveedor, que según sus términos es cero o mínima, está por confirmar en el acuerdo de tratamiento de datos que firmaremos con él. [Confirmar el acuerdo antes del lanzamiento].",
            "Los sueldos que ves en el resultado no los genera la IA: salen de datos oficiales del INE. Por eso la IA no ve ni inventa cifras.",
            "Casilla de comunicaciones de ProgramBI: es opcional, está separada de la anterior y no afecta el análisis. Hoy esa elección no se guarda en ninguna parte. Cuando existan cuentas, se registrará solo si la marcas.",
          ],
        },
        {
          heading: "Creador de currículum",
          body: [
            "El borrador y la oferta que pegues se mantienen en la pestaña. Al importar un PDF o Word, extraemos su texto en memoria. Si autorizas el uso de IA, enviamos a Anthropic el texto necesario y enmascaramos los RUT, correos y teléfonos detectados.",
            "Puedes exportar o borrar tu borrador desde Mis datos. Si ingresas y aceptas guardar, puedes crear una copia cifrada con una clave propia en este navegador. Vence tras 12 meses sin abrirla o guardarla. El navegador elimina las copias vencidas al volver a usar MiApoyo.",
          ],
        },
        {
          heading: "Búsqueda personalizada de empleo",
          body: [
            "MiApoyo calcula en tu navegador el calce entre tu perfil y el catálogo de ofertas. Puedes explorar sin guardar. Si ingresas y aceptas, guardamos el perfil, el seguimiento de las postulaciones y los avisos solo en ese navegador.",
            "Puedes exportar o borrar estos datos desde Mis ofertas. Si pides un resumen con IA, enviamos a Anthropic las razones del calce. El catálogo se consulta sin enviar tu perfil a las fuentes de empleo.",
          ],
        },
        {
          heading: "Asistente de carrera",
          body: [
            "Cada mensaje se envía a Anthropic para generar la respuesta. El chat permanece en la pestaña hasta que eliges «Guardar conversación». Si lo guardas, Supabase conserva tus mensajes y respuestas, incluidas las nuevas respuestas completas de ese chat. Puedes abrir o borrar el chat desde tu historial.",
          ],
        },
        {
          heading: "Límites de uso",
          body: [
            `Para evitar abusos limitamos el uso por conexión: hasta ${limits.analysesPerDay} análisis de currículum por día y ${limits.messagesPerHour} mensajes al asistente por hora. Para esto se usa temporalmente tu dirección IP, en la memoria del servidor, sin asociarla a tu CV ni a tus mensajes. La subida de CV puede pedir una verificación invisible anti bots de un tercero (Cloudflare Turnstile) cuando esté activada.`,
          ],
        },
        {
          heading: "Alertas y notificaciones",
          body: [
            "Por ahora las preferencias de tus alertas se guardan solo en tu navegador. Las notificaciones push están preparadas, pero apagadas: no se activarán sin pedirte permiso.",
          ],
        },
        {
          heading: "Para qué más usamos los datos",
          body: [
            "Para darte el servicio y para mejorar el sitio con estadísticas agregadas. No vendemos tus datos ni compartimos tu CV con empresas.",
          ],
        },
        {
          heading: "Cuánto tiempo los guardamos",
          body: [
            `Las conversaciones guardadas vencen tras ${retentionMonthsInactive} meses sin cambios. Al eliminar tu cuenta se borran tu perfil y tus conversaciones de la base de datos activa. El CV cifrado y tus preferencias de empleo se guardan en el navegador donde los autorizaste.`,
          ],
        },
        {
          heading: "Tus derechos",
          body: [
            "Puedes pedir acceso, rectificación, eliminación u oposición al tratamiento de tus datos. Escríbenos a [completar correo de contacto].",
            "En «Tu panel» puedes exportar tu perfil, tus conversaciones guardadas y los datos de ese navegador. También puedes eliminar la cuenta y esos datos. Para exportar un CV legible, usa el editor con tu clave de cifrado.",
          ],
        },
        {
          heading: "Marco legal",
          body: [
            "Tratamos tus datos según la Ley 19.628 sobre protección de la vida privada, que está vigente. El diseño de estas herramientas busca ajustarse también a la Ley 21.719, que moderniza la protección de datos personales. Su fecha de entrada en vigor debe confirmarse en bcn.cl antes de publicar esta política; no la damos por cierta aquí. [Confirmar en bcn.cl].",
          ],
        },
      ]}
    />
  )
}
