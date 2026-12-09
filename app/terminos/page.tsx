import { LegalPage } from "@/components/site/legal-page"
import iaConfig from "@/data/config/ia.json"
import { buildMetadata } from "@/lib/seo"

export const metadata = buildMetadata({
  title: "Términos de uso",
  description: "Condiciones para usar MiApoyo: qué ofrece el servicio, qué no garantiza y cuáles son tus responsabilidades.",
  path: "/terminos",
})

const { limits } = iaConfig

export default function TerminosPage() {
  return (
    <LegalPage
      title="Términos de uso"
      updated="3 de diciembre de 2026"
      sections={[
        {
          heading: "El servicio",
          body: [
            "MiApoyo te ayuda a buscar empleo y a entender el mercado laboral chileno. Es gratuito. No somos una agencia de empleo ni postulamos en tu nombre.",
          ],
        },
        {
          heading: "Ofertas de terceros",
          body: [
            "Las ofertas se publican en sitios de terceros. No garantizamos que sigan vigentes ni respondemos por el proceso de selección de cada empresa.",
            "Cuando mostramos vacantes públicas recopiladas desde sistemas de selección de empresas o APIs públicas licenciadas mediante MiApoyoBot/1.0 (/bot), solo almacenamos metadatos y un extracto de hasta 280 caracteres sin datos personales de contacto (PII), enlazando siempre al sitio original para postular. Si una empresa desea retirar sus avisos, puede solicitar el retiro inmediato en /empresas/retirar.",
          ],
        },
        {
          heading: "Asistente y análisis de CV",
          body: [
            "El asistente y el análisis de currículum usan inteligencia artificial. Sus respuestas son orientaciones generadas automáticamente y pueden contener errores. Revisa siempre las fuentes que citan.",
            "No reemplazan asesoría legal, financiera ni de salud. En temas como finiquito o despido, consulta en la Inspección del Trabajo o con un abogado.",
            "El análisis de CV no mide ni predice lo que hará un sistema de selección ni garantiza que te llamen a una entrevista.",
          ],
        },
        {
          heading: "Qué subes y qué haces con los resultados",
          body: [
            "Sube solo tu propio currículum, o uno de una persona que te autorizó. Al usar el analizador aceptas que el texto, sin RUT, correos ni teléfonos, se envíe al proveedor de IA para analizarlo, como explica la política de privacidad.",
            "No subas contenido ilegal ni intentes alterar el funcionamiento del análisis, por ejemplo con instrucciones escondidas en el documento. Esas instrucciones se ignoran.",
          ],
        },
        {
          heading: "Límites de uso",
          body: [
            `Para cuidar el servicio, el uso gratuito tiene límites por conexión: ${limits.analysesPerDay} análisis de CV por día y ${limits.messagesPerHour} mensajes al asistente por hora. Podemos cambiarlos o bloquear usos abusivos o automatizados.`,
          ],
        },
        {
          heading: "Tu cuenta",
          body: [
            "Eres responsable de la información que subes y de mantener tu contraseña en reserva. Si guardas una conversación, puedes consultarla o eliminarla desde el historial. Puedes exportar tus datos o eliminar tu cuenta desde tu panel.",
          ],
        },
        {
          id: "empleadores",
          heading: "Publicación de empleos para empleadores",
          body: [
            "La publicación directa de vacantes en MiApoyo.cl es gratuita para empleadores en Chile y gratuita para quienes postulan. Está estrictamente prohibido cobrar o exigir pagos, depósitos, transferencias o compra de materiales a las personas postulantes.",
            "Al enviar un aviso declaras que representas legítimamente a la empresa indicada, que la vacante es real y vigente, y que la URL de postulación (HTTPS) pertenece al sitio oficial o sistema de selección de la empresa. Solicitamos verificación de correo electrónico y validación de RUT chileno o dominio corporativo.",
            "Están prohibidos los avisos engañosos o ilegales: estafas, solicitud de claves bancarias o ClaveÚnica, esquemas piramidales o trabajos sin remuneración, discriminación arbitraria conforme al Código del Trabajo chileno, y sueldos falsos o inferiores al mínimo legal en jornada completa.",
            "MiApoyo.cl aplica filtros automáticos anti-estafa y moderación previa antes de publicar. Nos reservamos el derecho de rechazar, solicitar cambios o retirar cualquier aviso sin aviso previo si detectamos incumplimientos o reportes fundados.",
            "Los avisos aprobados vencen automáticamente a los 30 días desde su publicación, salvo que se cierren antes. MiApoyo.cl es una plataforma informativa gratuita: no intermedia contratos laborales ni garantiza cantidad de postulantes ni contratación.",
            "Para carga masiva por Excel (.xlsx) o CSV, feeds JSON/XML y roles internos (Propietario, Administrador, Reclutador, Lector), el empleador es responsable de la veracidad y vigencia de cada registro, de contar con derechos sobre el feed declarado y de usar los datos de postulantes y solicitudes de talento únicamente para procesos reales de selección.",
          ],
        },
        {
          heading: "Enlaces a ProgramBI",
          body: [
            "Algunas páginas enlazan a cursos de ProgramBI. Su contratación se rige por las condiciones de ProgramBI. Los cursos que sugerimos están relacionados con el cargo, no son una promesa de empleo.",
          ],
        },
      ]}
    />
  )
}
