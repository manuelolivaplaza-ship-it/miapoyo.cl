import { Suspense } from "react"
import { FacetPageView, filterActiveChileOffers, fitFacetTitle } from "@/components/jobs/facet-page-view"
import { PageHeader } from "@/components/site/page-header"
import { LoadingRows } from "@/components/site/states"
import { getSearchCatalog } from "@/lib/jobs/catalog"
import type { CatalogOffer } from "@/lib/jobs/catalog-model"
import { buildMetadata } from "@/lib/seo"
import { evaluateHysteresisIndexing } from "@/lib/seo/indexing"

export const instant = false

const PATH = "/empleos/practica-profesional"

function filterPracticas(offers: CatalogOffer[]): CatalogOffer[] {
  return filterActiveChileOffers(offers).filter(
    (o) => o.schedule === "practica" || o.contract === "practica",
  )
}

export async function generateMetadata() {
  const catalog = await getSearchCatalog()
  const matching = filterPracticas(catalog.offers)
  const count = matching.length
  const indexing = evaluateHysteresisIndexing({ activeCount: count, threshold: 20 })

  const title =
    count > 0
      ? fitFacetTitle([
          `Prácticas profesionales en Chile (${count} avisos)`,
          `Prácticas profesionales (${count} avisos)`,
          "Prácticas profesionales en Chile",
        ])
      : fitFacetTitle(["Prácticas profesionales en Chile"])

  return buildMetadata({
    title,
    description: `Consulta ${count > 0 ? `${count} prácticas profesionales vigentes` : "prácticas profesionales vigentes"} en Chile, comunas activas y empresas contratando.`,
    path: PATH,
    noindex: !indexing.indexable,
    ogKicker: "Práctica profesional",
  })
}

const DESCRIPTION =
  "Convocatorias vigentes de práctica profesional y técnico-profesional en empresas e instituciones de Chile."

async function PracticaProfesionalContent() {
  const catalog = await getSearchCatalog()
  const matching = filterPracticas(catalog.offers)
  const indexing = evaluateHysteresisIndexing({ activeCount: matching.length, threshold: 20 })

  return (
    <FacetPageView
      omitPageHeader
      title={
        matching.length > 0
          ? `Prácticas profesionales en Chile (${matching.length} avisos)`
          : "Prácticas profesionales en Chile"
      }
      description={DESCRIPTION}
      intro="Reunimos en un solo lugar las prácticas profesionales activas en Chile publicadas por empresas y fuentes autorizadas. Revisa qué comunas concentran más cupos, qué empresas están recibiendo practicantes y la referencia salarial del grupo ocupacional."
      path={PATH}
      crumbLabel="Práctica profesional"
      offers={matching}
      indexable={indexing.indexable}
      searchHref="/empleos?jornada=practica"
      defaultGroupCode="3"
      childFacets={[
        { label: "Empleos sin experiencia", href: "/empleos/sin-experiencia" },
        { label: "Empleos part time", href: "/empleos/part-time" },
        { label: "Empleos remotos en Chile", href: "/empleos/remoto" },
      ]}
      faqs={[
        {
          question: "¿Las prácticas profesionales en Chile incluyen asignación de movilización o colación?",
          answer:
            "Por norma laboral la práctica profesional no constituye contrato de trabajo, pero muchas empresas pagan una asignación mensual para movilización y colación. Revisa el detalle en cada aviso.",
        },
        {
          question: "¿Qué necesito para postular a una práctica profesional?",
          answer:
            "Por lo general las instituciones solicitan certificado de alumno regular o carta de presentación emitida por tu casa de estudios, además de seguro escolar vigente.",
        },
        {
          question: "¿Puedo encontrar prácticas en modalidad remota o híbrida?",
          answer:
            "Sí. Varias empresas ofrecen prácticas híbridas o remotas dentro de Chile; puedes ver la modalidad indicada en cada tarjeta del listado.",
        },
      ]}
    />
  )
}

export default function PracticaProfesionalPage() {
  return (
    <>
      <PageHeader
        title="Prácticas profesionales en Chile"
        description={DESCRIPTION}
        crumbs={[
          { href: "/", label: "Inicio" },
          { href: "/empleos", label: "Empleos" },
        ]}
      />
      <Suspense
        fallback={
          <div className="container-page min-h-[1400px] py-8">
            <LoadingRows rows={6} label="Cargando prácticas profesionales" />
          </div>
        }
      >
        <PracticaProfesionalContent />
      </Suspense>
    </>
  )
}
