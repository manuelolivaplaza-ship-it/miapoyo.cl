import { Suspense } from "react"
import { FacetPageView, filterActiveChileOffers, fitFacetTitle } from "@/components/jobs/facet-page-view"
import { PageHeader } from "@/components/site/page-header"
import { LoadingRows } from "@/components/site/states"
import { getSearchCatalog } from "@/lib/jobs/catalog"
import type { CatalogOffer } from "@/lib/jobs/catalog-model"
import { buildMetadata } from "@/lib/seo"
import { evaluateHysteresisIndexing } from "@/lib/seo/indexing"

export const instant = false

const PATH = "/empleos/sin-experiencia"

function filterSinExperiencia(offers: CatalogOffer[]): CatalogOffer[] {
  return filterActiveChileOffers(offers).filter(
    (o) => o.noExperience === true || o.firstJob === true || o.minYears === 0 || o.seniority === "inicial",
  )
}

export async function generateMetadata() {
  const catalog = await getSearchCatalog()
  const matching = filterSinExperiencia(catalog.offers)
  const count = matching.length
  const indexing = evaluateHysteresisIndexing({ activeCount: count, threshold: 20 })

  const title =
    count > 0
      ? fitFacetTitle([
          `Empleos sin experiencia en Chile (${count} avisos)`,
          `Empleos sin experiencia (${count} avisos)`,
          "Empleos sin experiencia en Chile",
        ])
      : fitFacetTitle(["Empleos sin experiencia en Chile"])

  return buildMetadata({
    title,
    description: `Revisa ${count > 0 ? `${count} ofertas vigentes` : "ofertas vigentes"} de primer empleo y cargos sin experiencia previa en Chile, con comunas y sueldos de referencia.`,
    path: PATH,
    noindex: !indexing.indexable,
    ogKicker: "Primer empleo",
  })
}

const DESCRIPTION =
  "Ofertas laborales vigentes en Chile para primer empleo, nivel inicial o postulaciones sin experiencia previa."

async function SinExperienciaContent() {
  const catalog = await getSearchCatalog()
  const matching = filterSinExperiencia(catalog.offers)
  const indexing = evaluateHysteresisIndexing({ activeCount: matching.length, threshold: 20 })

  return (
    <FacetPageView
      omitPageHeader
      title={
        matching.length > 0
          ? `Empleos sin experiencia en Chile (${matching.length} avisos)`
          : "Empleos sin experiencia en Chile"
      }
      description={DESCRIPTION}
      intro="Esta selección reúne vacantes activas en Chile que no exigen experiencia laboral previa o están orientadas a un primer empleo. Aquí puedes revisar qué comunas concentran más vacantes, qué porcentaje informa sueldo y cuál es la referencia salarial oficial del INE."
      path={PATH}
      crumbLabel="Sin experiencia"
      offers={matching}
      indexable={indexing.indexable}
      searchHref="/empleos?q=sin+experiencia"
      defaultGroupCode="5"
      childFacets={[
        { label: "Prácticas profesionales", href: "/empleos/practica-profesional" },
        { label: "Empleos part time", href: "/empleos/part-time" },
        { label: "Empleos remotos en Chile", href: "/empleos/remoto" },
      ]}
      faqs={[
        {
          question: "¿Qué avisos aparecen en empleos sin experiencia en Chile?",
          answer:
            "Se incluyen ofertas vigentes en Chile marcadas como primer empleo, sin experiencia previa, nivel inicial o con cero años mínimos exigidos en fuentes autorizadas y publicaciones directas.",
        },
        {
          question: "¿Cuánto se paga en un primer empleo en Chile?",
          answer:
            "Depende del cargo, jornada y comuna. Cuando hay al menos cinco avisos con sueldo mensual en CLP publicado mostramos el rango observado, además de la mediana oficial del INE como referencia independiente.",
        },
        {
          question: "¿Cómo postular si todavía no tengo experiencia laboral?",
          answer:
            "Destaca prácticas, ayudantías, proyectos académicos o trabajos de temporada en tu currículum. Puedes armar una versión ordenada gratis en la herramienta de CV de MiApoyo.",
        },
      ]}
    />
  )
}

export default function SinExperienciaPage() {
  return (
    <>
      <PageHeader
        title="Empleos sin experiencia en Chile"
        description={DESCRIPTION}
        crumbs={[
          { href: "/", label: "Inicio" },
          { href: "/empleos", label: "Empleos" },
        ]}
      />
      <Suspense
        fallback={
          <div className="container-page min-h-[1400px] py-8">
            <LoadingRows rows={6} label="Cargando empleos sin experiencia" />
          </div>
        }
      >
        <SinExperienciaContent />
      </Suspense>
    </>
  )
}
