"use client"

import {
  AlertTriangleIcon,
  ArrowUpRightIcon,
  BookmarkIcon,
  Building2Icon,
  CheckCircle2Icon,
  ClockIcon,
  EyeOffIcon,
  MapPinIcon,
  ShieldCheckIcon,
  SparklesIcon,
} from "lucide-react"
import Link from "next/link"
import { track } from "@/lib/analytics"
import type { FitEntry } from "@/lib/encaje/types"
import { formatCLP } from "@/lib/format"
import type { JobCardOffer, JobSalaryReference } from "@/components/jobs/empleos-hub-studio"
import { catalogScheduleLabels, contractLabels, type JobStatus } from "@/lib/jobs/catalog-model"
import { salaryLabel } from "@/lib/jobs/catalog-normalize"
import { formatPostedDaysAgoEs } from "@/lib/jobs/freshness"
import { classifyOfferSource, formatSourceChipLabel, isConsultoraOffer } from "@/lib/jobs/search-engine"
import { programbiUrl } from "@/lib/programbi"
import { cn } from "@/lib/utils"

const rtf = new Intl.RelativeTimeFormat("es-CL", { numeric: "auto" })

export function formatRelativeTimeEs(isoOrDate: string, nowMs: number): string {
  if (!isoOrDate || !nowMs) return ""
  const targetMs = isoOrDate.includes("T") ? Date.parse(isoOrDate) : Date.parse(`${isoOrDate}T12:00:00Z`)
  if (!Number.isFinite(targetMs)) return ""
  const diffHours = Math.round((targetMs - nowMs) / 3_600_000)
  if (Math.abs(diffHours) < 1) return "hace menos de 1 h"
  if (Math.abs(diffHours) < 24) return rtf.format(diffHours, "hour")
  const diffDays = Math.round((targetMs - nowMs) / 86_400_000)
  if (Math.abs(diffDays) < 30) return rtf.format(diffDays, "day")
  const diffMonths = Math.round(diffDays / 30)
  return rtf.format(diffMonths, "month")
}

function companyMonogram(company: string): string {
  const clean = company.trim()
  if (!clean) return "EM"
  const parts = clean.split(/\s+/).filter(Boolean)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase()
}

export interface JobCardV5Props {
  offer: JobCardOffer
  regionName?: string
  salaryRef: JobSalaryReference | null
  matchScore?: number | null
  lacksRequirements?: boolean
  /** Puntaje de encaje calculado en el servidor, con su explicación. */
  fit?: FitEntry | null
  status?: JobStatus
  nowMs: number
  isSelected?: boolean
  isFocused?: boolean
  onSelect: () => void
  onToggleSave: () => void
  onDismiss: () => void
  onDirectApply?: () => void
  /** Clic en postular (señal de feedback del encaje). */
  onApplyClick?: () => void
}

export function JobCardV5({
  offer,
  regionName,
  salaryRef,
  matchScore,
  lacksRequirements,
  fit,
  status,
  nowMs,
  isSelected = false,
  isFocused = false,
  onSelect,
  onToggleSave,
  onDismiss,
  onDirectApply,
  onApplyClick,
}: JobCardV5Props) {
  const sourceKind = classifyOfferSource(offer)
  const consultora = isConsultoraOffer(offer)
  const sourceChip = formatSourceChipLabel(offer)
  const isSaved = status === "guardada" || status === "postule" || status === "entrevista"
  const isDirect = sourceKind === "directa"

  const locationText =
    offer.modality === "remoto"
      ? offer.isInternationalRemote
        ? "Remoto internacional"
        : "Remoto (acepta Chile)"
      : [offer.comuna, regionName].filter(Boolean).join(", ") || "Ubicación por confirmar"
  const modalityLabel =
    offer.modality === "remoto"
      ? "Remoto"
      : offer.modality === "hibrido"
        ? "Híbrido"
        : offer.modality === "presencial"
          ? "Presencial"
          : "Modalidad no informada"

  const publishedSalary = offer.salary ? salaryLabel(offer.salary) : null
  const estimatedSalary = !publishedSalary && salaryRef ? `Estimado · grupo INE (${formatCLP(salaryRef.p50)})` : null
  const postedRel = formatPostedDaysAgoEs(offer.datePosted, nowMs)
  const verifiedRel = offer.lastVerifiedAt ? formatRelativeTimeEs(offer.lastVerifiedAt, nowMs) : ""

  return (
    <article
      data-offer-id={offer.id}
      className={cn(
        "group relative rounded-2xl border bg-background p-4 transition-colors sm:p-5",
        isSelected
          ? "border-foreground ring-1 ring-foreground"
          : isFocused
            ? "border-foreground/50 bg-muted/20"
            : "border-black/[0.1] hover:border-black/[0.24]",
      )}
    >
      <div className="flex items-start gap-3.5 max-md:gap-3">
        {/* Monograma de empresa (sin imágenes externas ni stock) */}
        <div
          aria-hidden="true"
          className="flex size-11 shrink-0 max-md:size-10 items-center justify-center rounded-xl border border-black/[0.1] bg-muted/50 text-xs font-semibold tracking-tight text-foreground"
        >
          {consultora ? <Building2Icon className="size-4 text-muted-foreground" /> : companyMonogram(offer.company)}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <button
                type="button"
                onClick={onSelect}
                className="text-left focus-visible:outline-none focus-visible:underline max-md:after:absolute max-md:after:inset-0 max-md:after:rounded-2xl max-md:after:content-['']"
              >
                <h3 className="text-base font-semibold leading-snug text-foreground group-hover:underline">
                  {offer.title}
                </h3>
              </button>

              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                <span className="font-medium text-foreground/90">
                  {offer.company.trim() || `Fuente: ${offer.source.name}`}
                </span>
                {offer.verifiedEmployer && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-black/[0.12] bg-muted/40 px-2 py-0.5 text-[11px] font-medium text-foreground">
                    <ShieldCheckIcon className="size-3" aria-hidden="true" />
                    <span>Verificada</span>
                  </span>
                )}
                {consultora && (
                  <span className="inline-flex items-center rounded-full border border-black/[0.1] bg-muted/30 px-2 py-0.5 text-[11px] text-muted-foreground">
                    Consultora · empresa cliente no informada
                  </span>
                )}
              </div>
            </div>

            {/* Guardar y descartar */}
            <div className="flex shrink-0 items-center gap-1 max-md:hidden">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onToggleSave()
                }}
                aria-pressed={isSaved}
                aria-label={isSaved ? "Quitar de guardados" : "Guardar aviso"}
                className={cn(
                  "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors",
                  isSaved
                    ? "border-foreground bg-foreground text-background"
                    : "border-black/[0.12] bg-background text-foreground hover:bg-muted/60",
                )}
              >
                <BookmarkIcon className="size-3.5" aria-hidden="true" />
                <span>{isSaved ? "Guardado" : "Guardar"}</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onDismiss()
                }}
                aria-label="Ocultar aviso"
                title="Ocultar aviso"
                className="flex size-9 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <EyeOffIcon className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Ubicación y frescura */}
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <MapPinIcon className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{locationText}</span>
            </span>
            {postedRel && (
              <span className="inline-flex items-center gap-1">
                <ClockIcon className="size-3.5 shrink-0" aria-hidden="true" />
                <span>{postedRel}</span>
              </span>
            )}
            {verifiedRel && (
              <span className="inline-flex items-center gap-1 text-[11px] max-md:hidden">
                <CheckCircle2Icon className="size-3 shrink-0" aria-hidden="true" />
                <span>Verificado {verifiedRel}</span>
              </span>
            )}
          </div>

          {/* Alerta de estafa si existe */}
          {offer.scamFlags && offer.scamFlags.length > 0 && (
            <div className="mt-2.5 flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900">
              <AlertTriangleIcon className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{offer.scamFlags[0].message}</span>
            </div>
          )}

          {/* Chips de condiciones y sueldo */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {publishedSalary ? (
              <span className="inline-flex items-center rounded-full border border-emerald-700/25 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-900">
                {publishedSalary}
              </span>
            ) : estimatedSalary ? (
              <span
                title={`Referencia mediana INE (${salaryRef?.groupShortName ?? salaryRef?.groupName ?? "grupo ocupacional"}). No es un sueldo confirmado por la empresa.`}
                className="inline-flex cursor-help items-center rounded-full border border-black/[0.08] bg-muted/60 px-2.5 py-0.5 text-xs text-muted-foreground"
              >
                {estimatedSalary}
              </span>
            ) : null}

            {!fit && typeof matchScore === "number" && !lacksRequirements && (
              <span className="inline-flex items-center gap-1 rounded-full border border-black/[0.14] bg-foreground px-2.5 py-0.5 text-xs font-medium text-background">
                <SparklesIcon className="size-3" aria-hidden="true" />
                <span>Calce {Math.round(matchScore)} %</span>
              </span>
            )}

            {offer.modality && (
              <span className="inline-flex items-center rounded-full border border-black/[0.1] bg-background px-2.5 py-0.5 text-xs text-foreground">
                {modalityLabel}
              </span>
            )}
            {offer.schedule && (
              <span className="inline-flex items-center rounded-full border border-black/[0.1] bg-background px-2.5 py-0.5 text-xs text-foreground">
                {catalogScheduleLabels[offer.schedule]}
              </span>
            )}
            {offer.contract && (
              <span className="inline-flex items-center rounded-full border border-black/[0.1] bg-background px-2.5 py-0.5 text-xs text-foreground">
                {contractLabels[offer.contract]}
              </span>
            )}
            {offer.weeklyHours !== undefined && (
              <span className="inline-flex items-center rounded-full border border-black/[0.1] bg-background px-2.5 py-0.5 text-xs text-foreground">
                {offer.weeklyHours} h/sem
              </span>
            )}
            <span className="inline-flex items-center rounded-full border border-black/[0.08] bg-muted/40 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
              {sourceChip}
            </span>
            {offer.isInternationalRemote && (offer.requiresEnglish || offer.language === "en") && (
              <span className="inline-flex items-center rounded-full border border-black/[0.1] bg-background px-2.5 py-0.5 text-[11px] font-medium text-foreground">
                Requiere inglés
              </span>
            )}
            {offer.source.id === "himalayas" && (
              <a
                href={offer.sourceListingUrl || "https://himalayas.app"}
                target="_blank"
                rel="noopener"
                className="relative z-10 inline-flex items-center rounded-full border border-black/[0.08] bg-background px-2.5 py-0.5 text-[11px] font-medium text-foreground underline underline-offset-2 hover:no-underline"
              >
                Fuente: Himalayas
              </a>
            )}
            {offer.source.id === "remoteok" && (
              <a
                href={offer.sourceListingUrl || offer.url}
                target="_blank"
                rel="noopener"
                className="relative z-10 inline-flex items-center rounded-full border border-black/[0.08] bg-background px-2.5 py-0.5 text-[11px] font-medium text-foreground underline underline-offset-2 hover:no-underline"
              >
                Fuente: Remote OK
              </a>
            )}
          </div>

          {fit && <FitExplanation fit={fit} linkCourses={sourceKind !== "getonboard"} />}

          {/* Acciones */}
          <div className="relative z-10 mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.07] pt-3 max-md:-ml-[3.25rem] max-md:flex-nowrap">
            <div className="flex flex-wrap items-center gap-2 max-md:min-w-0 max-md:flex-1 max-md:flex-nowrap">
              {isDirect && onDirectApply ? (
                <button
                  type="button"
                  onClick={() => {
                    track("job_apply_click", {
                      offer_id: offer.id,
                      source: offer.source.id,
                      mode: "one_click",
                    })
                    onApplyClick?.()
                    onDirectApply()
                  }}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-foreground px-4 text-xs font-medium text-background transition-opacity hover:opacity-90 max-md:min-h-11 max-md:flex-1 max-md:justify-center max-md:text-sm"
                >
                  <span>Postular con un clic</span>
                </button>
              ) : (
                <a
                  href={offer.url}
                  target="_blank"
                  rel="nofollow noopener noreferrer"
                  onClick={() => {
                    track("job_apply_click", {
                      offer_id: offer.id,
                      source: offer.source.id,
                      mode: "external",
                    })
                    onApplyClick?.()
                  }}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-foreground px-4 text-xs font-medium text-background transition-opacity hover:opacity-90 max-md:min-h-11 max-md:flex-1 max-md:justify-center max-md:text-sm"
                >
                  <span className="max-md:hidden">Postular en el sitio de la empresa</span>
                  <span className="md:hidden">Postular</span>
                  <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                </a>
              )}

              <button
                type="button"
                onClick={onSelect}
                className="inline-flex min-h-9 items-center rounded-full border border-black/[0.12] px-3.5 text-xs font-medium text-foreground hover:bg-muted/60 max-md:hidden"
              >
                Ver detalle
              </button>
            </div>

            {/* En teléfonos guardar y ocultar viven aquí, al alcance del pulgar. */}
            <div className="flex shrink-0 items-center gap-2 md:hidden">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onToggleSave()
                }}
                aria-pressed={isSaved}
                aria-label={isSaved ? "Quitar de guardados" : "Guardar aviso"}
                className={cn(
                  "flex size-11 items-center justify-center rounded-full border transition-colors",
                  isSaved ? "border-foreground bg-foreground text-background" : "border-black/[0.12] bg-background text-foreground active:bg-muted",
                )}
              >
                <BookmarkIcon className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onDismiss()
                }}
                aria-label="Ocultar aviso"
                className="flex size-11 items-center justify-center rounded-full border border-black/[0.12] text-muted-foreground active:bg-muted"
              >
                <EyeOffIcon className="size-4" aria-hidden="true" />
              </button>
            </div>

            <Link
              href={`/empresas/retirar?aviso=${encodeURIComponent(offer.id)}`}
              className="inline-flex min-h-8 items-center text-[11px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline max-md:hidden"
            >
              Retirar aviso
            </Link>
          </div>
        </div>
      </div>
    </article>
  )
}

/** «Encajas 82%: tienes 5 de 7 habilidades; te faltan Power BI y SQL», con enlace al curso de ProgramBI. */
function FitExplanation({ fit, linkCourses }: { fit: FitEntry; linkCourses: boolean }) {
  const cut = fit.e.indexOf("; te falt")
  const shown = cut >= 0 ? fit.m.slice(0, 2) : []
  const extra = Math.max(0, fit.t - fit.h - shown.length)
  return (
    <p className="relative z-10 mt-2.5 text-xs text-muted-foreground">
      {cut >= 0 ? fit.e.slice(0, cut) : fit.e}
      {shown.length > 0 && (
        <>
          {`; te ${fit.t - fit.h === 1 ? "falta" : "faltan"} `}
          {shown.map((m, i) => (
            <span key={m.l}>
              {i > 0 && (i === shown.length - 1 && extra === 0 ? " y " : ", ")}
              {linkCourses && m.c ? (
                <a
                  href={programbiUrl("empleos-encaje", m.c.path, m.c.id)}
                  target="_blank"
                  rel="noopener"
                  className="font-medium text-foreground underline underline-offset-2 hover:no-underline"
                >
                  {m.l}
                </a>
              ) : (
                m.l
              )}
            </span>
          ))}
          {extra > 0 && ` y ${extra} más`}
        </>
      )}
    </p>
  )
}
