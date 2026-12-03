import { LegalPage } from "@/components/site/legal-page"
import iaConfig from "@/data/config/ia.json"
import { buildMetadata } from "@/lib/seo"
import { siteConfig } from "@/lib/site"

export const metadata = buildMetadata({
  title: "Política de privacidad",
  description: "Qué datos personales trata MiApoyo, para qué los usa, cuánto tiempo los guarda y cómo ejercer tus derechos.",
  path: "/privacidad",
})

const { retentionMonthsInactive, limits } = iaConfig

const responsibleBody = siteConfig.legalEntity
  ? `MiApoyo.cl es una plataforma gratuita de orientación laboral desarrollada por el equipo de ProgramBI en Chile. Responsable del tratamiento: ${siteConfig.legalEntity}.`
  : "MiApoyo.cl es una plataforma gratuita de orientación laboral desarrollada por el equipo de ProgramBI en Chile."

const rightsContactLine = siteConfig.contactEmail
  ? `Puedes ejercer tus derechos de acceso, rectificación, cancelación, oposición y portabilidad directamente en un clic desde /app/perfil (pestaña «Cuenta y datos»), escribiendo a ${siteConfig.contactEmail} o mediante los canales oficiales publicados en /quienes-somos.`
  : "Puedes ejercer tus derechos de acceso, rectificación, cancelación, oposición y portabilidad directamente en un clic desde /app/perfil (pestaña «Cuenta y datos») o a través de los canales oficiales publicados en /quienes-somos."

export default function PrivacidadPage() {
  return (
    <LegalPage
      title="Política de privacidad"
      updated="1 de diciembre de 2026"
      sections={[
        {
          heading: "Quién trata tus datos",
          body: [responsibleBody],
        },
        {
          heading: "Qué datos usamos",
          body: [
            "Si creas una cuenta, Supabase Auth gestiona tu correo y protege tu contraseña mediante un hash. Luego puedes completar a tu ritmo un perfil progresivo de 4 niveles (contacto, especialidad, historial laboral y estudios), que se guarda en tu cuenta de MiApoyo (/app/perfil).",
            "Para prestar el servicio en /app también procesamos tu currículum, tus postulaciones, tus preferencias del Radar de empleos y los mensajes que eliges guardar en tu historial del Asistente IA.",
            "Además medimos estadísticas agregadas de navegación (páginas visitadas y clics) con Google Analytics 4 cuando aceptas la analítica. Nunca enviamos a Google Analytics tu CV, tu perfil laboral ni el texto de tus conversaciones.",
          ],
        },
        {
          heading: "Análisis de currículum con IA",
          body: [
            "Finalidad: compararlo con el cargo que eliges, revisar su legibilidad y proponer una mejor redacción de tus logros. Solo lo hacemos si marcas la casilla de consentimiento, que no viene premarcada. Sin ese consentimiento no se procesa nada.",
            "Cómo se procesa: el archivo se lee en la memoria del servidor y se descarta al terminar el análisis. Antes de enviar el texto al modelo de IA se enmascaran de forma automática el RUT, los correos y los teléfonos detectados. Los nombres y direcciones no siempre se identifican automáticamente: si prefieres que no se procesen, quítalos antes de subir el archivo.",
            "Proveedor: el texto enmascarado se envía a un proveedor externo de inteligencia artificial mediante API cifrada solo para generar la respuesta. Tus CV y conversaciones no se utilizan para entrenar modelos públicos.",
            "Los sueldos de referencia provienen de cifras oficiales del INE: la inteligencia artificial no estima ni inventa remuneraciones.",
          ],
        },
        {
          heading: "Creador de currículum en /app",
          body: [
            "En /app/cv puedes construir, editar y exportar tu currículum en 14 plantillas (PDF y Word). Cuando guardas cambios con tu sesión iniciada, el currículum y sus habilidades detectadas se sincronizan en tu cuenta de Supabase para alimentar tu Radar y tu Asistente IA. Opcionalmente puedes mantener también una copia cifrada en tu navegador con tu propia clave.",
            "Al importar un archivo PDF o Word, extraemos el texto en memoria. Si solicitas asistencia con IA para redactar logros o adaptar el texto, aplicamos el enmascarado previo de RUT, correo y teléfono antes de consultar al modelo.",
          ],
        },
        {
          heading: "Búsqueda personalizada de empleo y postulaciones",
          body: [
            "En /app/empleos, MiApoyo calcula tu puntaje de compatibilidad entre tu perfil progresivo, tu CV sincronizado y las ofertas disponibles de fuentes autorizadas. El catálogo se consulta sin enviar tu perfil a terceros ni a portales externos.",
            "Las postulaciones que guardas, sus notas y sus estados se sincronizan en tu cuenta de MiApoyo dentro de /app para que puedas retomarlas desde cualquier dispositivo.",
          ],
        },
        {
          heading: "Asistente de carrera y entrevistas",
          body: [
            "Cada mensaje se procesa mediante un proveedor externo de IA con enmascarado previo de RUT, correos y teléfonos detectados en tus textos. Tus conversaciones se guardan en tu cuenta de Supabase únicamente si eliges guardarlas en tu historial, y puedes abrirlas o eliminarlas cuando quieras desde /app/asistente.",
          ],
        },
        {
          heading: "Límites de uso",
          body: [
            `Para evitar abusos limitamos el uso por conexión: hasta ${limits.analysesPerDay} análisis de currículum por día y ${limits.messagesPerHour} mensajes o solicitudes al asistente por hora. Para esto se utiliza la dirección IP en controles de tasa, sin asociarla al contenido de tu CV ni a tus conversaciones. La subida de CV puede solicitar verificación invisible anti bots (Cloudflare Turnstile) cuando esté activa.`,
          ],
        },
        {
          heading: "Alertas y notificaciones",
          body: [
            "Cuando activas los avisos en tu Radar (/app/empleos), MiApoyo evalúa ofertas compatibles con tu perfil y registra tus alertas dentro de tu bandeja en la app. Puedes pausar, modificar o desactivar tus alertas en cualquier momento desde tu perfil.",
          ],
        },
        {
          heading: "Para qué más usamos los datos",
          body: [
            "Exclusivamente para entregar y mejorar las herramientas de MiApoyo. No vendemos tus datos personales ni compartimos tu currículum con empresas o terceros.",
          ],
        },
        {
          heading: "Cuánto tiempo los guardamos",
          body: [
            `Las conversaciones guardadas vencen tras ${retentionMonthsInactive} meses sin actividad. Al eliminar tu cuenta desde /app/perfil, se borran tu perfil, tu currículum sincronizado, tus postulaciones, tus avisos y tus conversaciones de la base de datos activa.`,
          ],
        },
        {
          heading: "Tus derechos",
          body: [
            rightsContactLine,
            "Desde /app/perfil («Cuenta y datos») puedes descargar en un archivo JSON toda tu información sincronizada y los registros guardados en tu navegador, así como eliminar tu cuenta y datos de forma definitiva.",
          ],
        },
        {
          heading: "Marco legal",
          body: [
            "Tratamos tus datos conforme a la Ley 19.628 sobre protección de la vida privada vigente en Chile, incorporando en el diseño de MiApoyo los estándares de consentimiento informado, minimización, seguridad y portabilidad introducidos por la Ley 21.719 sobre protección de datos personales.",
          ],
        },
      ]}
    />
  )
}
