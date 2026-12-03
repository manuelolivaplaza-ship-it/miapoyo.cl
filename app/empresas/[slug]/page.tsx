import { ArrowLeftIcon, ArrowUpRightIcon, Building2Icon, GlobeIcon, ShieldCheckIcon } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { LoadingRows } from "@/components/site/states"
import { regionName } from "@/lib/data/official"
import { getOffersByCompanySlug } from "@/lib/jobs/catalog"
import { salaryLabel } from "@/lib/jobs/catalog-normalize"
import { modalityLabels } from "@/lib/jobs/types"
import { buildMetadata } from "@/lib/seo"

type Props = { params: Promise<{ slug: string }> }

export const instant = false

interface CompanyProfileMeta {
  industry?: string | null
  size?: string | null
  website?: string | null
  verifiedEmployer: boolean
}

async function fetchCompanyMeta(companyName: string): Promise<CompanyProfileMeta> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  if (!url || !key || !companyName) return { verifiedEmployer: false }

  try {
    const endpoint = new URL(`${url.replace(/\/$/, "")}/rest/v1/miapoyo_curated_offers`)
    endpoint.searchParams.set("availability", "eq.active")
    endpoint.searchParams.set("company", `eq.${companyName}`)
    endpoint.searchParams.set("select", "employer_industry,employer_size,employer_website,verified_employer")
    endpoint.searchParams.set("limit", "1")
    const res = await fetch(endpoint, {
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
      headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: "application/json" },
    })
    if (!res.ok) return { verifiedEmployer: false }
    const rows = (await res.json()) as {
      employer_industry?: string | null
      employer_size?: string | null
      employer_website?: string | null
      verified_employer?: boolean | null
    }[]
    const row = rows[0]
    if (!row) return { verifiedEmployer: false }
    return {
      industry: row.employer_industry,
      size: row.employer_size,
      website: row.employer_website,
      verifiedEmployer: Boolean(row.verified_employer),
    }
  } catch {
    return { verifiedEmployer: false }
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const offers = await getOffersByCompanySlug(slug)
  const activeOffers = offers.filter((o) => o.availability === "active")
  const companyName = offers[0]?.company ?? slug
  const verifiedEmployer = offers.some((o) => o.verifiedEmployer)
  const indexable = verifiedEmployer || activeOffers.length >= 3

  return buildMetadata({
    title: `Empleos en ${companyName}`.slice(0, 48),
    description: `Avisos vigentes, sueldos informados y fuentes autorizadas para trabajar en ${companyName}.`,
    path: `/empresas/${slug}`,
    noindex: !indexable,
    ogKicker: "Empresa",
  })
}

async function CompanyProfileContent({ params }: Props) {
  const { slug } = await params
  const offers = await getOffersByCompanySlug(slug)
  if (offers.length === 0) notFound()

  const companyName = offers[0].company || slug
  const activeOffers = offers.filter((o) => o.availability !== "closed")
  const meta = await fetchCompanyMeta(companyName)
  const isVerified = meta.verifiedEmployer || offers.some((o) => o.verifiedEmployer)

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <Link
        href="/empleos"
        className="inline-flex min-h-10 items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-3.5" aria-hidden="true" />
        <span>Volver al buscador de empleos</span>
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

        <h1 className="display text-[clamp(2rem,4.5vw,3rem)] leading-[1.02] tracking-[-0.02em] text-foreground">
          {companyName}
        </h1>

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
          Datos provenientes de publicaciones directas o fuentes autorizadas ({offers[0].source.name}).
        </p>
      </header>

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
                    className="inline-flex min-h-10 items-center rounded-full border border-black/[0.12] px-4 text-xs font-medium text-foreground hover:border-foreground"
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
    </main>
  )
}

export default function EmpresaPage({ params }: Props) {
  return (
    <Suspense fallback={<LoadingRows rows={4} label="Cargando perfil de empresa" />}>
      <CompanyProfileContent params={params} />
    </Suspense>
  )
}
