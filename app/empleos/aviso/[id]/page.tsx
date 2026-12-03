import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  ArrowUpRightIcon,
  Building2Icon,
  CalendarIcon,
  GlobeIcon,
  ShieldCheckIcon,
} from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { JsonLd } from "@/components/site/json-ld"
import { LoadingRows } from "@/components/site/states"
import { cargos, groupName, regionName } from "@/lib/data/official"
import { salaryCells } from "@/lib/data/views"
import { formatCLP } from "@/lib/format"
import { getOfferById } from "@/lib/jobs/catalog"
import { catalogScheduleLabels, contractLabels } from "@/lib/jobs/catalog-model"
import { salaryLabel } from "@/lib/jobs/catalog-normalize"
import { modalityLabels } from "@/lib/jobs/types"
import { buildMetadata } from "@/lib/seo"
import { jobPostingLd } from "@/lib/structured-data/empleos"

type Props = { params: Promise<{ id: string }> }

export const instant = false

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const decodedId = decodeURIComponent(id)
  const offer = await getOfferById(decodedId)
  if (!offer) {
    return buildMetadata({
      title: "Aviso no disponible",
      description: "Este aviso ya no está vigente o fue retirado del catálogo.",
      path: `/empleos/aviso/${encodeURIComponent(decodedId)}`,
      noindex: true,
    })
  }
  const indexable = Boolean(offer.fullDescriptionAllowed && offer.availability === "active")
  return buildMetadata({
    title: `${offer.title}${offer.company ? ` en ${offer.company}` : ""}`.slice(0, 48),
    description: `Revisa sueldo, requisitos, modalidad y origen del aviso ${offer.title} en MiApoyo.cl.`,
    path: `/empleos/aviso/${encodeURIComponent(offer.id)}`,
    noindex: !indexable,
    ogKicker: "Empleo",
  })
}

async function OfferDetailContent({ params }: Props) {
  const { id } = await params
  const decodedId = decodeURIComponent(id)
  const offer = await getOfferById(decodedId)
  if (!offer) notFound()

  const regionLabel = offer.regionSlug ? regionName(offer.regionSlug) : undefined
  const targetRegion = offer.regionSlug || "nacional"
  const cargo = offer.cargoSlug ? cargos.find((c) => c.slug === offer.cargoSlug) : undefined
  const ciuo = cargo?.ciuo.code ?? offer.ciuoCode
  const cell = ciuo ? salaryCells(ciuo, targetRegion) ?? salaryCells(ciuo, "nacional") : null
  const majorGroup = ciuo ? ciuo.slice(0, 1) : undefined
  const groupCell = !cell && majorGroup ? salaryCells(majorGroup, targetRegion) ?? salaryCells(majorGroup, "nacional") : null
  const ineP50 = cell?.p50 ?? groupCell?.p50 ?? null
  const ineLabel = cargo?.name ?? (majorGroup ? groupName(majorGroup) : "Grupo ocupacional INE")

  const ld = jobPostingLd(offer, regionLabel)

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
        <header className="space-y-4 border-b border-black/[0.08] pb-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-black/[0.09] bg-[#FAFAFA] px-3 py-1 text-xs font-medium text-foreground">
              {offer.availability === "active" ? "Aviso vigente" : "Vigencia por confirmar"}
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
            {offer.employerSlug ? (
              <Link
                href={`/empresas/${offer.employerSlug}`}
                className="inline-flex items-center gap-1.5 font-medium text-foreground underline underline-offset-4 hover:no-underline"
              >
                <Building2Icon className="size-4" aria-hidden="true" />
                <span>{offer.company || "Empresa publicada en el aviso"}</span>
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                <Building2Icon className="size-4" aria-hidden="true" />
                <span>{offer.company || "Empresa publicada en el aviso"}</span>
              </span>
            )}
            {(offer.comuna || regionLabel || offer.coverage) && (
              <span>{[offer.comuna, regionLabel, offer.coverage].filter(Boolean).join(" · ")}</span>
            )}
            <span className="inline-flex items-center gap-1">
              <CalendarIcon className="size-3.5" aria-hidden="true" />
              Publicado el {offer.datePosted}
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
                  href={offer.source.terms}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-foreground underline underline-offset-2"
                >
                  {offer.source.name}
                </a>
                {offer.lastVerifiedAt ? ` · Verificado el ${offer.lastVerifiedAt.slice(0, 10)}` : ""}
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
                className="inline-flex min-h-11 items-center rounded-full border border-black/[0.12] bg-background px-4 text-xs font-medium text-foreground hover:border-foreground"
              >
                Preparar entrevista
              </Link>
              <a
                href={offer.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#121210] px-5 text-sm font-medium text-white hover:bg-[#121210]/85"
              >
                <span>Postular en {offer.source.name}</span>
                <ArrowUpRightIcon className="size-4" aria-hidden="true" />
              </a>
            </div>
          </div>
        </footer>
      </article>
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
