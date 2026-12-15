import Link from "next/link"
import { notFound, permanentRedirect } from "next/navigation"
import { Suspense } from "react"
import { CompanyLogo } from "@/components/jobs/company-logo"
import { OtherPortalsBlock } from "@/components/jobs/other-portals-block"
import { JsonLd } from "@/components/site/json-ld"
import { PageHeader } from "@/components/site/page-header"
import { getCargo, getRegion } from "@/lib/data/official"
import { getSearchCatalog } from "@/lib/jobs/catalog"
import type { CatalogOffer } from "@/lib/jobs/catalog-model"
import { salaryLabel, slugifyCompany } from "@/lib/jobs/catalog-normalize"
import { modalityLabels } from "@/lib/jobs/types"
import { breadcrumbSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"
import { comunaNameBySlug, fullRegionName } from "@/lib/seo/facet-labels"
import { evaluateAndPersistFacetHysteresis } from "@/lib/seo/hysteresis-store"
import { computeEmployerConcentration, deindexThresholdForFacet, INDEXING_THRESHOLDS } from "@/lib/seo/indexing"
import { siteConfig } from "@/lib/site"

type Props = { params: Promise<{ cargo: string; region: string; comuna: string }> }

export const instant = false

function regionAlias(value: string) {
  return value === "santiago" ? "metropolitana" : value
}

function formatComunaFallback(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ")
}

function fitFacetTitle(options: string[]): string {
  const ok = options.find((t) => t.length <= 50)
  if (ok) return ok
  const last = options[options.length - 1]
  if (last.length <= 50) return last
  const slice = last.slice(0, 50)
  const lastSpace = slice.lastIndexOf(" ")
  return (lastSpace > 18 ? slice.slice(0, lastSpace) : slice).replace(/[ ,.:]+$/, "")
}

function filterComunaOffers(
  offers: CatalogOffer[],
  cargoSlug: string,
  regionSlug: string,
  comunaSlug: string,
): CatalogOffer[] {
  return offers.filter(
    (o) =>
      o.availability !== "closed" &&
      o.source.id !== "jobicy" &&
      !o.isInternationalRemote &&
      o.cargoSlug === cargoSlug &&
      o.regionSlug === regionSlug &&
      o.comuna &&
      slugifyCompany(o.comuna) === comunaSlug,
  )
}

export async function generateMetadata({ params }: Props) {
  const { cargo, region, comuna } = await params
  const selected = regionAlias(region)
  const occupation = getCargo(cargo)
  const location = getRegion(selected)
  if (!occupation || !location) return { title: "Empleos por comuna", robots: { index: false, follow: true } }

  const catalog = await getSearchCatalog()
  const matching = filterComunaOffers(catalog.offers, cargo, selected, comuna)
  const count = matching.length
  const regionLabel = fullRegionName(selected)
  const comunaLabel = comunaNameBySlug(comuna) ?? matching[0]?.comuna ?? formatComunaFallback(comuna)
  const { topShare } = computeEmployerConcentration(matching)
  const indexable = await evaluateAndPersistFacetHysteresis({
    path: `/empleos/${cargo}/${selected}/${comuna}`,
    activeCount: count,
    threshold: INDEXING_THRESHOLDS.minOffersComunaFacet,
    deindexThreshold: deindexThresholdForFacet("comuna"),
    topEmployerShare: topShare,
  })

  const title =
    count > 0
      ? fitFacetTitle([
          `${count} ${occupation.name} en ${comunaLabel}`,
          `${count} ofertas en ${comunaLabel}`,
          `${occupation.name} en ${comunaLabel}`,
        ])
      : fitFacetTitle([
          `${occupation.name} en ${comunaLabel}`,
          `Empleos en ${comunaLabel}`,
        ])

  return buildMetadata({
    title,
    description: `Consulta ${count > 0 ? `${count} ofertas laborales vigentes` : "ofertas laborales"} de ${occupation.name} en ${comunaLabel}, ${regionLabel}.`,
    path: `/empleos/${cargo}/${selected}/${comuna}`,
    noindex: !indexable,
    ogKicker: "Empleos por comuna",
  })
}

async function ComunaOffersContent({ params }: Props) {
  const { cargo, region, comuna } = await params
  const selected = regionAlias(region)
  const occupation = getCargo(cargo)
  const location = getRegion(selected)
  if (!occupation || !location) notFound()
  if (region !== selected) permanentRedirect(`/empleos/${cargo}/${selected}/${comuna}`)

  const catalog = await getSearchCatalog()
  const matching = filterComunaOffers(catalog.offers, cargo, selected, comuna)
  const listed = matching.slice(0, 20)
  const regionLabel = fullRegionName(selected)
  const comunaLabel = comunaNameBySlug(comuna) ?? matching[0]?.comuna ?? formatComunaFallback(comuna)
  const path = `/empleos/${cargo}/${selected}/${comuna}`

  const collectionLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `Empleos de ${occupation.name} en ${comunaLabel}`,
    description: `Ofertas laborales vigentes de ${occupation.name} en ${comunaLabel}, ${regionLabel}.`,
    url: `${siteConfig.url}${path}`,
    inLanguage: "es-CL",
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: listed.length,
      itemListElement: listed.map((offer, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: offer.title,
        url: `${siteConfig.url}/empleos/aviso/${encodeURIComponent(offer.id)}`,
      })),
    },
  }

  return (
    <>
      <JsonLd
        data={[
          collectionLd,
          breadcrumbSchema([
            { name: "Inicio", path: "/" },
            { name: "Empleos", path: "/empleos" },
            { name: occupation.name, path: `/empleos/${cargo}` },
            { name: regionLabel, path: `/empleos/${cargo}/${selected}` },
            { name: comunaLabel, path },
          ]),
        ]}
      />
      <PageHeader
        title={
          matching.length > 0
            ? `${matching.length} ofertas de ${occupation.name} en ${comunaLabel}`
            : `Ofertas de ${occupation.name} en ${comunaLabel}`
        }
        description={`Avisos vigentes en fuentes autorizadas para ${comunaLabel}, ${regionLabel}.`}
        crumbs={[
          { href: "/", label: "Inicio" },
          { href: "/empleos", label: "Empleos" },
          { href: `/empleos/${cargo}`, label: occupation.name },
          { href: `/empleos/${cargo}/${selected}`, label: regionLabel },
        ]}
      />

      <div className="container-page space-y-10 py-8">
        {listed.length > 0 ? (
          <section aria-labelledby="listado-comuna" className="space-y-4">
            <h2 id="listado-comuna" className="text-xl font-semibold">
              Avisos vigentes ({matching.length})
            </h2>
            <ul className="divide-y rounded-2xl border">
              {listed.map((offer) => {
                const salaryText = salaryLabel(offer.salary)
                return (
                  <li key={offer.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3">
                      <CompanyLogo
                        name={offer.company?.trim() || offer.source.name}
                        logoUrl={offer.companyLogoUrl}
                        logoUrl192={offer.companyLogoUrl192}
                        size="sm"
                        className="mt-0.5"
                      />
                      <div className="min-w-0 space-y-1">
                        <Link
                          href={`/empleos/aviso/${encodeURIComponent(offer.id)}`}
                          className="inline-flex min-h-7 items-center text-base font-medium underline-offset-4 hover:underline"
                        >
                          {offer.title}
                        </Link>
                        <p className="text-sm text-muted-foreground">
                          {offer.company || "Empresa reservada"}
                          {offer.modality ? ` · ${modalityLabels[offer.modality]}` : ""}
                          {salaryText ? ` · ${salaryText}` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span>Publicado: {offer.datePosted}</span>
                      <span>{offer.source.name}</span>
                    </div>
                  </li>
                )
              })}
            </ul>
          </section>
        ) : (
          <section className="max-w-2xl rounded-2xl border p-6">
            <p className="text-sm leading-relaxed text-muted-foreground">
              Actualmente no hay suficientes avisos vigentes de {occupation.name} en {comunaLabel} para indexar esta
              comuna. El umbral mínimo es de {INDEXING_THRESHOLDS.minOffersComunaFacet} ofertas activas.
            </p>
            <p className="mt-3 text-sm text-muted-foreground">
              Revisa las ofertas en{" "}
              <Link
                href={`/empleos/${cargo}/${selected}`}
                className="font-medium text-foreground underline underline-offset-4"
              >
                toda la región ({regionLabel})
              </Link>{" "}
              o explora el{" "}
              <Link href="/empleos" className="font-medium text-foreground underline underline-offset-4">
                buscador general de empleos
              </Link>
              .
            </p>
          </section>
        )}

        <section aria-labelledby="recursos-comuna" className="space-y-4 border-t pt-8">
          <h2 id="recursos-comuna" className="text-lg font-semibold">
            Recursos relacionados
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Link href={`/sueldos/${cargo}`} className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Sueldo de {occupation.name}</p>
              <p className="mt-1 text-xs text-muted-foreground">Mediana y percentiles oficiales en Chile.</p>
            </Link>
            <Link href="/sueldos" className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Sueldos por cargo</p>
              <p className="mt-1 text-xs text-muted-foreground">Comparativa nacional y regional.</p>
            </Link>
            <Link href={`/empleos/${cargo}/${selected}`} className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">{occupation.name} en {regionLabel}</p>
              <p className="mt-1 text-xs text-muted-foreground">Todas las comunas de la región.</p>
            </Link>
            <Link href={`/empleos/region/${selected}`} className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Empleos en {regionLabel}</p>
              <p className="mt-1 text-xs text-muted-foreground">Otros cargos en la región.</p>
            </Link>
            <Link href="/herramientas/calculadora-sueldo-liquido" className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Calculadora sueldo líquido</p>
              <p className="mt-1 text-xs text-muted-foreground">Estima descuentos legales y líquido mensual.</p>
            </Link>
            <Link href="/herramientas" className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Herramientas laborales</p>
              <p className="mt-1 text-xs text-muted-foreground">Finiquito, horas extra y gratificación.</p>
            </Link>
            <Link href="/guias/como-hacer-un-curriculum" className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Cómo hacer un currículum</p>
              <p className="mt-1 text-xs text-muted-foreground">Recomendaciones para postular en Chile.</p>
            </Link>
            <Link href="/guias" className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Guías laborales</p>
              <p className="mt-1 text-xs text-muted-foreground">Entrevistas, contratos y finiquito.</p>
            </Link>
          </div>
          <div className="flex flex-wrap gap-4 pt-2 text-sm text-muted-foreground">
            <Link href="/empleos" className="underline underline-offset-4 hover:text-foreground">
              Buscador de empleos
            </Link>
            <Link href="/curriculum" className="underline underline-offset-4 hover:text-foreground">
              Crear currículum
            </Link>
            <Link href="/alertas" className="underline underline-offset-4 hover:text-foreground">
              Alertas de empleo
            </Link>
          </div>
        </section>
        <OtherPortalsBlock
          cargo={occupation.name}
          cargoSlug={cargo}
          ciudad={comunaLabel}
          regionSlug={selected}
          pagina={path}
        />
      </div>
    </>
  )
}

export default function ComunaOffersPage({ params }: Props) {
  return (
    <Suspense
      fallback={
        <div className="min-h-[100svh]">
          <p className="container-page py-8 text-sm text-muted-foreground" role="status">
            Cargando ofertas de la comuna…
          </p>
        </div>
      }
    >
      <ComunaOffersContent params={params} />
    </Suspense>
  )
}
