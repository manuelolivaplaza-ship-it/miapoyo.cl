import { Suspense } from "react"
import { FacetPageView, filterActiveChileOffers, fitFacetTitle } from "@/components/jobs/facet-page-view"
import { PageHeader } from "@/components/site/page-header"
import { LoadingRows } from "@/components/site/states"
import { getSearchCatalog } from "@/lib/jobs/catalog"
import type { CatalogOffer } from "@/lib/jobs/catalog-model"
import { buildMetadata } from "@/lib/seo"
import { evaluateHysteresisIndexing } from "@/lib/seo/indexing"

export const instant = false

const PATH = "/empleos/part-time"

function filterPartTime(offers: CatalogOffer[]): CatalogOffer[] {
  return filterActiveChileOffers(offers).filter((o) => o.schedule === "parcial")
}

export async function generateMetadata() {
  const catalog = await getSearchCatalog()
  const matching = filterPartTime(catalog.offers)
  const count = matching.length
  const indexing = evaluateHysteresisIndexing({ activeCount: count, threshold: 20 })

  const title =
    count > 0
      ? fitFacetTitle([
          `Empleos part time en Chile (${count} avisos)`,
          `Empleos part time (${count} avisos)`,
          "Empleos part time en Chile",
        ])
      : fitFacetTitle(["Empleos part time en Chile"])

  return buildMetadata({
    title,
    description: `Explora ${count > 0 ? `${count} avisos part time vigentes` : "avisos part time vigentes"} en Chile, comunas con más demanda y referencia salarial oficial.`,
    path: PATH,
    noindex: !indexing.indexable,
    ogKicker: "Jornada parcial",
  })
}

const DESCRIPTION =
  "Ofertas laborales de jornada parcial vigentes en Chile, con comunas activas, empresas y referencia salarial."

async function PartTimeContent() {
  const catalog = await getSearchCatalog()
  const matching = filterPartTime(catalog.offers)
  const indexing = evaluateHysteresisIndexing({ activeCount: matching.length, threshold: 20 })

  return (
    <FacetPageView
      omitPageHeader
      title={
        matching.length > 0
          ? `Empleos part time en Chile (${matching.length} avisos)`
          : "Empleos part time en Chile"
      }
      description={DESCRIPTION}
      intro="Las vacantes part time o de jornada parcial permiten compatibilizar trabajo con estudios o responsabilidades familiares. Revisa aquí los avisos vigentes en Chile, las comunas con mayor oferta y la proporción de avisos con sueldo publicado."
      path={PATH}
      crumbLabel="Part time"
      offers={matching}
      indexable={indexing.indexable}
      searchHref="/empleos?jornada=parcial"
      defaultGroupCode="5"
      childFacets={[
        { label: "Empleos sin experiencia", href: "/empleos/sin-experiencia" },
        { label: "Prácticas profesionales", href: "/empleos/practica-profesional" },
        { label: "Empleos remotos en Chile", href: "/empleos/remoto" },
      ]}
      faqs={[
        {
          question: "¿Cuántas horas tiene un trabajo part time en Chile?",
          answer:
            "En Chile la jornada parcial corresponde a una jornada no superior a dos tercios de la jornada ordinaria semanal vigente. Los avisos detallan las horas semanales o días de turno.",
        },
        {
          question: "¿Los empleos part time tienen contrato y cotizaciones?",
          answer:
            "Sí. Un trabajador con contrato de jornada parcial tiene derecho a cotizaciones previsionales, salud, seguro de cesantía y feriado proporcional igual que en jornada completa.",
        },
        {
          question: "¿Qué comunas concentran más ofertas part time?",
          answer:
            "Las comunas con mayor comercio, servicios y gastronomía suelen liderar la oferta. En el bloque superior puedes ver las comunas con más avisos activos hoy.",
        },
      ]}
    />
  )
}

export default function PartTimePage() {
  return (
    <>
      <PageHeader
        title="Empleos part time en Chile"
        description={DESCRIPTION}
        crumbs={[
          { href: "/", label: "Inicio" },
          { href: "/empleos", label: "Empleos" },
        ]}
      />
      <Suspense
        fallback={
          <div className="container-page min-h-[1400px] py-8">
            <LoadingRows rows={6} label="Cargando empleos part time" />
          </div>
        }
      >
        <PartTimeContent />
      </Suspense>
    </>
  )
}
