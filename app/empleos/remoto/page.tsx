import { Suspense } from "react"
import { FacetPageView, filterActiveChileOffers, fitFacetTitle } from "@/components/jobs/facet-page-view"
import { PageHeader } from "@/components/site/page-header"
import { LoadingRows } from "@/components/site/states"
import { getSearchCatalog } from "@/lib/jobs/catalog"
import type { CatalogOffer } from "@/lib/jobs/catalog-model"
import { buildMetadata } from "@/lib/seo"
import { evaluateHysteresisIndexing } from "@/lib/seo/indexing"

export const instant = false

const PATH = "/empleos/remoto"

function filterRemotoChile(offers: CatalogOffer[]): CatalogOffer[] {
  return filterActiveChileOffers(offers).filter((o) => o.modality === "remoto")
}

export async function generateMetadata() {
  const catalog = await getSearchCatalog()
  const matching = filterRemotoChile(catalog.offers)
  const count = matching.length
  const indexing = evaluateHysteresisIndexing({ activeCount: count, threshold: 20 })

  const title =
    count > 0
      ? fitFacetTitle([
          `Empleos remotos en Chile (${count} avisos)`,
          `Empleos remotos (${count} avisos)`,
          "Empleos remotos en Chile",
        ])
      : fitFacetTitle(["Empleos remotos en Chile"])

  return buildMetadata({
    title,
    description: `Explora ${count > 0 ? `${count} ofertas de teletrabajo vigentes` : "ofertas de teletrabajo vigentes"} para trabajar desde Chile, con sueldos publicados y empresas.`,
    path: PATH,
    noindex: !indexing.indexable,
    ogKicker: "Teletrabajo",
  })
}

const DESCRIPTION =
  "Vacantes de teletrabajo vigentes para postular desde Chile, en fuentes autorizadas y publicaciones directas."

async function RemotoContent() {
  const catalog = await getSearchCatalog()
  const matching = filterRemotoChile(catalog.offers)
  const indexing = evaluateHysteresisIndexing({ activeCount: matching.length, threshold: 20 })

  return (
    <FacetPageView
      omitPageHeader
      title={
        matching.length > 0
          ? `Empleos remotos en Chile (${matching.length} avisos)`
          : "Empleos remotos en Chile"
      }
      description={DESCRIPTION}
      intro="Aquí reunimos únicamente ofertas de teletrabajo vigentes con alcance en Chile, excluyendo avisos internacionales fuera del país. Puedes revisar qué empresas están contratando en remoto, qué porcentaje publica sueldo y su referencia oficial INE."
      path={PATH}
      crumbLabel="Remoto"
      offers={matching}
      indexable={indexing.indexable}
      searchHref="/empleos?modalidad=remoto"
      defaultGroupCode="2"
      childFacets={[
        { label: "Empleos part time", href: "/empleos/part-time" },
        { label: "Empleos sin experiencia", href: "/empleos/sin-experiencia" },
        { label: "Prácticas profesionales", href: "/empleos/practica-profesional" },
      ]}
      faqs={[
        {
          question: "¿Qué cubre la ley de teletrabajo en Chile?",
          answer:
            "La Ley 21.220 regula el trabajo a distancia y teletrabajo en Chile, incluyendo el derecho a desconexión de al menos 12 horas continuas y la provisión de equipos y herramientas por parte del empleador.",
        },
        {
          question: "¿Por qué no aparecen aquí ofertas remotas de otros países?",
          answer:
            "Esta página agrupa exclusivamente vacantes vigentes para trabajar desde Chile en fuentes autorizadas y directas. Las ofertas remotas internacionales se mantienen separadas.",
        },
        {
          question: "¿Cómo comparar el sueldo líquido de una oferta remota?",
          answer:
            "Si el aviso informa sueldo bruto en pesos chilenos, puedes usar la calculadora de sueldo líquido de MiApoyo para estimar los descuentos legales de AFP, salud y cesantía.",
        },
      ]}
    />
  )
}

export default function RemotoPage() {
  return (
    <>
      <PageHeader
        title="Empleos remotos en Chile"
        description={DESCRIPTION}
        crumbs={[
          { href: "/", label: "Inicio" },
          { href: "/empleos", label: "Empleos" },
        ]}
      />
      <Suspense
        fallback={
          <div className="container-page min-h-[1400px] py-8">
            <LoadingRows rows={6} label="Cargando empleos remotos en Chile" />
          </div>
        }
      >
        <RemotoContent />
      </Suspense>
    </>
  )
}
