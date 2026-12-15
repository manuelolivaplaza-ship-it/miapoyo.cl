import { ArrowRightIcon, Building2Icon, ShieldCheckIcon } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { CompanyLogo } from "@/components/jobs/company-logo"
import { HiringCompaniesDirectory } from "@/components/jobs/hiring-companies-directory"
import { LoadingRows } from "@/components/site/states"
import indexacion from "@/data/config/indexacion.json"
import { getSearchCatalog } from "@/lib/jobs/catalog"
import { isEligibleCompanyProfileOffer, resolveCompanyProfileSlug } from "@/lib/jobs/company-eligibility"
import { getVisibleHiringCompanies } from "@/lib/jobs/hiring-directory"
import { buildMetadata } from "@/lib/seo"
import { humanFacetLinkLabel } from "@/lib/seo/facet-labels"
import { loadHysteresisMap } from "@/lib/seo/hysteresis-store"
import { isFacetIndexableSync } from "@/lib/seo/indexing"
import { empleosFacetas } from "@/lib/sitemaps/segments/empleos-facetas"
import { REMOTE_ONLY_AGGREGATOR_IDS } from "@/lib/structured-data/empleos"

export const instant = false

interface DirectoryCompany {
  slug: string
  name: string
  activeCount: number
  verified: boolean
  sources: string[]
  indexable: boolean
  logoUrl?: string
  logoUrl192?: string
}

async function buildCompanyDirectory(): Promise<{
  companies: DirectoryCompany[]
  indexableCount: number
  indexableFacets: { path: string; lastmod: string }[]
}> {
  const [catalog, hysteresisMap] = await Promise.all([getSearchCatalog(), loadHysteresisMap()])
  const groups = new Map<
    string,
    {
      name: string
      offers: typeof catalog.offers
      verified: boolean
      sources: Set<string>
      logoUrl?: string
      logoUrl192?: string
    }
  >()

  for (const offer of catalog.offers) {
    if (!isEligibleCompanyProfileOffer(offer)) continue
    const name = offer.company?.trim()
    const slug = resolveCompanyProfileSlug(offer)
    if (!name || !slug) continue

    const entry = groups.get(slug) ?? {
      name,
      offers: [],
      verified: false,
      sources: new Set<string>(),
      logoUrl: offer.companyLogoUrl,
      logoUrl192: offer.companyLogoUrl192,
    }
    entry.offers.push(offer)
    if (offer.verifiedEmployer) entry.verified = true
    if (!entry.logoUrl && offer.companyLogoUrl) {
      entry.logoUrl = offer.companyLogoUrl
      entry.logoUrl192 = offer.companyLogoUrl192
    }
    entry.sources.add(offer.source.name)
    groups.set(slug, entry)
  }

  const list: DirectoryCompany[] = []

  for (const [slug, group] of groups.entries()) {
    const hasVerifiedDirect =
      group.verified &&
      group.offers.some((o) => o.source.id === "publicacion-directa" || o.source.id === "miapoyo")
    const prev = hysteresisMap.get(`/empresas/${slug}`)
    const isIndexable = isFacetIndexableSync("company", group.offers.length, {
      forceIndex: hasVerifiedDirect && group.offers.length >= 1,
      previouslyIndexed: prev?.currently_indexed,
      lastMetThresholdAt: prev?.last_above_threshold_at,
    })
    list.push({
      slug,
      name: group.name,
      activeCount: group.offers.length,
      verified: group.verified,
      sources: Array.from(group.sources),
      indexable: isIndexable,
      logoUrl: group.logoUrl,
      logoUrl192: group.logoUrl192,
    })
  }

  list.sort((a, b) => b.activeCount - a.activeCount || a.name.localeCompare(b.name, "es-CL"))
  const indexableCount = list.filter((c) => c.indexable).length
  const chileOffers = catalog.offers.filter(
    (o) => o.availability !== "closed" && !o.isInternationalRemote && !REMOTE_ONLY_AGGREGATOR_IDS.has(o.source.id),
  )
  const indexableFacets = empleosFacetas(chileOffers, hysteresisMap)

  return { companies: list, indexableCount, indexableFacets }
}

export async function generateMetadata(): Promise<Metadata> {
  const { indexableCount } = await buildCompanyDirectory()
  const minHub = indexacion.minCompaniesForHub ?? 10
  const noindex = indexableCount < minHub

  return buildMetadata({
    title: "Empresas que publican empleos en Chile",
    description:
      "Directorio de empresas con vacantes vigentes en Chile, transparencia salarial y métricas medidas en MiApoyo.cl.",
    path: "/empresas",
    noindex,
    ogKicker: "Empresas",
  })
}

async function CompaniesDirectoryContent() {
  const [{ companies, indexableCount, indexableFacets }, hiringCompanies] = await Promise.all([
    buildCompanyDirectory(),
    getVisibleHiringCompanies(),
  ])

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="space-y-4 border-b border-black/[0.08] pb-8">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.09] bg-[#FAFAFA] px-3 py-1 text-xs font-medium text-muted-foreground">
          <Building2Icon className="size-3.5" aria-hidden="true" />
          Directorio de empresas
        </span>
        <h1 className="display text-[clamp(2rem,4.5vw,3.1rem)] leading-[1.04] tracking-[-0.02em] text-foreground">
          Empresas con vacantes vigentes
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          Consulta avisos activos, tasa de renta publicada y tiempos de respuesta medidos cuando existen suficientes
          registros.
        </p>

        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href="/empresas/registro"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[#121210] px-5 text-xs font-medium text-white hover:bg-[#121210]/85"
          >
            <span>Registrar empresa gratis</span>
            <ArrowRightIcon className="size-3.5" aria-hidden="true" />
          </Link>
          <Link
            href="/empresas/conectar"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-black/[0.12] bg-background px-5 text-xs font-medium text-foreground hover:border-black/25"
          >
            <span>Conectar ATS</span>
          </Link>
          <Link
            href="/empresas/panel"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-black/[0.12] bg-background px-5 text-xs font-medium text-foreground hover:border-black/25"
          >
            <span>Entrar al panel</span>
          </Link>
        </div>
      </header>

      <section className="mt-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>
            {companies.length} {companies.length === 1 ? "empresa" : "empresas"} con avisos vigentes
            {indexableCount > 0 ? ` · ${indexableCount} con métricas sobre umbral` : ""}
          </span>
          <Link href="/metodologia" className="underline underline-offset-4 hover:text-foreground">
            Ver metodología de métricas
          </Link>
        </div>

        {companies.length === 0 ? (
          <div className="rounded-2xl border border-black/[0.09] bg-[#FAFAFA] p-8 text-center text-sm text-muted-foreground">
            Aún no hay empresas con vacantes vigentes en el catálogo en este momento.
          </div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {companies.map((company) => (
              <li key={company.slug}>
                <Link
                  href={`/empresas/${company.slug}`}
                  className="flex h-full flex-col justify-between gap-3 rounded-2xl border border-black/[0.09] bg-background p-5 transition-colors hover:border-foreground/40"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-3">
                        <CompanyLogo
                          name={company.name}
                          logoUrl={company.logoUrl}
                          logoUrl192={company.logoUrl192}
                          size="md"
                        />
                        <h2 className="min-w-0 truncate text-base font-semibold leading-snug text-foreground">
                          {company.name}
                        </h2>
                      </div>
                      {company.verified && (
                        <span
                          title="Empresa verificada"
                          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#121210] px-2.5 py-0.5 text-[11px] font-medium text-white"
                        >
                          <ShieldCheckIcon className="size-3" aria-hidden="true" />
                          Verificada
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Fuente: {company.sources.join(", ")}
                    </p>
                  </div>

                  <div className="flex items-center justify-between border-t border-black/[0.06] pt-3 text-xs">
                    <span className="font-medium text-foreground tabular-nums">
                      {company.activeCount} {company.activeCount === 1 ? "aviso vigente" : "avisos vigentes"}
                    </span>
                    <span className="inline-flex items-center gap-1 text-muted-foreground">
                      Ver perfil <ArrowRightIcon className="size-3" aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <HiringCompaniesDirectory companies={hiringCompanies} />

      <section className="mt-8 rounded-2xl border border-black/[0.08] bg-background p-5 text-xs">
        <p className="font-semibold tracking-wider text-muted-foreground uppercase">Recursos para empleadores</p>
        <div className="mt-3 flex flex-wrap gap-3 font-medium">
          <Link href="/empresas/publicar" className="underline underline-offset-2 hover:no-underline">
            Publicar ofertas de empleo gratis
          </Link>
          <Link href="/empresas/precios" className="underline underline-offset-2 hover:no-underline">
            Comparativa de precios en Chile
          </Link>
          <Link href="/empresas/portales-de-empleo-chile" className="underline underline-offset-2 hover:no-underline">
            Portales de empleo para empresas
          </Link>
          <Link href="/empresas/alternativa-a-laborum" className="underline underline-offset-2 hover:no-underline">
            Alternativa a Laborum
          </Link>
          <Link href="/empresas/alternativa-a-computrabajo" className="underline underline-offset-2 hover:no-underline">
            Alternativa a Computrabajo
          </Link>
          <Link href="/empresas/guias/como-publicar-una-oferta-de-trabajo" className="underline underline-offset-2 hover:no-underline">
            Cómo publicar una oferta
          </Link>
          <Link href="/empresas/guias/como-redactar-un-aviso-de-trabajo" className="underline underline-offset-2 hover:no-underline">
            Cómo redactar un aviso
          </Link>
          <Link href="/empresas/guias/como-reclutar-personal" className="underline underline-offset-2 hover:no-underline">
            Cómo reclutar personal
          </Link>
        </div>
      </section>

      {indexableFacets.length > 0 && (
        <nav
          aria-label="Explorar empleos por faceta"
          className="mt-8 rounded-2xl border border-black/[0.08] bg-[#FAFAFA] p-4 sm:p-5"
        >
          <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Búsquedas destacadas en Chile
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {indexableFacets.map((f) => (
              <Link
                key={f.path}
                href={f.path}
                className="inline-flex min-h-9 items-center rounded-full border border-black/[0.1] bg-background px-3 text-xs text-foreground hover:border-black/25"
              >
                {humanFacetLinkLabel(f.path)}
              </Link>
            ))}
          </div>
        </nav>
      )}
    </main>
  )
}

export default function EmpresasDirectoryPage() {
  return (
    <Suspense fallback={<LoadingRows rows={6} label="Cargando directorio de empresas" />}>
      <CompaniesDirectoryContent />
    </Suspense>
  )
}
