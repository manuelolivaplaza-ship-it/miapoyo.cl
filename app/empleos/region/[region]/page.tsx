import Link from "next/link"
import { notFound, permanentRedirect } from "next/navigation"
import { Suspense } from "react"
import { CompanyLogo } from "@/components/jobs/company-logo"
import { OtherPortalsBlock } from "@/components/jobs/other-portals-block"
import { JsonLd } from "@/components/site/json-ld"
import { PageHeader } from "@/components/site/page-header"
import { cargos, getRegion, regions } from "@/lib/data/official"
import { getSearchCatalog } from "@/lib/jobs/catalog"
import type { CatalogOffer } from "@/lib/jobs/catalog-model"
import { salaryLabel } from "@/lib/jobs/catalog-normalize"
import { modalityLabels } from "@/lib/jobs/types"
import { breadcrumbSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"
import { fullRegionName } from "@/lib/seo/facet-labels"
import { evaluateAndPersistFacetHysteresis } from "@/lib/seo/hysteresis-store"
import { computeEmployerConcentration, deindexThresholdForFacet, INDEXING_THRESHOLDS } from "@/lib/seo/indexing"
import { siteConfig } from "@/lib/site"

type Props = { params: Promise<{ region: string }> }

export const instant = false

function regionAlias(value: string) {
  return value === "santiago" ? "metropolitana" : value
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

function filterRegionOffers(offers: CatalogOffer[], regionSlug: string): CatalogOffer[] {
  return offers.filter(
    (o) =>
      o.availability !== "closed" &&
      o.source.id !== "jobicy" &&
      !o.isInternationalRemote &&
      o.regionSlug === regionSlug,
  )
}

export async function generateMetadata({ params }: Props) {
  const { region } = await params
  const selected = regionAlias(region)
  const location = getRegion(selected)
  if (!location) return { title: "Empleos por región", robots: { index: false, follow: true } }

  const catalog = await getSearchCatalog()
  const matching = filterRegionOffers(catalog.offers, selected)
  const count = matching.length
  const regionLabel = fullRegionName(selected)
  const { topShare } = computeEmployerConcentration(matching)
  const indexable = await evaluateAndPersistFacetHysteresis({
    path: `/empleos/region/${selected}`,
    activeCount: count,
    threshold: INDEXING_THRESHOLDS.minOffersRegionFacet,
    deindexThreshold: deindexThresholdForFacet("region"),
    topEmployerShare: topShare,
  })

  const title =
    count > 0
      ? fitFacetTitle([
          `${count} empleos en ${regionLabel}`,
          `${count} ofertas en ${regionLabel}`,
          `Empleos en ${regionLabel}`,
        ])
      : fitFacetTitle([`Empleos en ${regionLabel}`])

  return buildMetadata({
    title,
    description: `Explora ${count > 0 ? `${count} ofertas laborales vigentes` : "ofertas laborales"} en ${regionLabel}, sueldos de referencia y cargos más buscados.`,
    path: `/empleos/region/${selected}`,
    noindex: !indexable,
    ogKicker: "Empleos por región",
  })
}

async function RegionOffersContent({ params }: Props) {
  const { region } = await params
  const selected = regionAlias(region)
  const location = getRegion(selected)
  if (!location) notFound()
  if (region !== selected) permanentRedirect(`/empleos/region/${selected}`)

  const catalog = await getSearchCatalog()
  const matching = filterRegionOffers(catalog.offers, selected)
  const listed = matching.slice(0, 20)
  const path = `/empleos/region/${selected}`
  const regionLabel = fullRegionName(selected)

  const collectionLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `Empleos en ${regionLabel}`,
    description: `Ofertas laborales vigentes en ${regionLabel}, Chile.`,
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

  const topCargos = cargos.slice(0, 6)
  const otherRegions = regions.filter((r) => r.slug !== selected).slice(0, 4)

  return (
    <>
      <JsonLd
        data={[
          collectionLd,
          breadcrumbSchema([
            { name: "Inicio", path: "/" },
            { name: "Empleos", path: "/empleos" },
            { name: regionLabel, path },
          ]),
        ]}
      />
      <PageHeader
        title={matching.length > 0 ? `${matching.length} empleos en ${regionLabel}` : `Empleos en ${regionLabel}`}
        description={`Ofertas vigentes en fuentes autorizadas para trabajar en ${regionLabel}, Chile.`}
        crumbs={[
          { href: "/", label: "Inicio" },
          { href: "/empleos", label: "Empleos" },
        ]}
      />

      <div className="container-page space-y-10 py-8">
        {listed.length > 0 ? (
          <section aria-labelledby="listado-ofertas" className="space-y-4">
            <h2 id="listado-ofertas" className="text-xl font-semibold">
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
                          {offer.comuna ? ` · ${offer.comuna}` : ""}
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
            {matching.length > listed.length && (
              <p className="text-sm text-muted-foreground">
                Mostrando {listed.length} de {matching.length} avisos vigentes. Usa el{" "}
                <Link href={`/empleos?region=${selected}`} className="underline underline-offset-4">
                  buscador completo de empleos
                </Link>{" "}
                para filtrar por cargo o jornada.
              </p>
            )}
          </section>
        ) : (
          <section className="max-w-2xl rounded-2xl border p-6">
            <p className="text-sm leading-relaxed text-muted-foreground">
              En este momento no hay avisos suficientes en fuentes autorizadas para {regionLabel}. Esta página se
              indexa cuando la región supera el mínimo de {INDEXING_THRESHOLDS.minOffersRegionFacet} ofertas activas.
            </p>
            <p className="mt-3 text-sm text-muted-foreground">
              Mientras tanto, puedes revisar los{" "}
              <Link href={`/sueldos/region/${selected}`} className="font-medium text-foreground underline underline-offset-4">
                sueldos oficiales en {regionLabel}
              </Link>{" "}
              o buscar en{" "}
              <Link href="/empleos" className="font-medium text-foreground underline underline-offset-4">
                todas las regiones
              </Link>
              .
            </p>
          </section>
        )}

        <section aria-labelledby="cargos-region" className="space-y-3 border-t pt-8">
          <h2 id="cargos-region" className="text-lg font-semibold">
            Explorar cargos en {regionLabel}
          </h2>
          <ul className="flex flex-wrap gap-2.5">
            {topCargos.map((c) => (
              <li key={c.slug}>
                <Link
                  href={`/empleos/${c.slug}/${selected}`}
                  className="inline-flex min-h-9 items-center rounded-full border px-3.5 py-1.5 text-sm hover:bg-muted/40"
                >
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="recursos-relacionados" className="space-y-4 border-t pt-8">
          <h2 id="recursos-relacionados" className="text-lg font-semibold">
            Recursos para postular en {regionLabel}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Link href={`/sueldos/region/${selected}`} className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Sueldos en {regionLabel}</p>
              <p className="mt-1 text-xs text-muted-foreground">Cifras oficiales INE por grupo ocupacional.</p>
            </Link>
            <Link href="/sueldos" className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Sueldos en Chile</p>
              <p className="mt-1 text-xs text-muted-foreground">Compara remuneraciones por cargo y región.</p>
            </Link>
            <Link href="/herramientas/calculadora-sueldo-liquido" className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Calculadora sueldo líquido</p>
              <p className="mt-1 text-xs text-muted-foreground">Estima descuentos legales de AFP, salud e impuestos.</p>
            </Link>
            <Link href="/herramientas" className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Herramientas laborales</p>
              <p className="mt-1 text-xs text-muted-foreground">Finiquito, horas extra, gratificación y Ley 40h.</p>
            </Link>
            <Link href="/guias/como-hacer-un-curriculum" className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Cómo hacer un currículum</p>
              <p className="mt-1 text-xs text-muted-foreground">Guía práctica para adaptar tu CV al mercado chileno.</p>
            </Link>
            <Link href="/guias" className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Guías laborales</p>
              <p className="mt-1 text-xs text-muted-foreground">Entrevistas, contratos, finiquito y derechos.</p>
            </Link>
            <Link href="/curriculum" className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Crear currículum gratis</p>
              <p className="mt-1 text-xs text-muted-foreground">Arma tu CV en formato limpio y descargable.</p>
            </Link>
            <Link href="/empleos" className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Buscador de empleos</p>
              <p className="mt-1 text-xs text-muted-foreground">Filtra ofertas vigentes en todo Chile.</p>
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-sm text-muted-foreground">
            <span>Otras regiones:</span>
            {otherRegions.map((r) => (
              <Link key={r.slug} href={`/empleos/region/${r.slug}`} className="underline underline-offset-4 hover:text-foreground">
                {r.name}
              </Link>
            ))}
            <Link href="/alertas" className="underline underline-offset-4 hover:text-foreground">
              Alertas de empleo
            </Link>
          </div>
        </section>

        <p className="text-xs text-muted-foreground">
          Fuente: avisos agregados desde fuentes autorizadas en Chile (última revisión: {catalog.checkedAt.slice(0, 10)}).
          Consulta los detalles en{" "}
          <Link href="/metodologia" className="underline underline-offset-4">
            metodología
          </Link>{" "}
          y{" "}
          <Link href="/fuentes" className="underline underline-offset-4">
            fuentes y licencias
          </Link>
          .
        </p>
        <OtherPortalsBlock ciudad={regionLabel} regionSlug={selected} pagina={path} />
      </div>
    </>
  )
}

export default function RegionOffersPage({ params }: Props) {
  return (
    <Suspense
      fallback={
        <div className="min-h-[100svh]">
          <p className="container-page py-8 text-sm text-muted-foreground" role="status">
            Cargando ofertas de la región…
          </p>
        </div>
      }
    >
      <RegionOffersContent params={params} />
    </Suspense>
  )
}
