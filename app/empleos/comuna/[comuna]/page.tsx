import { notFound } from "next/navigation"
import { Suspense } from "react"
import {
  FacetPageView,
  filterActiveChileOffers,
  fitFacetTitle,
  formatComunaLabel,
} from "@/components/jobs/facet-page-view"
import { LoadingRows } from "@/components/site/states"
import { getSearchCatalog } from "@/lib/jobs/catalog"
import type { CatalogOffer } from "@/lib/jobs/catalog-model"
import { slugifyCompany } from "@/lib/jobs/catalog-normalize"
import { buildMetadata } from "@/lib/seo"
import { comunaNameBySlug, isKnownComunaSlug } from "@/lib/seo/facet-labels"
import { evaluateAndPersistFacetHysteresis } from "@/lib/seo/hysteresis-store"
import { computeEmployerConcentration, deindexThresholdForFacet, INDEXING_THRESHOLDS } from "@/lib/seo/indexing"

type Props = { params: Promise<{ comuna: string }> }

export const instant = false

function filterComunaOffers(offers: CatalogOffer[], comunaSlug: string): CatalogOffer[] {
  return filterActiveChileOffers(offers).filter(
    (o) => Boolean(o.comuna && slugifyCompany(o.comuna) === comunaSlug),
  )
}

export async function generateMetadata({ params }: Props) {
  const { comuna } = await params
  const rawComuna = decodeURIComponent(comuna)
  const comunaSlug = slugifyCompany(rawComuna) ?? rawComuna.toLowerCase()
  const catalog = await getSearchCatalog()
  const matching = filterComunaOffers(catalog.offers, comunaSlug)
  const count = matching.length
  const comunaLabel = comunaNameBySlug(comunaSlug) ?? matching[0]?.comuna ?? formatComunaLabel(comunaSlug)
  const { topShare } = computeEmployerConcentration(matching)
  const indexable = await evaluateAndPersistFacetHysteresis({
    path: `/empleos/comuna/${encodeURIComponent(comunaSlug)}`,
    activeCount: count,
    threshold: INDEXING_THRESHOLDS.minOffersComunaFacet,
    deindexThreshold: deindexThresholdForFacet("comuna"),
    topEmployerShare: topShare,
  })

  const title =
    count > 0
      ? fitFacetTitle([
          `Empleos en ${comunaLabel} (${count} avisos)`,
          `Empleos en ${comunaLabel} (${count})`,
          `Empleos en ${comunaLabel}`,
        ])
      : fitFacetTitle([`Empleos en ${comunaLabel}`])

  return buildMetadata({
    title,
    description: `Consulta ${count > 0 ? `${count} avisos de empleo vigentes` : "avisos de empleo vigentes"} en la comuna de ${comunaLabel}, empresas contratando y sueldos de referencia.`,
    path: `/empleos/comuna/${encodeURIComponent(comunaSlug)}`,
    noindex: !indexable,
    ogKicker: "Empleos por comuna",
  })
}

async function ComunaFacetContent({ params }: Props) {
  const { comuna } = await params
  const rawComuna = decodeURIComponent(comuna)
  const comunaSlug = slugifyCompany(rawComuna) ?? rawComuna.toLowerCase()
  const catalog = await getSearchCatalog()
  const matching = filterComunaOffers(catalog.offers, comunaSlug)
  if (!isKnownComunaSlug(comunaSlug) && matching.length === 0) notFound()
  const comunaLabel = comunaNameBySlug(comunaSlug) ?? matching[0]?.comuna ?? formatComunaLabel(comunaSlug)
  const path = `/empleos/comuna/${encodeURIComponent(comunaSlug)}`
  const { topShare } = computeEmployerConcentration(matching)
  const indexable = await evaluateAndPersistFacetHysteresis({
    path,
    activeCount: matching.length,
    threshold: INDEXING_THRESHOLDS.minOffersComunaFacet,
    deindexThreshold: deindexThresholdForFacet("comuna"),
    topEmployerShare: topShare,
  })

  return (
    <FacetPageView
      title={
        matching.length > 0
          ? `Empleos en ${comunaLabel} (${matching.length} avisos)`
          : `Empleos en ${comunaLabel}`
      }
      description={`Ofertas laborales vigentes en la comuna de ${comunaLabel}, empresas contratando y referencia salarial oficial.`}
      intro={`Revisa las vacantes vigentes ubicadas en ${comunaLabel}, qué empresas están contratando en la comuna, el porcentaje de avisos con sueldo publicado y la referencia oficial del INE para el grupo ocupacional más frecuente.`}
      path={path}
      crumbLabel={comunaLabel}
      offers={matching}
      indexable={indexable}
      searchHref={`/empleos?comuna=${encodeURIComponent(comunaLabel)}`}
      defaultGroupCode="4"
      childFacets={[
        { label: "Empleos part time", href: "/empleos/part-time" },
        { label: "Empleos sin experiencia", href: "/empleos/sin-experiencia" },
        { label: "Empleos remotos en Chile", href: "/empleos/remoto" },
      ]}
      faqs={[
        {
          question: `¿Cómo se filtran los empleos en ${comunaLabel}?`,
          answer: `Incluimos avisos vigentes en Chile cuya ubicación declara la comuna de ${comunaLabel} en fuentes autorizadas y publicaciones directas, excluyendo ofertas cerradas o remotas internacionales.`,
        },
        {
          question: `¿Cuándo se indexa la página de empleos en ${comunaLabel}?`,
          answer: `La página se abre a indexación en buscadores cuando reúne al menos ${INDEXING_THRESHOLDS.minOffersComunaFacet} avisos vigentes en la comuna y mantiene una ventana de histéresis de ${INDEXING_THRESHOLDS.hysteresisDays} días.`,
        },
        {
          question: "¿Puedo comparar el sueldo de estos avisos con datos oficiales?",
          answer:
            "Sí. Junto con los sueldos declarados por las empresas, mostramos la mediana oficial del INE claramente etiquetada como referencia independiente.",
        },
      ]}
    />
  )
}

export default function ComunaFacetPage({ params }: Props) {
  return (
    <Suspense
      fallback={
        <div className="min-h-[100svh]">
          <LoadingRows rows={6} label="Cargando empleos por comuna" />
        </div>
      }
    >
      <ComunaFacetContent params={params} />
    </Suspense>
  )
}
