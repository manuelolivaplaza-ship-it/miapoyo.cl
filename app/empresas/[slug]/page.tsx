import {
  ArrowLeftIcon,
  ArrowUpRightIcon,
  Building2Icon,
  GlobeIcon,
  MessageSquareQuoteIcon,
  ShieldCheckIcon,
} from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { CompanyLogo } from "@/components/jobs/company-logo"
import { ContextualLinksBar } from "@/components/site/contextual-links-bar"
import { JsonLd } from "@/components/site/json-ld"
import { LoadingRows } from "@/components/site/states"
import { regionName } from "@/lib/data/official"
import { publishedJobAggregates } from "@/lib/jobs/aggregate-server"
import { getOffersByCompanySlug, getSearchCatalog } from "@/lib/jobs/catalog"
import { toAbsoluteLogoUrl } from "@/lib/jobs/company-logo"
import { resolveCompanyLogoBySlug } from "@/lib/jobs/company-logos"
import type { CatalogOffer } from "@/lib/jobs/catalog-model"
import { salaryLabel, slugifyCompany } from "@/lib/jobs/catalog-normalize"
import {
  EXCLUDED_COMPANY_SLUGS,
  isEligibleCompanyProfileOffer,
  resolveCompanyProfileSlug,
} from "@/lib/jobs/company-eligibility"
import { computeCompanyMetrics } from "@/lib/jobs/company-metrics"
import { modalityLabels } from "@/lib/jobs/types"
import { buildMetadata } from "@/lib/seo"
import { humanFacetLinkLabel } from "@/lib/seo/facet-labels"
import { evaluateAndPersistFacetHysteresis, loadHysteresisMap } from "@/lib/seo/hysteresis-store"
import { INDEXING_THRESHOLDS } from "@/lib/seo/indexing"
import { siteConfig } from "@/lib/site"
import { empleosFacetas } from "@/lib/sitemaps/segments/empleos-facetas"
import { empresasFromOffers } from "@/lib/sitemaps/segments/empresas"

type Props = { params: Promise<{ slug: string }> }

export const instant = false

const RESERVED_SLUGS = new Set(["publicar", "conectar", "panel"])

function formatCompanySeoTitle(companyName: string): string {
  const full = `Empleos en ${companyName.trim()}`
  if (full.length <= 48) return full
  const slice = full.slice(0, 48)
  const lastSpace = slice.lastIndexOf(" ")
  const cut = lastSpace >= 20 ? slice.slice(0, lastSpace) : slice
  return cut.replace(/\s+en\s*$/i, "").replace(/[ ,.;:|-]+$/g, "").trim()
}

interface CompanyProfileMeta {
  industry?: string | null
  size?: string | null
  website?: string | null
  verifiedEmployer: boolean
}

async function fetchCompanyMeta(companyName: string, slug: string): Promise<CompanyProfileMeta> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  if (!url || !key || !companyName) return { verifiedEmployer: false }

  const base = url.replace(/\/$/, "")
  const headers = { apikey: key, Authorization: `Bearer ${key}`, Accept: "application/json" }

  const curatedEndpoint = new URL(`${base}/rest/v1/miapoyo_curated_offers`)
  curatedEndpoint.searchParams.set("availability", "eq.active")
  curatedEndpoint.searchParams.set("company", `eq.${companyName}`)
  curatedEndpoint.searchParams.set("select", "employer_industry,employer_size,employer_website,verified_employer")
  curatedEndpoint.searchParams.set("limit", "1")

  const employerEndpoint = new URL(`${base}/rest/v1/miapoyo_employers`)
  employerEndpoint.searchParams.set("slug", `eq.${slug}`)
  employerEndpoint.searchParams.set("status", "in.(verified,trusted)")
  employerEndpoint.searchParams.set("select", "status,website")
  employerEndpoint.searchParams.set("limit", "1")

  const [curatedRes, employerRes] = await Promise.all([
    fetch(curatedEndpoint, {
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
      headers,
    }).catch(() => null),
    fetch(employerEndpoint, {
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
      headers,
    }).catch(() => null),
  ])

  let industry: string | null | undefined
  let size: string | null | undefined
  let website: string | null | undefined
  let verifiedEmployer = false

  if (curatedRes?.ok) {
    const rows = (await curatedRes.json().catch(() => [])) as {
      employer_industry?: string | null
      employer_size?: string | null
      employer_website?: string | null
      verified_employer?: boolean | null
    }[]
    const row = rows[0]
    if (row) {
      industry = row.employer_industry
      size = row.employer_size
      website = row.employer_website
      verifiedEmployer = Boolean(row.verified_employer)
    }
  }

  if (employerRes?.ok) {
    const empRows = (await employerRes.json().catch(() => [])) as {
      status?: string | null
      website?: string | null
    }[]
    const emp = empRows[0]
    if (emp && (emp.status === "verified" || emp.status === "trusted")) {
      verifiedEmployer = true
      if (!website && emp.website) {
        website = emp.website
      }
    }
  }

  return {
    industry,
    size,
    website,
    verifiedEmployer,
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  if (RESERVED_SLUGS.has(slug) || EXCLUDED_COMPANY_SLUGS.has(slug)) {
    return buildMetadata({
      title: "Página no encontrada",
      description: "Ruta reservada o no disponible.",
      path: `/empresas/${slug}`,
      noindex: true,
    })
  }

  const offers = (await getOffersByCompanySlug(slug)).filter(isEligibleCompanyProfileOffer)
  if (offers.length === 0) {
    return buildMetadata({
      title: "Empresa no encontrada",
      description: "Este perfil de empresa no tiene avisos vigentes en Chile.",
      path: `/empresas/${slug}`,
      noindex: true,
    })
  }

  const companyName = offers[0].company
  const isVerifiedDirect = offers.some(
    (o) => o.verifiedEmployer && (o.source.id === "publicacion-directa" || o.source.id === "miapoyo"),
  )
  const indexable = await evaluateAndPersistFacetHysteresis({
    path: `/empresas/${slug}`,
    activeCount: offers.length,
    threshold: INDEXING_THRESHOLDS.minCompanyActiveOffers,
    deindexThreshold: INDEXING_THRESHOLDS.deindexBelowCompany,
    forceIndex: isVerifiedDirect && offers.length >= 1,
  })

  return buildMetadata({
    title: formatCompanySeoTitle(companyName),
    description: `Avisos vigentes, transparencia salarial y métricas medidas para trabajar en ${companyName}.`,
    path: `/empresas/${slug}`,
    noindex: !indexable,
    ogKicker: "Empresa",
  })
}

async function CompanyProfileContent({ params }: Props) {
  const { slug } = await params
  if (RESERVED_SLUGS.has(slug) || EXCLUDED_COMPANY_SLUGS.has(slug)) notFound()

  const catalog = await getSearchCatalog({ includeInternational: false })
  const offers = catalog.offers.filter(
    (offer) =>
      (offer.employerSlug ?? (offer.company ? slugifyCompany(offer.company) : undefined)) === slug &&
      isEligibleCompanyProfileOffer(offer),
  )
  if (offers.length === 0) notFound()

  const companyName = offers[0].company || slug
  const activeOffers = offers
  const isPublico = offers.some((o) => (o as CatalogOffer & { nivel?: string }).nivel === "publico")
  const [meta, metrics, resolvedLogo, hysteresisMap] = await Promise.all([
    fetchCompanyMeta(companyName, slug),
    computeCompanyMetrics(slug, companyName, offers),
    resolveCompanyLogoBySlug(slug),
    loadHysteresisMap(),
  ])
  const chileOffers = catalog.offers.filter(
    (o) => o.availability !== "closed" && !o.isInternationalRemote && o.source.id !== "jobicy",
  )
  const indexableFacets = empleosFacetas(chileOffers, hysteresisMap)
  const aggs = await publishedJobAggregates()
  const seenFacets = new Set(indexableFacets.map((f) => f.path))
  for (const agg of aggs) {
    for (const p of [`/empleos/${agg.cargoSlug}`, `/empleos/${agg.cargoSlug}/${agg.regionSlug}`]) {
      if (!seenFacets.has(p)) {
        seenFacets.add(p)
        indexableFacets.push({ path: p, lastmod: agg.through })
      }
    }
  }
  const indexableEmpresas = (await empresasFromOffers(chileOffers, hysteresisMap)).filter(
    (e) => e.path !== `/empresas/${slug}`,
  )
  const companyNames = new Map<string, string>()
  for (const offer of chileOffers) {
    const cSlug = resolveCompanyProfileSlug(offer)
    const cName = offer.company?.trim()
    if (cSlug && cName && !companyNames.has(cSlug)) {
      companyNames.set(cSlug, cName)
    }
  }
  const isVerified = meta.verifiedEmployer || offers.some((o) => o.verifiedEmployer)
  const hasDirectOffers = activeOffers.some(
    (o) => o.source.id === "publicacion-directa" || o.source.id === "miapoyo",
  )
  const hasAuthorizedAtsOffers = activeOffers.some((o) => o.source.id.startsWith("ats-"))
  const allDirectOffers =
    hasDirectOffers &&
    activeOffers.every((o) => o.source.id === "publicacion-directa" || o.source.id === "miapoyo")
  const verifiedOriginLabel = allDirectOffers
    ? "Avisos publicados directamente por la empresa"
    : hasAuthorizedAtsOffers && !hasDirectOffers
      ? "Conectados desde su ATS autorizado"
      : "Avisos directos y fuentes públicas"

  const sameAs: string[] = []
  if (meta.website) sameAs.push(meta.website)

  const absoluteLogoUrl = resolvedLogo
    ? toAbsoluteLogoUrl(resolvedLogo.url192 || resolvedLogo.url96, siteConfig.url)
    : null

  const organizationLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: companyName,
    url: `${siteConfig.url}/empresas/${slug}`,
    ...(absoluteLogoUrl ? { logo: absoluteLogoUrl } : {}),
    ...(sameAs.length > 0 ? { sameAs } : {}),
  }

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <JsonLd data={organizationLd} />

      <Link
        href="/empresas"
        className="inline-flex min-h-10 items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-3.5" aria-hidden="true" />
        <span>Volver al directorio de empresas</span>
      </Link>

      <header className="mt-5 space-y-4 rounded-2xl border border-black/[0.09] bg-background p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.09] bg-[#FAFAFA] px-3 py-1 text-xs font-medium text-muted-foreground">
            <Building2Icon className="size-3.5" aria-hidden="true" />
            Perfil público de empresa
          </span>
          {isVerified && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#121210] px-3 py-1 text-xs font-medium text-white">
              <ShieldCheckIcon className="size-3.5" aria-hidden="true" />
              Empresa verificada
            </span>
          )}
        </div>

        <div className="flex items-center gap-4">
          <CompanyLogo
            name={companyName}
            logoUrl={resolvedLogo?.url96}
            logoUrl192={resolvedLogo?.url192}
            size="lg"
            eager
          />
          <h1 className="display text-[clamp(2rem,4.5vw,3rem)] leading-[1.02] tracking-[-0.02em] text-foreground">
            {companyName}
          </h1>
        </div>

        <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
          {meta.industry && <span>Rubro: {meta.industry}</span>}
          {meta.size && <span>Equipo: {meta.size}</span>}
          {meta.website && (
            <a
              href={meta.website}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-4 hover:no-underline"
            >
              <GlobeIcon className="size-3.5" aria-hidden="true" />
              <span>Sitio oficial</span>
            </a>
          )}
        </div>

        <p className="text-xs text-muted-foreground">
          {isVerified
            ? verifiedOriginLabel
            : isPublico
              ? `Datos provenientes de convocatorias públicas oficiales (${offers[0].source.name}).`
              : `Datos provenientes de publicaciones directas o fuentes autorizadas (${offers[0].source.name}).`}
        </p>

        {!isVerified && (
          <div className="pt-1">
            <Link
              href={`/empresas/registro?reclamar=${encodeURIComponent(slug)}`}
              data-track="employer_claim_click"
              data-section={slug}
              className="inline-flex min-h-9 items-center rounded-full border border-black/[0.14] bg-[#FAFAFA] px-4 text-xs font-medium text-foreground hover:border-black/25"
            >
              Reclama esta ficha gratis
            </Link>
            <p className="mt-1.5 text-xs text-muted-foreground">
              Publica directo, aparece en Google for Jobs y administra tus avisos
            </p>
          </div>
        )}
      </header>

      <section className="mt-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-foreground">Métricas medidas en MiApoyo.cl</h2>
          <Link href="/metodologia" className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground">
            Ver metodología y umbrales
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <article className="space-y-1.5 rounded-2xl border border-black/[0.09] bg-background p-5">
            <p className="text-xs font-medium text-muted-foreground">Tasa de renta publicada</p>
            <p className="text-2xl font-semibold text-foreground tabular-nums">{metrics.salaryRate.statusText}</p>
            <p className="text-xs text-muted-foreground">
              n = {metrics.salaryRate.n} avisos (mín. {metrics.salaryRate.minThreshold}) · {metrics.salaryRate.periodLabel} ·{" "}
              <Link href="/metodologia" className="underline underline-offset-2">
                Metodología
              </Link>
            </p>
          </article>

          <article className="space-y-1.5 rounded-2xl border border-black/[0.09] bg-background p-5">
            <p className="text-xs font-medium text-muted-foreground">Mediana de días abiertos</p>
            <p className="text-2xl font-semibold text-foreground tabular-nums">{metrics.medianDaysOpen.statusText}</p>
            <p className="text-xs text-muted-foreground">
              n = {metrics.medianDaysOpen.n} avisos cerrados (mín. {metrics.medianDaysOpen.minThreshold}) ·{" "}
              {metrics.medianDaysOpen.periodLabel} ·{" "}
              <Link href="/metodologia" className="underline underline-offset-2">
                Metodología
              </Link>
            </p>
          </article>

          <article className="space-y-1.5 rounded-2xl border border-black/[0.09] bg-background p-5">
            <p className="text-xs font-medium text-muted-foreground">Recurrencia de avisos</p>
            <p className="text-sm font-semibold text-foreground">
              {metrics.recurrence.hasRecurrence
                ? metrics.recurrence.label
                : "Sin avisos recurrentes detectados"}
            </p>
            <p className="text-xs text-muted-foreground">
              n = {metrics.recurrence.n} avisos · Últimos {metrics.recurrence.windowDays} días (criterio: mismo cargo y
              comuna ≥ {metrics.recurrence.minCount} veces) ·{" "}
              <Link href="/metodologia" className="underline underline-offset-2">
                Metodología
              </Link>
            </p>
          </article>

          <article className="space-y-1.5 rounded-2xl border border-black/[0.09] bg-background p-5">
            <p className="text-xs font-medium text-muted-foreground">Tiempo de respuesta medido</p>
            <p className="text-2xl font-semibold text-foreground tabular-nums">{metrics.responseTime.statusText}</p>
            <p className="text-xs text-muted-foreground">
              n = {metrics.responseTime.respondedCount} respondidas (mín. {metrics.responseTime.minThreshold}) ·{" "}
              {metrics.responseTime.periodLabel}
              {metrics.responseTime.noResponseOver30dRatePct !== null
                ? ` · Sin respuesta >30d: ${metrics.responseTime.noResponseOver30dRatePct}%`
                : ""}{" "}
              ·{" "}
              <Link href="/metodologia" className="underline underline-offset-2">
                Metodología
              </Link>
            </p>
          </article>
        </div>
      </section>

      {metrics.companyNote && (
        <section className="mt-8 space-y-2 rounded-2xl border border-black/[0.09] bg-[#FAFAFA] p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <MessageSquareQuoteIcon className="size-4" aria-hidden="true" />
            <span>Comentario de la empresa</span>
          </h2>
          <p className="text-sm leading-relaxed text-foreground/90 whitespace-pre-line">{metrics.companyNote.comment}</p>
          <p className="text-[11px] text-muted-foreground">
            Actualizado el {metrics.companyNote.updatedAt.slice(0, 10)}
          </p>
        </section>
      )}

      <section className="mt-8 space-y-4">
        <h2 className="text-lg font-semibold text-foreground">
          Avisos vigentes ({activeOffers.length})
        </h2>
        <ul className="grid gap-4">
          {activeOffers.map((offer) => (
            <li
              key={offer.id}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-black/[0.09] bg-background p-5 sm:flex-row sm:items-center"
            >
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-foreground">{offer.title}</h3>
                <p className="text-xs text-muted-foreground">
                  {[
                    offer.modality ? modalityLabels[offer.modality] : undefined,
                    offer.comuna,
                    offer.regionSlug ? regionName(offer.regionSlug) : offer.coverage,
                    salaryLabel(offer.salary),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <p className="text-xs text-muted-foreground">
                  Fuente: {offer.source.name} · Publicado el {offer.datePosted}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {offer.fullDescriptionAllowed && (
                  <Link
                    href={`/empleos/aviso/${encodeURIComponent(offer.id)}`}
                    className="inline-flex min-h-10 items-center rounded-full border border-black/[0.12] px-4 text-xs font-medium text-foreground hover:border-black/25"
                  >
                    Ver detalle
                  </Link>
                )}
                <a
                  href={offer.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-10 items-center gap-1 rounded-full bg-[#121210] px-4 text-xs font-medium text-white hover:bg-[#121210]/85"
                >
                  <span>Postular</span>
                  <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                </a>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <nav aria-label="Búsquedas relacionadas en Chile" className="mt-10 flex flex-wrap gap-2">
        {[
          { href: "/empleos/region/metropolitana", label: "Empleos en Región Metropolitana" },
          { href: "/empleos/comuna/santiago", label: "Empleos en Santiago" },
          { href: "/empleos/comuna/las-condes", label: "Empleos en Las Condes" },
          { href: "/empresas", label: "Directorio de empresas" },
          ...indexableFacets
            .filter(
              (f) =>
                f.path !== "/empleos/region/metropolitana" &&
                f.path !== "/empleos/comuna/santiago" &&
                f.path !== "/empleos/comuna/las-condes",
            )
            .map((f) => ({
              href: f.path,
              label: humanFacetLinkLabel(f.path, companyNames),
            })),
          ...indexableEmpresas.map((e) => ({
            href: e.path,
            label: humanFacetLinkLabel(e.path, companyNames),
          })),
        ].map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="inline-flex min-h-9 items-center rounded-full border border-black/[0.1] bg-[#FAFAFA] px-3 text-xs text-foreground hover:border-black/25"
          >
            {item.label}
          </Link>
        ))}
      </nav>

      <ContextualLinksBar title="Explorar empleos y referencias salariales en Chile" />
    </main>
  )
}

export default function EmpresaPage({ params }: Props) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto min-h-[100svh] w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
          <LoadingRows rows={6} label="Cargando perfil de empresa" />
        </main>
      }
    >
      <CompanyProfileContent params={params} />
    </Suspense>
  )
}
