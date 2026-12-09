import {
  buildComparisonMetadata,
  CompetitorComparisonPage,
  type ComparisonPageConfig,
} from "@/components/empresas/competitor-comparison-page"

const CONFIG: ComparisonPageConfig = {
  competitorId: "trabajando",
  path: "/empresas/alternativa-a-trabajando",
  shortBrand: "Trabajando",
  whenCompetitorFits:
    "Conviene si tu organización requiere contratar planes corporativos en UF (35 a 250 UF + IVA) con portal marca blanca o servicios comerciales asociados.",
  whenMiApoyoFits:
    "Conviene si necesitas publicar ofertas de empleo gratis sin pagar por Webpay ni contratar planes corporativos en UF, con verificación de RUT y conexión directa a tu ATS.",
  h2Topics: [
    {
      heading: "Alternativa a Trabajando.com para publicar gratis",
      body: "A diferencia de Trabajando.com, donde publicar una oferta requiere comprar un servicio de publicación por Webpay o contratar un plan corporativo, en MiApoyo.cl la publicación directa y la carga por Excel son gratuitas.",
    },
    {
      heading: "Trabajando empresas y precio publicar en Trabajando",
      body: "Según las páginas públicas de Trabajando.com verificadas el 2026-12-08, sus planes corporativos se comercializan en tramos de 35, 50, 100, 150 y 250 UF + IVA según el tamaño de la empresa.",
    },
    {
      heading: "Cómo publicar aviso sin costo en Chile",
      body: "En MiApoyo validas tu empresa una sola vez con RUT chileno o correo corporativo y puedes publicar directamente, cargar archivos .xlsx/.csv o conectar tu ATS sin pago previo.",
    },
  ],
  faqs: [
    {
      question: "¿Trabajando.com tiene publicación gratuita?",
      answer:
        "Según su centro de ayuda verificado el 2026-12-08, para publicar una oferta en Trabajando.com es necesario comprar un servicio de publicación por Webpay o contar con un plan corporativo.",
    },
    {
      question: "¿Cuánto cuestan los planes corporativos de Trabajando.com?",
      answer:
        "En su página pública de planes corporativos (verificada el 2026-12-08) figuran planes de 35, 50, 100, 150 y 250 UF + IVA según el tamaño de la empresa.",
    },
    {
      question: "¿MiApoyo cobra por conectar Buk, Greenhouse o Lever?",
      answer:
        "No. Tanto la publicación manual como la carga masiva y la conexión de ATS autorizados son gratuitas en MiApoyo.cl.",
    },
  ],
}

export const metadata = buildComparisonMetadata(CONFIG)

export default function AlternativaTrabajandoPage() {
  return <CompetitorComparisonPage config={CONFIG} />
}
