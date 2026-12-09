import {
  buildComparisonMetadata,
  CompetitorComparisonPage,
  type ComparisonPageConfig,
} from "@/components/empresas/competitor-comparison-page"

const CONFIG: ComparisonPageConfig = {
  competitorId: "computrabajo",
  path: "/empresas/alternativa-a-computrabajo",
  shortBrand: "Computrabajo",
  whenCompetitorFits:
    "Conviene si tu empresa ya opera con packs de ofertas o membresías contratadas (Essential, Pro o Premium) y solo necesita revisar un máximo acotado de candidatos en avisos puntuales.",
  whenMiApoyoFits:
    "Conviene si buscas publicar gratis en Chile sin tope de 10 CV visibles, sin cambios discrecionales en la disponibilidad gratuita, con carga masiva Excel/CSV y conexión nativa de ATS.",
  h2Topics: [
    {
      heading: "Alternativa a Computrabajo para empresas en Chile",
      body: "MiApoyo.cl funciona como alternativa gratuita a Computrabajo para empleadores verificados que necesitan publicar cargos, recibir todas las postulaciones sin límite y gestionarlas en un panel con roles.",
    },
    {
      heading: "Publicar en Computrabajo gratis y qué contempla Computrabajo empresa",
      body: "De acuerdo con la información pública verificada el 2026-12-08, Computrabajo permite publicar gratis con funciones limitadas (se visualizan 10 CV de los postulados) y sus condiciones legales señalan que el número de ofertas sin costo queda a criterio del portal.",
    },
    {
      heading: "Computrabajo precio frente a MiApoyo.cl",
      body: "Computrabajo comercializa packs (Essential, Pro, Premium) y membresías cuyo precio específico para Chile no se publica en las páginas revisadas. MiApoyo mantiene gratuita la publicación directa y la conexión de ATS.",
    },
  ],
  faqs: [
    {
      question: "¿Cuántos CV se ven gratis en Computrabajo?",
      answer:
        "Según su blog para empresas verificado el 2026-12-08, la opción gratuita permite visualizar solo 10 CV de las personas postuladas.",
    },
    {
      question: "¿En MiApoyo hay límite de CV visibles?",
      answer:
        "No. En MiApoyo todas las postulaciones recibidas en tus avisos directos se muestran sin costo adicional.",
    },
    {
      question: "¿Puedo subir vacantes por Excel en MiApoyo?",
      answer:
        "Sí. El panel de empresas incluye plantilla descargable en .xlsx y .csv con validación previa y opción de deshacer lotes durante 24 horas.",
    },
  ],
}

export const metadata = buildComparisonMetadata(CONFIG)

export default function AlternativaComputrabajoPage() {
  return <CompetitorComparisonPage config={CONFIG} />
}
