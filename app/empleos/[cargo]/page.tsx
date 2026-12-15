import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { CompanyLogo } from "@/components/jobs/company-logo"
import { OtherPortalsBlock } from "@/components/jobs/other-portals-block"
import { JsonLd } from "@/components/site/json-ld"
import { PageHeader } from "@/components/site/page-header"
import { getCargo, regionName, regions } from "@/lib/data/official"
import { getSearchCatalog } from "@/lib/jobs/catalog"
import type { CatalogOffer } from "@/lib/jobs/catalog-model"
import { salaryLabel } from "@/lib/jobs/catalog-normalize"
import { modalityLabels } from "@/lib/jobs/types"
import { breadcrumbSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"
import { evaluateAndPersistFacetHysteresis } from "@/lib/seo/hysteresis-store"
import { computeEmployerConcentration, deindexThresholdForFacet, INDEXING_THRESHOLDS } from "@/lib/seo/indexing"
import { siteConfig } from "@/lib/site"

type Props = { params: Promise<{ cargo: string }> }

export const instant = false

function fitFacetTitle(options: string[]): string {
  const ok = options.find((t) => t.length <= 50)
  if (ok) return ok
  const last = options[options.length - 1]
  if (last.length <= 50) return last
  const slice = last.slice(0, 50)
  const lastSpace = slice.lastIndexOf(" ")
  return (lastSpace > 18 ? slice.slice(0, lastSpace) : slice).replace(/[ ,.:]+$/, "")
}

function filterCargoOffers(offers: CatalogOffer[], cargoSlug: string): CatalogOffer[] {
  return offers.filter(
    (o) =>
      o.availability !== "closed" &&
      o.source.id !== "jobicy" &&
      !o.isInternationalRemote &&
      o.cargoSlug === cargoSlug,
  )
}

export async function generateMetadata({ params }: Props) {
  const { cargo } = await params
  const occupation = getCargo(cargo)
  if (!occupation) return { title: "Empleos por cargo", robots: { index: false, follow: true } }

  const catalog = await getSearchCatalog()
  const matching = filterCargoOffers(catalog.offers, cargo)
  const count = matching.length
  const { topShare } = computeEmployerConcentration(matching)
  const indexable = await evaluateAndPersistFacetHysteresis({
    path: `/empleos/${cargo}`,
    activeCount: count,
    threshold: INDEXING_THRESHOLDS.minOffersCargoFacet,
    deindexThreshold: deindexThresholdForFacet("cargo"),
    topEmployerShare: topShare,
  })

  const title =
    count > 0
      ? fitFacetTitle([
          `${count} empleos de ${occupation.name}`,
          `${count} ofertas: ${occupation.name}`,
          `Empleos de ${occupation.name}`,
        ])
      : fitFacetTitle([`Empleos de ${occupation.name}`])

  return buildMetadata({
    title,
    description: `Consulta ${count > 0 ? `${count} avisos vigentes` : "ofertas laborales"} de ${occupation.name} en Chile, sueldo de referencia y habilidades solicitadas.`,
    path: `/empleos/${cargo}`,
    noindex: !indexable,
    ogKicker: "Empleos por cargo",
  })
}

async function CargoOffersContent({ params }: Props) {
  const { cargo } = await params
  const occupation = getCargo(cargo)
  if (!occupation) notFound()

  const catalog = await getSearchCatalog()
  const matching = filterCargoOffers(catalog.offers, cargo)
  const listed = matching.slice(0, 20)
  const path = `/empleos/${cargo}`

  const collectionLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `Empleos de ${occupation.name} en Chile`,
    description: `Ofertas laborales vigentes para ${occupation.name} en Chile.`,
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

  const featuredRegions = regions.slice(0, 6)

  return (
    <>
      <JsonLd
        data={[
          collectionLd,
          breadcrumbSchema([
            { name: "Inicio", path: "/" },
            { name: "Empleos", path: "/empleos" },
            { name: occupation.name, path },
          ]),
        ]}
      />
      <PageHeader
        title={
          matching.length > 0
            ? `${matching.length} empleos de ${occupation.name}`
            : `Empleos de ${occupation.name}`
        }
        description={`Ofertas vigentes en Chile para ${occupation.name}, en fuentes autorizadas.`}
        crumbs={[
          { href: "/", label: "Inicio" },
          { href: "/empleos", label: "Empleos" },
        ]}
      />

      <div className="container-page space-y-10 py-8">
        {listed.length > 0 ? (
          <section aria-labelledby="listado-cargo" className="space-y-4">
            <h2 id="listado-cargo" className="text-xl font-semibold">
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
                          {offer.regionSlug ? ` · ${regionName(offer.regionSlug)}` : ""}
                          {offer.comuna ? ` (${offer.comuna})` : ""}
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
                Mostrando {listed.length} de {matching.length} avisos vigentes. Explora el listado completo en el{" "}
                <Link href={`/empleos?q=${encodeURIComponent(occupation.name)}`} className="underline underline-offset-4">
                  buscador de empleos
                </Link>
                .
              </p>
            )}
          </section>
        ) : (
          <section className="max-w-2xl rounded-2xl border p-6">
            <p className="text-sm leading-relaxed text-muted-foreground">
              Actualmente no hay avisos suficientes para {occupation.name} en fuentes autorizadas. Esta ficha se indexa
              cuando el cargo alcanza al menos {INDEXING_THRESHOLDS.minOffersCargoFacet} ofertas vigentes en Chile.
            </p>
            <p className="mt-3 text-sm text-muted-foreground">
              Revisa el{" "}
              <Link href={`/sueldos/${cargo}`} className="font-medium text-foreground underline underline-offset-4">
                sueldo de referencia de {occupation.name}
              </Link>{" "}
              o busca oportunidades en{" "}
              <Link href="/empleos" className="font-medium text-foreground underline underline-offset-4">
                todas las ocupaciones
              </Link>
              .
            </p>
          </section>
        )}

        <section aria-labelledby="regiones-cargo" className="space-y-3 border-t pt-8">
          <h2 id="regiones-cargo" className="text-lg font-semibold">
            {occupation.name} por región
          </h2>
          <ul className="flex flex-wrap gap-2.5">
            {featuredRegions.map((r) => (
              <li key={r.slug}>
                <Link
                  href={`/empleos/${cargo}/${r.slug}`}
                  className="inline-flex min-h-9 items-center rounded-full border px-3.5 py-1.5 text-sm hover:bg-muted/40"
                >
                  {r.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="recursos-cargo" className="space-y-4 border-t pt-8">
          <h2 id="recursos-cargo" className="text-lg font-semibold">
            Herramientas y guías para {occupation.name}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Link href={`/sueldos/${cargo}`} className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Sueldo de {occupation.name}</p>
              <p className="mt-1 text-xs text-muted-foreground">Mediana, percentiles y datos oficiales en Chile.</p>
            </Link>
            <Link href="/sueldos" className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Explorar todos los sueldos</p>
              <p className="mt-1 text-xs text-muted-foreground">Comparativa por ocupación y región.</p>
            </Link>
            <Link href="/herramientas/calculadora-sueldo-liquido" className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Calculadora sueldo líquido</p>
              <p className="mt-1 text-xs text-muted-foreground">Calcula tu líquido real desde el sueldo bruto.</p>
            </Link>
            <Link href="/herramientas" className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Herramientas laborales</p>
              <p className="mt-1 text-xs text-muted-foreground">Finiquito, gratificación, horas extra y Ley 40h.</p>
            </Link>
            <Link href="/guias/como-hacer-un-curriculum" className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Cómo hacer un currículum</p>
              <p className="mt-1 text-xs text-muted-foreground">Estructura recomendada y filtros ATS.</p>
            </Link>
            <Link href="/guias" className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Guías para postular</p>
              <p className="mt-1 text-xs text-muted-foreground">Entrevistas, cartas y derechos laborales.</p>
            </Link>
            <Link href="/curriculum" className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Crear currículum gratis</p>
              <p className="mt-1 text-xs text-muted-foreground">Genera tu CV listo para postular.</p>
            </Link>
            <Link href="/empleos" className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Buscador de empleos</p>
              <p className="mt-1 text-xs text-muted-foreground">Filtra ofertas vigentes en todo Chile.</p>
            </Link>
          </div>
          <div className="flex flex-wrap gap-4 pt-2 text-sm text-muted-foreground">
            <Link href="/alertas" className="underline underline-offset-4 hover:text-foreground">
              Activar alertas para este cargo
            </Link>
            <Link href="/metodologia" className="underline underline-offset-4 hover:text-foreground">
              Metodología
            </Link>
            <Link href="/fuentes" className="underline underline-offset-4 hover:text-foreground">
              Fuentes y licencias
            </Link>
          </div>
        </section>
        <OtherPortalsBlock cargo={occupation.name} cargoSlug={cargo} pagina={path} />
      </div>
    </>
  )
}

export default function CargoOffersPage({ params }: Props) {
  return (
    <Suspense
      fallback={
        <div className="min-h-[100svh]">
          <p className="container-page py-8 text-sm text-muted-foreground" role="status">
            Cargando ofertas del cargo…
          </p>
        </div>
      }
    >
      <CargoOffersContent params={params} />
    </Suspense>
  )
}
