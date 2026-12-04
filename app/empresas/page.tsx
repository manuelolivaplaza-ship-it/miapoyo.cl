import { ArrowRightIcon, Building2Icon, ShieldCheckIcon } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { LoadingRows } from "@/components/site/states"
import indexacion from "@/data/config/indexacion.json"
import { getSearchCatalog } from "@/lib/jobs/catalog"
import { slugifyCompany } from "@/lib/jobs/catalog-normalize"
import { computeCompanyMetrics } from "@/lib/jobs/company-metrics"
import { buildMetadata } from "@/lib/seo"

export const instant = false

interface DirectoryCompany {
  slug: string
  name: string
  activeCount: number
  verified: boolean
  sources: string[]
  indexable: boolean
}

async function buildCompanyDirectory(): Promise<{
  companies: DirectoryCompany[]
  indexableCount: number
}> {
  const catalog = await getSearchCatalog()
  const groups = new Map<
    string,
    {
      name: string
      offers: typeof catalog.offers
      verified: boolean
      sources: Set<string>
    }
  >()

  for (const offer of catalog.offers) {
    if (offer.availability === "closed") continue
    const name = offer.company?.trim()
    if (!name) continue
    const slug = offer.employerSlug ?? slugifyCompany(name)
    if (!slug || ["publicar", "conectar", "panel"].includes(slug)) continue

    const entry = groups.get(slug) ?? {
      name,
      offers: [],
      verified: false,
      sources: new Set<string>(),
    }
    entry.offers.push(offer)
    if (offer.verifiedEmployer) entry.verified = true
    entry.sources.add(offer.source.name)
    groups.set(slug, entry)
  }

  const minActive = indexacion.minCompanyActiveOffers ?? 3
  const list: DirectoryCompany[] = []

  for (const [slug, group] of groups.entries()) {
    let isIndexable = false
    if (group.offers.length >= minActive) {
      const metrics = await computeCompanyMetrics(slug, group.name, group.offers)
      isIndexable = metrics.hasAnyMetricAboveThreshold
    }
    list.push({
      slug,
      name: group.name,
      activeCount: group.offers.length,
      verified: group.verified,
      sources: Array.from(group.sources),
      indexable: isIndexable,
    })
  }

  list.sort((a, b) => b.activeCount - a.activeCount || a.name.localeCompare(b.name, "es-CL"))
  const indexableCount = list.filter((c) => c.indexable).length

  return { companies: list, indexableCount }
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
  const { companies, indexableCount } = await buildCompanyDirectory()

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
            href="/empresas/publicar"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[#121210] px-5 text-xs font-medium text-white hover:bg-[#121210]/85"
          >
            <span>Publicar empleo gratis</span>
            <ArrowRightIcon className="size-3.5" aria-hidden="true" />
          </Link>
          <Link
            href="/empresas/conectar"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-black/[0.12] bg-background px-5 text-xs font-medium text-foreground hover:border-foreground"
          >
            <span>Conectar ATS</span>
          </Link>
          <Link
            href="/empresas/panel"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-black/[0.12] bg-background px-5 text-xs font-medium text-foreground hover:border-foreground"
          >
            <span>Panel de empresas</span>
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
                      <h2 className="text-base font-semibold leading-snug text-foreground">{company.name}</h2>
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
