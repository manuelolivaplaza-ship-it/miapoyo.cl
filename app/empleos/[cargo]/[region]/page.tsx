import Link from "next/link"
import { notFound, permanentRedirect } from "next/navigation"
import { Suspense } from "react"
import { CompanyLogo } from "@/components/jobs/company-logo"
import { OtherPortalsBlock } from "@/components/jobs/other-portals-block"
import { JsonLd } from "@/components/site/json-ld"
import { PageHeader } from "@/components/site/page-header"
import { getCargo, getRegion } from "@/lib/data/official"
import { formatCLP } from "@/lib/format"
import { publishedJobAggregates } from "@/lib/jobs/aggregate-server"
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

type Props = { params: Promise<{ cargo: string; region: string }> }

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

function filterCargoRegionOffers(offers: CatalogOffer[], cargoSlug: string, regionSlug: string): CatalogOffer[] {
  return offers.filter(
    (o) =>
      o.availability !== "closed" &&
      o.source.id !== "jobicy" &&
      !o.isInternationalRemote &&
      o.cargoSlug === cargoSlug &&
      o.regionSlug === regionSlug,
  )
}

export async function generateMetadata({ params }: Props) {
  const { cargo, region } = await params
  const selected = regionAlias(region)
  const occupation = getCargo(cargo)
  const location = getRegion(selected)
  if (!occupation || !location) return { title: "Ofertas regionales", robots: { index: false, follow: true } }

  const catalog = await getSearchCatalog()
  const matching = filterCargoRegionOffers(catalog.offers, cargo, selected)
  const count = matching.length
  const regionLabel = fullRegionName(selected)
  const { topShare } = computeEmployerConcentration(matching)
  const indexable = await evaluateAndPersistFacetHysteresis({
    path: `/empleos/${cargo}/${selected}`,
    activeCount: count,
    threshold: INDEXING_THRESHOLDS.minOffersCargoRegionFacet,
    deindexThreshold: deindexThresholdForFacet("cargo_region"),
    topEmployerShare: topShare,
  })

  const title =
    count > 0
      ? fitFacetTitle([
          `${count} ${occupation.name} en ${regionLabel}`,
          `${count} ofertas de ${occupation.name}`,
          `${occupation.name} en ${regionLabel}`,
        ])
      : fitFacetTitle([
          `Ofertas de ${occupation.name} en ${regionLabel}`,
          `${occupation.name} en ${regionLabel}`,
        ])

  return buildMetadata({
    title,
    description: `Consulta ${count > 0 ? `${count} avisos vigentes` : "ofertas laborales"}, sueldos declarados y habilidades para ${occupation.name} en ${regionLabel}.`,
    path: `/empleos/${cargo}/${selected}`,
    noindex: !indexable,
    ogKicker: "Empleos",
  })
}

async function RegionalOffers({ params }: Props) {
  const { cargo, region } = await params
  const selected = regionAlias(region)
  const occupation = getCargo(cargo)
  const location = getRegion(selected)
  if (!occupation || !location) notFound()
  if (region !== selected) permanentRedirect(`/empleos/${cargo}/${selected}`)

  const [catalog, aggregates] = await Promise.all([getSearchCatalog(), publishedJobAggregates()])
  const matching = filterCargoRegionOffers(catalog.offers, cargo, selected)
  const listed = matching.slice(0, 20)
  const aggregate = aggregates.find((item) => item.cargoSlug === cargo && item.regionSlug === selected)
  const path = `/empleos/${cargo}/${selected}`
  const route = `/sueldos/${cargo}`
  const regionLabel = fullRegionName(selected)

  const collectionLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `Empleos de ${occupation.name} en ${regionLabel}`,
    description: `Ofertas laborales vigentes para ${occupation.name} en ${regionLabel}.`,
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
            { name: regionLabel, path },
          ]),
        ]}
      />
      <PageHeader
        title={
          matching.length > 0
            ? `${matching.length} ofertas de ${occupation.name} en ${regionLabel}`
            : `Ofertas de ${occupation.name} en ${regionLabel}`
        }
        description="Datos y avisos vigentes en fuentes autorizadas."
        crumbs={[
          { href: "/", label: "Inicio" },
          { href: "/empleos", label: "Empleos" },
          { href: `/empleos/${cargo}`, label: occupation.name },
        ]}
      />
      <div className="container-page space-y-8 py-8">
        {aggregate ? (
          <>
            <dl className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border p-4">
                <dt className="text-sm font-medium text-muted-foreground">Avisos vigentes en estas fuentes</dt>
                <dd className="mt-2 text-3xl font-semibold tabular-nums">{aggregate.count}</dd>
              </div>
              <div className="rounded-2xl border p-4">
                <dt className="text-sm font-medium text-muted-foreground">Mediana del sueldo mensual informado</dt>
                <dd className="mt-2 text-xl font-semibold">
                  {aggregate.salary ? formatCLP(aggregate.salary.median) : "Sin muestra suficiente"}
                </dd>
                {aggregate.salary && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {aggregate.salary.sample} avisos · {aggregate.salary.basis || "base no informada"}
                  </p>
                )}
              </div>
            </dl>
            <section aria-labelledby="habilidades-avisos">
              <h2 id="habilidades-avisos" className="text-xl font-semibold">
                Habilidades más mencionadas
              </h2>
              {aggregate.skills.length ? (
                <ul className="mt-2 grid max-w-lg divide-y">
                  {aggregate.skills.map(({ name, count }) => (
                    <li key={name} className="flex justify-between py-2 text-sm">
                      <span>{name}</span>
                      <span>{count} avisos</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">Sin menciones suficientes en esta muestra.</p>
              )}
            </section>
            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
              Avisos publicados entre {aggregate.from} y {aggregate.through}. El sueldo se calcula por separado según la
              base declarada, usando el punto medio cuando el aviso informa un rango. Fuente{" "}
              {aggregate.sources.map(({ id, name, terms }, index) => (
                <span key={id}>
                  {index ? ", " : ""}
                  <a href={terms} className="underline underline-offset-3">
                    {name}
                  </a>
                </span>
              ))}
              .
            </p>
          </>
        ) : null}

        {listed.length > 0 ? (
          <section aria-labelledby="listado-regional" className="space-y-4">
            <h2 id="listado-regional" className="text-xl font-semibold">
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
          </section>
        ) : (
          !aggregate && (
            <p className="max-w-xl rounded-xl border p-4 text-sm text-muted-foreground">
              Publicamos e indexamos esta combinación cuando hay al menos{" "}
              {INDEXING_THRESHOLDS.minOffersCargoRegionFacet} avisos vigentes de fuentes que autorizan agregarlos.
            </p>
          )
        )}

        <section aria-labelledby="recursos-combinacion" className="space-y-4 border-t pt-8">
          <h2 id="recursos-combinacion" className="text-lg font-semibold">
            Recursos relacionados
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Link href={route} className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Sueldo de {occupation.name}</p>
              <p className="mt-1 text-xs text-muted-foreground">Referencia oficial en Chile y por región.</p>
            </Link>
            <Link href="/sueldos" className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Sueldos por cargo</p>
              <p className="mt-1 text-xs text-muted-foreground">Explora todas las ocupaciones medidas.</p>
            </Link>
            <Link href={`/empleos/${cargo}`} className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">{occupation.name} en Chile</p>
              <p className="mt-1 text-xs text-muted-foreground">Ofertas vigentes en todas las regiones.</p>
            </Link>
            <Link href={`/empleos/region/${selected}`} className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Empleos en {regionLabel}</p>
              <p className="mt-1 text-xs text-muted-foreground">Todos los cargos disponibles en la región.</p>
            </Link>
            <Link href="/herramientas/calculadora-sueldo-liquido" className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Calculadora sueldo líquido</p>
              <p className="mt-1 text-xs text-muted-foreground">Convierte sueldo bruto a líquido con AFP y salud.</p>
            </Link>
            <Link href="/herramientas" className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Herramientas laborales</p>
              <p className="mt-1 text-xs text-muted-foreground">Finiquito, horas extra y vacaciones.</p>
            </Link>
            <Link href="/guias/como-hacer-un-curriculum" className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Cómo hacer un currículum</p>
              <p className="mt-1 text-xs text-muted-foreground">Mejora tu CV para postular en Chile.</p>
            </Link>
            <Link href="/guias" className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Guías laborales</p>
              <p className="mt-1 text-xs text-muted-foreground">Entrevistas, derechos y preparación laboral.</p>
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
              Activar alertas para este cargo
            </Link>
          </div>
        </section>
        <OtherPortalsBlock
          cargo={occupation.name}
          cargoSlug={cargo}
          ciudad={regionLabel}
          regionSlug={selected}
          pagina={path}
        />
      </div>
    </>
  )
}

export default function RegionalOffersPage({ params }: Props) {
  return (
    <Suspense
      fallback={
        <div className="min-h-[100svh]">
          <p className="container-page py-8 text-sm text-muted-foreground" role="status">
            Cargando datos regionales…
          </p>
        </div>
      }
    >
      <RegionalOffers params={params} />
    </Suspense>
  )
}
