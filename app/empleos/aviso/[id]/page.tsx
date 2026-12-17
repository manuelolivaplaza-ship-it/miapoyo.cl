import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  CalculatorIcon,
  CalendarIcon,
  ExternalLinkIcon,
  GlobeIcon,
  ShieldCheckIcon,
} from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { CompanyLogo } from "@/components/jobs/company-logo"
import { DirectApplyModal } from "@/components/jobs/direct-apply-modal"
import { OtherPortalsBlock } from "@/components/jobs/other-portals-block"
import { JsonLd } from "@/components/site/json-ld"
import { LoadingRows } from "@/components/site/states"
import { cargos, groupName, regionName } from "@/lib/data/official"
import { salaryCells } from "@/lib/data/views"
import { formatCLP } from "@/lib/format"
import { getOfferByIdIncludingClosed, getSearchCatalog } from "@/lib/jobs/catalog"
import { catalogScheduleLabels, contractLabels, type CatalogOffer } from "@/lib/jobs/catalog-model"
import { salaryLabel } from "@/lib/jobs/catalog-normalize"
import { formatPostedDaysAgoEs } from "@/lib/jobs/freshness"
import { formatOfferSeoTitle } from "@/lib/jobs/offer-title"
import { modalityLabels } from "@/lib/jobs/types"
import { buildMetadata } from "@/lib/seo"
import { isPublicoOrGetonboard, jobPostingLd } from "@/lib/structured-data/empleos"

type Props = { params: Promise<{ id: string }> }

export const instant = false

async function trackOfferView(offerId: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !key) return
  try {
    await fetch(`${url.replace(/\/+$/, "")}/rest/v1/rpc/increment_miapoyo_offer_metric`, {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ p_offer_id: offerId, p_field: "views" }),
      cache: "no-store",
      signal: AbortSignal.timeout(2000),
    })
  } catch {
    // No bloquear la renderización del aviso si falla la métrica.
  }
}

async function findSimilarOffers(offer: CatalogOffer): Promise<CatalogOffer[]> {
  try {
    const catalog = await getSearchCatalog()
    const candidates = catalog.offers.filter((o) => o.id !== offer.id && o.availability === "active")
    const scored = candidates.map((o) => {
      let score = 0
      if (offer.cargoSlug && o.cargoSlug === offer.cargoSlug) score += 3
      if (offer.ciuoCode && o.ciuoCode === offer.ciuoCode) score += 2
      if (offer.regionSlug && o.regionSlug === offer.regionSlug) score += 1
      return { offer: o, score }
    })
    scored.sort((a, b) => b.score - a.score || b.offer.datePosted.localeCompare(a.offer.datePosted))
    return scored.slice(0, 6).map((s) => s.offer)
  } catch {
    return []
  }
}

async function fetchEmployerOfficialWebsite(slug: string): Promise<string | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !key) return null
  try {
    const res = await fetch(
      `${url.replace(/\/+$/, "")}/rest/v1/miapoyo_employers?slug=eq.${encodeURIComponent(slug)}&select=website&limit=1`,
      {
        headers: { apikey: key, Authorization: `Bearer ${key}` },
        cache: "no-store",
        signal: AbortSignal.timeout(2000),
      },
    )
    if (!res.ok) return null
    const rows = (await res.json()) as Array<{ website?: string | null }>
    return rows[0]?.website ?? null
  } catch {
    return null
  }
}

function closureState(offer: NonNullable<Awaited<ReturnType<typeof getOfferByIdIncludingClosed>>>) {
  const today = new Date().toISOString().slice(0, 10)
  const isClosed = offer.availability !== "active" || Boolean(offer.validThrough && offer.validThrough < today)
  if (!isClosed) {
    return { isClosed: false, expiredBeyondGrace: false }
  }
  const closedReference = offer.validThrough ?? offer.lastVerifiedAt?.slice(0, 10) ?? offer.datePosted
  const closedMs = Date.parse(closedReference)
  const daysSinceClosure = Number.isFinite(closedMs) ? Math.floor((Date.now() - closedMs) / 86_400_000) : 0
  return {
    isClosed: true,
    expiredBeyondGrace: daysSinceClosure > 30,
  }
}

function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "")
  } catch {
    return ""
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const decodedId = decodeURIComponent(id)
  const offer = await getOfferByIdIncludingClosed(decodedId)
  if (!offer) {
    return buildMetadata({
      title: "Aviso no disponible",
      description: "Este aviso ya no está vigente o fue retirado del catálogo.",
      path: `/empleos/aviso/${encodeURIComponent(decodedId)}`,
      noindex: true,
    })
  }
  const { isClosed, expiredBeyondGrace } = closureState(offer)
  if (expiredBeyondGrace) {
    return {
      title: "Página no encontrada",
      robots: { index: false, follow: false },
    }
  }
  const isDirectPanel = offer.source.id === "publicacion-directa" || offer.source.id === "miapoyo"
  const regionLabel = offer.regionSlug ? regionName(offer.regionSlug) : undefined
  const indexable = Boolean(
    !isClosed &&
      isDirectPanel &&
      offer.verifiedEmployer === true &&
      jobPostingLd(offer, regionLabel, {
        logoUrl: offer.companyLogoUrl192 ?? offer.companyLogoUrl,
        officialWebsite: offer.employerWebsite,
      }) !== null,
  )
  const { pageTitle, fullTitle } = formatOfferSeoTitle(offer.title, offer.company)
  const meta = buildMetadata({
    title: pageTitle,
    description: `Revisa sueldo, requisitos, modalidad y origen del aviso ${offer.title} en MiApoyo.cl.`,
    path: `/empleos/aviso/${encodeURIComponent(offer.id)}`,
    noindex: !indexable,
    ogKicker: "Empleo",
  })
  return {
    ...meta,
    openGraph: {
      ...meta.openGraph,
      title: fullTitle,
    },
    twitter: {
      ...meta.twitter,
      title: fullTitle,
    },
  }
}

async function OfferDetailContent({ params }: Props) {
  const { id } = await params
  const decodedId = decodeURIComponent(id)
  const offer = await getOfferByIdIncludingClosed(decodedId)
  if (!offer) notFound()

  const { isClosed, expiredBeyondGrace } = closureState(offer)
  if (expiredBeyondGrace) notFound()

  void trackOfferView(offer.id)
  const similarOffers = isClosed ? await findSimilarOffers(offer) : []
  const isDirectOffer = offer.source.id === "publicacion-directa" || offer.source.id === "miapoyo"
  const salaryForCalc =
    offer.salary?.currency === "CLP" && (offer.salary.min || offer.salary.max)
      ? offer.salary.min ?? offer.salary.max
      : null

  const regionLabel = offer.regionSlug ? regionName(offer.regionSlug) : undefined
  const targetRegion = offer.regionSlug || "nacional"
  const cargo = offer.cargoSlug ? cargos.find((c) => c.slug === offer.cargoSlug) : undefined
  const ciuo = cargo?.ciuo.code ?? offer.ciuoCode
  const cell = ciuo ? salaryCells(ciuo, targetRegion) ?? salaryCells(ciuo, "nacional") : null
  const majorGroup = ciuo ? ciuo.slice(0, 1) : undefined
  const groupCell = !cell && majorGroup ? salaryCells(majorGroup, targetRegion) ?? salaryCells(majorGroup, "nacional") : null
  const ineP50 = cell?.p50 ?? groupCell?.p50 ?? null
  const ineLabel = cargo?.name ?? (majorGroup ? groupName(majorGroup) : "Grupo ocupacional INE")

  const restrictedOffer = isPublicoOrGetonboard(offer)
  const offerDomain = extractDomain(offer.url)
  const officialWebsite =
    !isClosed &&
    !restrictedOffer &&
    isDirectOffer &&
    offer.verifiedEmployer === true &&
    !offer.employerWebsite &&
    offer.employerSlug
      ? await fetchEmployerOfficialWebsite(offer.employerSlug)
      : offer.employerWebsite
  const ld =
    isClosed || restrictedOffer
      ? null
      : jobPostingLd(offer, regionLabel, {
          logoUrl: offer.companyLogoUrl192 ?? offer.companyLogoUrl,
          officialWebsite,
        })
  const postedDaysAgoLabel = formatPostedDaysAgoEs(offer.datePosted)

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      {ld && <JsonLd data={ld} />}

      <Link
        href="/empleos"
        className="inline-flex min-h-10 items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-3.5" aria-hidden="true" />
        <span>Volver al buscador de empleos</span>
      </Link>

      <article className="mt-5 space-y-8 rounded-2xl border border-black/[0.09] bg-background p-6 sm:p-8">
        {isClosed && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-black/[0.15] bg-[#FAFAFA] p-4 text-sm text-foreground"
          >
            <div className="space-y-0.5">
              <p className="font-semibold">Aviso cerrado</p>
              <p className="text-xs text-muted-foreground sm:text-sm">
                Esta oferta ya no recibe postulaciones. Puedes revisar vacantes vigentes en Chile.
              </p>
            </div>
            <Link
              href="/empleos"
              className="inline-flex min-h-9 items-center rounded-full bg-[#121210] px-4 text-xs font-medium text-white hover:bg-[#121210]/85"
            >
              Ver ofertas vigentes
            </Link>
          </div>
        )}

        <header className="space-y-4 border-b border-black/[0.08] pb-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-black/[0.09] bg-[#FAFAFA] px-3 py-1 text-xs font-medium text-foreground">
              {isClosed ? "Aviso cerrado" : "Aviso vigente"}
            </span>
            {offer.verifiedEmployer && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#121210] px-3 py-1 text-xs font-medium text-white">
                <ShieldCheckIcon className="size-3.5" aria-hidden="true" />
                Empresa verificada
              </span>
            )}
            <span className="inline-flex items-center gap-1 rounded-full border border-black/[0.09] px-3 py-1 text-xs text-muted-foreground">
              <GlobeIcon className="size-3.5" aria-hidden="true" />
              {offer.language === "en" ? "Inglés" : "Español"}
            </span>
          </div>

          <h1 className="display text-[clamp(1.9rem,4.5vw,2.75rem)] leading-[1.05] tracking-[-0.02em] text-foreground">
            {offer.title}
          </h1>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
            {offer.company?.trim() && offer.employerSlug ? (
              <Link
                href={`/empresas/${offer.employerSlug}`}
                className="inline-flex items-center gap-2 font-medium text-foreground underline underline-offset-4 hover:no-underline"
              >
                <CompanyLogo
                  name={offer.company}
                  logoUrl={offer.companyLogoUrl}
                  logoUrl192={offer.companyLogoUrl192}
                  size="sm"
                  eager
                />
                <span>{offer.company}</span>
              </Link>
            ) : (
              <span className="inline-flex items-center gap-2 font-medium text-foreground">
                <CompanyLogo
                  name={offer.company?.trim() || offer.source.name}
                  logoUrl={offer.companyLogoUrl}
                  logoUrl192={offer.companyLogoUrl192}
                  size="sm"
                  eager
                />
                <span>{offer.company?.trim() ? offer.company : `Fuente: ${offer.source.name}`}</span>
              </span>
            )}
            {(offer.comuna || regionLabel || offer.coverage) && (
              <span>{[offer.comuna, regionLabel, offer.coverage].filter(Boolean).join(" · ")}</span>
            )}
            <span className="inline-flex items-center gap-1">
              <CalendarIcon className="size-3.5" aria-hidden="true" />
              Publicado el {offer.datePosted}
              {postedDaysAgoLabel ? ` · ${postedDaysAgoLabel}` : ""}
            </span>
          </div>

          <div className="flex flex-wrap gap-2 pt-1 text-xs">
            {offer.modality && (
              <span className="rounded-lg border border-black/[0.08] bg-[#FAFAFA] px-2.5 py-1 font-medium">
                {modalityLabels[offer.modality]}
              </span>
            )}
            {offer.schedule && (
              <span className="rounded-lg border border-black/[0.08] bg-[#FAFAFA] px-2.5 py-1">
                {catalogScheduleLabels[offer.schedule]}
              </span>
            )}
            {offer.contract && (
              <span className="rounded-lg border border-black/[0.08] bg-[#FAFAFA] px-2.5 py-1">
                Contrato: {contractLabels[offer.contract]}
              </span>
            )}
            {offer.weeklyHours && (
              <span className="rounded-lg border border-black/[0.08] bg-[#FAFAFA] px-2.5 py-1">
                {offer.weeklyHours}h semanales (Ley 21.561)
              </span>
            )}
            {offer.inclusionLaw21015 && (
              <span className="rounded-lg border border-black/[0.08] bg-[#FAFAFA] px-2.5 py-1">
                Apto Ley 21.015
              </span>
            )}
            {offer.noExperience && (
              <span className="rounded-lg border border-black/[0.08] bg-[#FAFAFA] px-2.5 py-1">
                Sin experiencia previa
              </span>
            )}
            {offer.firstJob && (
              <span className="rounded-lg border border-black/[0.08] bg-[#FAFAFA] px-2.5 py-1">
                Primer empleo
              </span>
            )}
          </div>
        </header>

        {offer.scamFlags && offer.scamFlags.length > 0 && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950 sm:text-sm">
            <p className="flex items-center gap-1.5 font-semibold">
              <AlertTriangleIcon className="size-4 shrink-0" aria-hidden="true" />
              Advertencia de verificación
            </p>
            <ul className="mt-1.5 list-disc space-y-1 pl-5">
              {offer.scamFlags.map((flag) => (
                <li key={flag.code}>{flag.message}</li>
              ))}
            </ul>
          </div>
        )}

        <section className="grid gap-4 rounded-xl border border-black/[0.08] bg-[#FAFAFA] p-4 sm:grid-cols-2">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Sueldo informado por la empresa</p>
            <p className="mt-1 text-base font-semibold text-foreground tabular-nums">{salaryLabel(offer.salary)}</p>
            {salaryForCalc && (
              <Link
                href={`/herramientas/calculadora-sueldo-liquido?bruto=${salaryForCalc}`}
                className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-foreground underline underline-offset-2 hover:no-underline"
              >
                <CalculatorIcon className="size-3.5" aria-hidden="true" />
                <span>Simular sueldo líquido en calculadora</span>
              </Link>
            )}
          </div>
          {ineP50 !== null && (
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Referencia oficial INE (no declarada por la empresa)
              </p>
              <p className="mt-1 text-base font-semibold text-foreground tabular-nums">
                {formatCLP(ineP50)} líquidos / mes
              </p>
              <p className="text-xs text-muted-foreground">
                Mediana {ineLabel} en {regionLabel ?? "Chile"}.{" "}
                {cargo ? (
                  <Link href={`/sueldos/${cargo.slug}`} className="underline underline-offset-2">
                    Ver ficha salarial
                  </Link>
                ) : null}
              </p>
            </div>
          )}
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-semibold text-foreground">Descripción del aviso</h2>
          {offer.fullDescriptionAllowed ? (
            <div className="space-y-3 text-sm leading-relaxed whitespace-pre-line text-foreground/90">
              {offer.description}
            </div>
          ) : (
            <div className="rounded-xl border border-black/[0.08] bg-[#FAFAFA] p-4 text-sm text-muted-foreground">
              <p>
                Por condiciones de la fuente ({offer.source.name}), la descripción completa se consulta directamente en
                el sitio de origen.
              </p>
            </div>
          )}
        </section>

        {offer.skills.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-sm font-semibold text-foreground">Habilidades detectadas o solicitadas</h2>
            <div className="flex flex-wrap gap-1.5">
              {offer.skills.map((skill) => (
                <span
                  key={skill}
                  className="rounded-lg border border-black/[0.08] bg-[#FAFAFA] px-2.5 py-1 text-xs text-foreground"
                >
                  {skill}
                </span>
              ))}
            </div>
          </section>
        )}

        <footer className="space-y-4 border-t border-black/[0.08] pt-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1 text-xs text-muted-foreground">
              <p>
                Fuente:{" "}
                <a
                  href={
                    offer.source.id === "himalayas" || offer.source.id === "remoteok"
                      ? offer.sourceListingUrl || offer.url
                      : offer.source.terms
                  }
                  target="_blank"
                  rel={offer.source.id === "remoteok" ? "noopener" : "noopener noreferrer"}
                  className="font-medium text-foreground underline underline-offset-2"
                >
                  {offer.source.name}
                </a>
                {offer.lastVerifiedAt ? ` · Verificado el ${offer.lastVerifiedAt.slice(0, 10)}` : ""}
              </p>
              <p>
                <Link
                  href={offerDomain ? `/empresas/retirar?domain=${encodeURIComponent(offerDomain)}` : "/empresas/retirar"}
                  className="inline-flex min-h-7 items-center text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
                >
                  ¿Eres de esta empresa? Pide el retiro
                </Link>
              </p>
              {offer.alsoPublishedOn && offer.alsoPublishedOn.length > 0 && (
                <p>
                  También publicado en:{" "}
                  {offer.alsoPublishedOn.map((alt, idx) => (
                    <span key={`${alt.id}-${alt.url}`}>
                      {idx > 0 ? ", " : ""}
                      <a
                        href={alt.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline underline-offset-2"
                      >
                        {alt.name}
                      </a>
                    </span>
                  ))}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href={`/asistente?modo=entrevista&cargo=${encodeURIComponent(offer.title)}`}
                className="inline-flex min-h-11 items-center rounded-full border border-black/[0.12] bg-background px-4 text-xs font-medium text-foreground hover:border-black/25"
              >
                Preparar entrevista
              </Link>
              {isClosed ? (
                <Link
                  href="/empleos"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/85"
                >
                  <span>Explorar empleos vigentes</span>
                </Link>
              ) : restrictedOffer ? (
                <a
                  href={offer.url}
                  target="_blank"
                  rel="nofollow noopener"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/85"
                >
                  <span>Postular en {offer.source.name}</span>
                  <ExternalLinkIcon className="size-4" aria-hidden="true" />
                </a>
              ) : (
                <DirectApplyModal
                  offerId={offer.id}
                  offerTitle={offer.title}
                  companyName={offer.company || "Empresa publicada en el aviso"}
                  sourceName={offer.source.name}
                  offerUrl={offer.url}
                  isDirectOffer={isDirectOffer}
                />
              )}
            </div>
          </div>
        </footer>
      </article>

      {isClosed && similarOffers.length >= 3 && (
        <section className="mt-8 space-y-4">
          <h2 className="text-lg font-semibold text-foreground">Ofertas similares vigentes</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {similarOffers.map((sim) => (
              <li key={sim.id} className="rounded-2xl border border-black/[0.09] bg-background p-4">
                <Link href={`/empleos/aviso/${encodeURIComponent(sim.id)}`} className="block space-y-1">
                  <h3 className="text-sm font-semibold text-foreground hover:underline">{sim.title}</h3>
                  <p className="text-xs text-muted-foreground">
                    {sim.company || "Empresa"} · {sim.comuna || (sim.regionSlug ? regionName(sim.regionSlug) : sim.coverage) || "Chile"}
                  </p>
                  <p className="text-xs text-muted-foreground">{salaryLabel(sim.salary)}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {isClosed && (
        <OtherPortalsBlock
          cargo={offer.title}
          cargoSlug={offer.cargoSlug}
          ciudad={offer.comuna || regionLabel || "Chile"}
          regionSlug={offer.regionSlug}
          pagina={`/empleos/aviso/${offer.id}`}
          isPublicSector={offer.source.id === "adp-serviciocivil" || offer.source.id === "empleos-publicos"}
        />
      )}
    </main>
  )
}

export default function AvisoDetailPage({ params }: Props) {
  return (
    <Suspense fallback={<LoadingRows rows={6} label="Cargando detalle del aviso" />}>
      <OfferDetailContent params={params} />
    </Suspense>
  )
}
