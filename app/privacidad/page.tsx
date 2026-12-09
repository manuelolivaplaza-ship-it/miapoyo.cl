import { LegalPage } from "@/components/site/legal-page"
import iaConfig from "@/data/config/ia.json"
import { buildMetadata } from "@/lib/seo"

export const metadata = buildMetadata({
  title: "Política de privacidad",
  description: "Qué datos personales trata MiApoyo, para qué los usa, cuánto tiempo los guarda y cómo ejercer tus derechos.",
  path: "/privacidad",
})

const { retentionMonthsInactive, limits } = iaConfig

const configuredEntity = process.env.NEXT_PUBLIC_LEGAL_ENTITY?.trim() || ""
const configuredEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || ""
const legalEntityDisplay = configuredEntity || "ProgramBI (responsable editorial de MiApoyo.cl)"

const responsibleBody = configuredEntity
  ? `MiApoyo.cl es una plataforma gratuita de orientación laboral desarrollada por el equipo de ProgramBI en Chile. Responsable del tratamiento: ${legalEntityDisplay}.`
  : `MiApoyo.cl es una plataforma gratuita de orientación laboral desarrollada por el equipo de ProgramBI en Chile. Responsable del tratamiento (referencia por defecto): ${legalEntityDisplay}.`

const rightsContactLine = configuredEmail
  ? `Puedes ejercer tus derechos ARCO+ (acceso, rectificación, cancelación, oposición, portabilidad y limitación del tratamiento) directamente en un clic desde /app/perfil (pestaña «Cuenta y datos»), escribiendo a ${configuredEmail} o mediante los canales oficiales publicados en /quienes-somos.`
  : "Puedes ejercer tus derechos ARCO+ (acceso, rectificación, cancelación, oposición, portabilidad y limitación del tratamiento) directamente en un clic desde /app/perfil (pestaña «Cuenta y datos») o a través de los canales oficiales publicados en /quienes-somos (nota: el correo de contacto directo se configura mediante NEXT_PUBLIC_CONTACT_EMAIL para el despliegue en producción)."

export default function PrivacidadPage() {
  return (
    <LegalPage
      title="Política de privacidad"
      updated="3 de diciembre de 2026"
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
            "Si navegas sin cuenta (modo invitado), generamos una cookie técnica firmada (miapoyo_guest) junto con el prefijo IP anónimo /64 para mantener la continuidad de tu sesión de prueba y aplicar los límites gratuitos por conexión, sin vincular esa IP con el contenido de tu CV ni con tus conversaciones.",
          ],
        },
        {
          heading: "Cifrado local en el navegador (AES-GCM)",
          body: [
            "Puedes guardar tu currículum y múltiples conversaciones del Asistente IA de forma local en tu propio navegador usando cifrado AES-GCM con una clave definida por ti. Los datos cifrados localmente permanecen en tu dispositivo y MiApoyo.cl no puede leerlos ni recuperarlos si olvidas tu clave.",
          ],
        },
        {
          heading: "Análisis de currículum con IA",
          body: [
            "Finalidad: compararlo con el cargo que eliges, revisar su legibilidad y proponer una mejor redacción de tus logros. Solo lo hacemos si marcas la casilla de consentimiento, que no viene premarcada. Sin ese consentimiento no se procesa nada.",
            "Cómo se procesa: el archivo se lee en la memoria del servidor y se descarta al terminar el análisis. Antes de enviar el texto al modelo de IA se enmascaran de forma automática el RUT, los correos y los teléfonos detectados. Los nombres y direcciones no siempre se identifican automáticamente: si prefieres que no se procesen, quítalos antes de subir el archivo.",
            "Proveedor sin entrenamiento: el texto enmascarado se envía a un proveedor externo de inteligencia artificial mediante API cifrada exclusivamente para generar la respuesta. Tus currículums y conversaciones no se utilizan para entrenar modelos públicos ni propios del proveedor.",
            "Los sueldos de referencia provienen de cifras oficiales del INE: la inteligencia artificial no estima ni inventa remuneraciones.",
          ],
        },
        {
          heading: "Creador de currículum en /app",
          body: [
            "En /app/cv puedes construir, editar y exportar tu currículum en 14 plantillas (PDF y Word). Cuando guardas cambios con tu sesión iniciada, el currículum y sus habilidades detectadas se sincronizan en tu cuenta de Supabase para alimentar tu Radar y tu Asistente IA. Opcionalmente puedes mantener una copia local cifrada con AES-GCM en tu navegador.",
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
          heading: "Publicación de ofertas por empleadores",
          body: [
            "Cuando una empresa envía una vacante en /empleos/publicar, registramos el nombre de la empresa, RUT empresarial (validado por módulo 11), correo de contacto corporativo, sitio web, descripción del cargo y señales automáticas anti-estafa.",
            "Para validar el correo enviamos un enlace con un token de un solo uso almacenado como hash SHA-256 con vencimiento de 24 horas, el cual se elimina tras verificar. Conservamos el historial de moderación (estado, fecha y motivo) y los avisos aprobados vencen automáticamente a los 30 días.",
          ],
        },
        {
          heading: "Ingesta de ofertas públicas de empresas",
          body: [
            "MiApoyo.cl también recopila vacantes públicas desde sistemas de selección propios de empresas (ATS abiertos) y APIs públicas con licencia mediante nuestro rastreador identificado como MiApoyoBot/1.0 (información técnica en /bot).",
            "Para estas fuentes de nivel público almacenamos únicamente metadatos del aviso y un extracto de hasta 280 caracteres. Antes de guardar el extracto aplicamos limpieza automática de datos personales (PII): eliminamos teléfonos, RUT, correos electrónicos y nombres de reclutadores detectados en el texto.",
            "Cualquier empresa o responsable puede solicitar el retiro inmediato y bloqueo futuro de su dominio desde /empresas/retirar.",
          ],
        },
        {
          heading: "Asistente de carrera y entrevistas",
          body: [
            "Cada mensaje se procesa mediante un proveedor externo de IA (sin entrenamiento de modelos con tus textos) con enmascarado previo de RUT, correos y teléfonos detectados. Tus conversaciones se guardan en tu cuenta de Supabase únicamente si eliges guardarlas en tu historial, o de forma local cifrada con AES-GCM en tu navegador, y puedes abrirlas o eliminarlas cuando quieras desde /app/asistente.",
          ],
        },
        {
          heading: "Cookies, analítica (GA4) y límites de uso",
          body: [
            "Usamos una cookie técnica firmada (miapoyo_guest) estrictamente necesaria para el funcionamiento de las pruebas sin cuenta y la protección contra abusos. No requiere consentimiento publicitario porque no realiza seguimiento comercial.",
            "Además medimos estadísticas agregadas de navegación (páginas visitadas y clics) con Google Analytics 4 (GA4) únicamente cuando aceptas la analítica. Nunca enviamos a Google Analytics tu CV, tu perfil laboral ni el texto de tus conversaciones.",
            `Para evitar abusos limitamos el uso por conexión usando el prefijo de red IP (/64): hasta ${limits.analysesPerDay} análisis de currículum por día y ${limits.messagesPerHour} mensajes o solicitudes al asistente por hora. Los formularios públicos pueden solicitar verificación anti-bots (Cloudflare Turnstile) cuando esté activa.`,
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
            `Las conversaciones guardadas vencen tras ${retentionMonthsInactive} meses sin actividad. Los tokens de verificación de empleadores caducan en 24 horas y las ofertas publicadas vencen automáticamente a los 30 días. Al eliminar tu cuenta desde /app/perfil, se borran tu perfil, tu currículum sincronizado, tus postulaciones, tus avisos y tus conversaciones de la base de datos activa.`,
          ],
        },
        {
          heading: "Tus derechos (ARCO+)",
          body: [
            rightsContactLine,
            "Desde /app/perfil («Cuenta y datos») puedes descargar en un archivo JSON toda tu información sincronizada y los registros guardados en tu navegador, así como eliminar tu cuenta y datos de forma definitiva.",
          ],
        },
        {
          // Texto legal sujeto a revisión por abogado antes del lanzamiento comercial.
          heading: "Panel de empresas y búsqueda de talento",
          body: [
            "Las empresas verificadas gestionan vacantes, equipos con roles y estadísticas mediante enlaces mágicos a correos corporativos, con registro de auditoría inmutable para el Propietario.",
            "La búsqueda de talento está apagada por defecto para cada persona. Solo quienes marcan explícitamente su consentimiento en /app/perfil aparecen con perfil anónimo (sin nombre, RUT ni contacto). Cada persona puede ver qué empresas consultaron su perfil, aceptar o rechazar solicitudes de contacto con plazo limitado, bloquear empresas o revocar su consentimiento en 1 clic.",
          ],
        },
        {
          heading: "Marco legal",
          body: [
            "Tratamos tus datos conforme a la Ley 19.628 sobre protección de la vida privada vigente en Chile, incorporando en el diseño de MiApoyo los estándares de consentimiento informado, minimización, seguridad, privacidad desde el diseño y derechos ARCO+ introducidos por la Ley 21.719 sobre protección de datos personales.",
          ],
        },
      ]}
    />
  )
}
