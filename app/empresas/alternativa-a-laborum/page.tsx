import {
  buildComparisonMetadata,
  CompetitorComparisonPage,
  type ComparisonPageConfig,
} from "@/components/empresas/competitor-comparison-page"

const CONFIG: ComparisonPageConfig = {
  competitorId: "laborum",
  path: "/empresas/alternativa-a-laborum",
  shortBrand: "Laborum",
  whenCompetitorFits:
    "Conviene si ya tienes una cuenta activa en sus planes pagos (Simple, Destacado, Conecta, Superdestacado o Hunter) o necesitas su base histórica cuando superas las 5 postulaciones iniciales.",
  whenMiApoyoFits:
    "Conviene si quieres publicar gratis sin tope de postulaciones visibles, subir vacantes por Excel/CSV, conectar tu ATS autorizado (Greenhouse, Lever, Ashby, Workable, SmartRecruiters, Teamtailor, BambooHR o Buk) o mostrar referencia salarial INE junto a tus cargos.",
  h2Topics: [
    {
      heading: "Alternativa a Laborum para empresas en Chile",
      body: "Si buscas una alternativa a Laborum sin restricciones para leer los currículums recibidos, MiApoyo.cl entrega acceso completo a las postulaciones directas de tus avisos verificados sin convertir el aviso a pago.",
    },
    {
      heading: "Laborum precio y qué incluye publicar en Laborum gratis",
      body: "Según las páginas públicas de Laborum verificadas el 2026-12-08, su plan gratis permite hasta 3 avisos por mes con 30 días de publicación y revisión de hasta 48 horas, pero muestra los datos personales solo de las primeras 5 postulaciones; los precios exactos de sus planes pagos no figuran publicados en el sitio revisado.",
    },
    {
      heading: "Precio de publicar aviso en Laborum vs MiApoyo empresas",
      body: "En MiApoyo no existen planes pagos ni cobros por postulación recibida: todas las postulaciones directas son visibles desde el panel de empresas desde el primer día.",
    },
  ],
  faqs: [
    {
      question: "¿Cuántas postulaciones puedo ver gratis en MiApoyo frente a Laborum?",
      answer:
        "En MiApoyo puedes ver todas las postulaciones directas de tus avisos gratis. En Laborum, su página pública de plan gratuito indica acceso a las primeras 5 postulaciones y conversión a aviso pago desde la 6.ª.",
    },
    {
      question: "¿Cuántos avisos gratis permite Laborum al mes?",
      answer:
        "Según su página pública de productos gratuitos (verificada el 2026-12-08), Laborum permite hasta 3 avisos gratis por mes con 30 días de duración.",
    },
    {
      question: "¿Puedo conectar mi ATS en MiApoyo?",
      answer:
        "Sí. MiApoyo permite conectar tableros de Greenhouse, Lever, Ashby, Workable, SmartRecruiters, Teamtailor, BambooHR y Buk o usar feeds JSON/XML sin costo.",
    },
  ],
}

export const metadata = buildComparisonMetadata(CONFIG)

export default function AlternativaLaborumPage() {
  return <CompetitorComparisonPage config={CONFIG} />
}
