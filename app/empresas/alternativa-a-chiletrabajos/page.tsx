import {
  buildComparisonMetadata,
  CompetitorComparisonPage,
  type ComparisonPageConfig,
} from "@/components/empresas/competitor-comparison-page"

const CONFIG: ComparisonPageConfig = {
  competitorId: "chiletrabajos",
  path: "/empresas/alternativa-a-chiletrabajos",
  shortBrand: "Chiletrabajos",
  whenCompetitorFits:
    "Conviene si deseas publicar manualmente en un portal tradicional y cotizar aparte servicios de filtrado, email marketing, banners o difusión en redes sociales.",
  whenMiApoyoFits:
    "Conviene si buscas publicar gratis con carga masiva Excel/CSV, sincronización automática de ATS o feeds JSON/XML, roles de equipo y referencia salarial del INE en cada aviso.",
  h2Topics: [
    {
      heading: "Alternativa a Chiletrabajos para empleadores",
      body: "Tanto Chiletrabajos como MiApoyo ofrecen publicación gratuita de vacantes en Chile. MiApoyo suma conexión automática con 8 ATS, feeds JSON/XML, plantillas Excel/CSV con validación previa y estadísticas exportables.",
    },
    {
      heading: "Chiletrabajos empleadores y servicios adicionales",
      body: "De acuerdo con la página de empleadores de Chiletrabajos (verificada el 2026-12-08), la publicación de ofertas es su servicio principal, mientras que filtrado, selección, email marketing, banners y redes sociales se cotizan aparte.",
    },
  ],
  faqs: [
    {
      question: "¿Se puede publicar gratis en Chiletrabajos y en MiApoyo?",
      answer:
        "Sí. Ambos permiten publicar ofertas gratis; MiApoyo agrega además carga masiva por Excel/CSV, conexión gratuita de ATS y referencia salarial del INE junto al cargo.",
    },
    {
      question: "¿Qué diferencia a MiApoyo en transparencia para postulantes?",
      answer:
        "Cada aviso muestra la mediana salarial oficial del INE del grupo ocupacional y pasa por filtros automáticos anti-estafa y verificación de RUT o dominio corporativo.",
    },
  ],
}

export const metadata = buildComparisonMetadata(CONFIG)

export default function AlternativaChiletrabajosPage() {
  return <CompetitorComparisonPage config={CONFIG} />
}
