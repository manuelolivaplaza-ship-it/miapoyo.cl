"use client"

import {
  AlertTriangleIcon,
  ArrowUpRightIcon,
  BookmarkIcon,
  CheckCircle2Icon,
  ClockIcon,
  FlagIcon,
  MapPinIcon,
  ScaleIcon,
  ShieldCheckIcon,
  SparklesIcon,
  XIcon,
} from "lucide-react"
import Link from "next/link"
import { useEffect, useRef } from "react"
import { CompanyLogo } from "@/components/jobs/company-logo"
import type { JobCardOffer, JobSalaryReference } from "@/components/jobs/empleos-hub-studio"
import { formatRelativeTimeEs } from "@/components/jobs/job-card-v5"
import { track } from "@/lib/analytics"
import { formatPostedDaysAgoEs } from "@/lib/jobs/freshness"
import { formatCLP } from "@/lib/format"
import { catalogScheduleLabels, contractLabels, type JobStatus } from "@/lib/jobs/catalog-model"
import { salaryLabel } from "@/lib/jobs/catalog-normalize"
import {
  classifyOfferSource,
  formatSourceChipLabel,
  isConsultoraOffer,
  isProgramBiGetOnBoardCoursesEnabled,
} from "@/lib/jobs/search-engine"
import { courseRecommendationsForMissing, type RankedJob } from "@/lib/jobs/search-ranking"
import { modalityLabels } from "@/lib/jobs/types"
import { programbiUrl } from "@/lib/programbi"
import { cn } from "@/lib/utils"

interface JobDetailSheetProps {
  offer: JobCardOffer | null
  regionName?: string
  salaryRef: JobSalaryReference | null
  matchInfo?: RankedJob | null
  status?: JobStatus
  nowMs: number
  isComparing: boolean
  onClose: () => void
  onToggleSave: () => void
  onToggleCompare: () => void
  onDirectApply?: () => void
  onOpenReport: () => void
}

function DetailBody({
  offer,
  regionName,
  salaryRef,
  matchInfo,
  status,
  nowMs,
  isComparing,
  onToggleSave,
  onToggleCompare,
  onOpenReport,
}: Omit<JobDetailSheetProps, "offer" | "onClose" | "onDirectApply"> & { offer: JobCardOffer }) {
  const sourceKind = classifyOfferSource(offer)
  const consultora = isConsultoraOffer(offer)
  const sourceChip = formatSourceChipLabel(offer)
  const isSaved = status === "guardada" || status === "postule" || status === "entrevista"
  const publishedSalary = offer.salary ? salaryLabel(offer.salary) : null
  const postedRel = formatPostedDaysAgoEs(offer.datePosted, nowMs)
  const verifiedRel = offer.lastVerifiedAt ? formatRelativeTimeEs(offer.lastVerifiedAt, nowMs) : ""
  const locationText =
    offer.modality === "remoto"
      ? offer.isInternationalRemote
        ? "Remoto internacional"
        : "Remoto (acepta Chile)"
      : [offer.comuna, regionName].filter(Boolean).join(", ") || "Ubicación por confirmar"

  // Regla estricta: bloque de cursos ProgramBI apagado en Get on Board salvo interruptor explícito.
  const allowCoursesForOffer = sourceKind !== "getonboard" || isProgramBiGetOnBoardCoursesEnabled()
  const recommendedCourses =
    allowCoursesForOffer && matchInfo && matchInfo.missingRequired.length > 0
      ? courseRecommendationsForMissing(matchInfo.missingRequired).slice(0, 2)
      : []

  return (
    <div className="grid gap-5">
      <div className="grid gap-2">
        <div className="flex items-center gap-3">
          <CompanyLogo
            name={offer.company.trim() || offer.source.name}
            logoUrl={offer.companyLogoUrl}
            logoUrl192={offer.companyLogoUrl192}
            size="md"
          />
          <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="font-medium text-foreground">
              {offer.company.trim() || `Fuente: ${offer.source.name}`}
            </span>
          {offer.verifiedEmployer && (
            <span className="inline-flex items-center gap-1 rounded-full border border-black/[0.12] bg-muted/40 px-2 py-0.5 text-[11px] font-medium text-foreground">
              <ShieldCheckIcon className="size-3" aria-hidden="true" />
              <span>Verificada</span>
            </span>
          )}
          <span className="rounded-full border border-black/[0.08] bg-muted/40 px-2 py-0.5 text-[11px]">
            {sourceChip}
          </span>
          {offer.isInternationalRemote && (offer.requiresEnglish || offer.language === "en") && (
            <span className="rounded-full border border-black/[0.1] bg-background px-2 py-0.5 text-[11px] font-medium text-foreground">
              Requiere inglés
            </span>
          )}
          {offer.source.id === "himalayas" && (
            <a
              href={offer.sourceListingUrl || "https://himalayas.app"}
              target="_blank"
              rel="noopener"
              className="rounded-full border border-black/[0.08] bg-background px-2 py-0.5 text-[11px] font-medium text-foreground underline underline-offset-2"
            >
              Fuente: Himalayas
            </a>
          )}
          {offer.source.id === "remoteok" && (
            <a
              href={offer.sourceListingUrl || offer.url}
              target="_blank"
              rel="noopener"
              className="rounded-full border border-black/[0.08] bg-background px-2 py-0.5 text-[11px] font-medium text-foreground underline underline-offset-2"
            >
              Fuente: Remote OK
            </a>
          )}
          </div>
        </div>

        <h2 className="display text-2xl leading-tight text-foreground">{offer.title}</h2>

        {consultora && (
          <p className="rounded-xl border border-black/[0.08] bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
            Consultora · empresa cliente no informada.
          </p>
        )}

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <MapPinIcon className="size-3.5" aria-hidden="true" />
            <span>{locationText}</span>
          </span>
          {postedRel && (
            <span className="inline-flex items-center gap-1">
              <ClockIcon className="size-3.5" aria-hidden="true" />
              <span>{postedRel}</span>
            </span>
          )}
          {verifiedRel && (
            <span className="inline-flex items-center gap-1">
              <CheckCircle2Icon className="size-3.5" aria-hidden="true" />
              <span>Verificado {verifiedRel}</span>
            </span>
          )}
        </div>
      </div>

      {/* Sueldo */}
      <div className="rounded-xl border border-black/[0.09] bg-muted/20 p-3.5">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Remuneración
        </p>
        {publishedSalary ? (
          <p className="mt-1 text-sm font-semibold text-emerald-900">{publishedSalary}</p>
        ) : salaryRef ? (
          <div className="mt-1 grid gap-1">
            <p className="text-sm font-medium text-foreground">
              Estimado · grupo INE: {formatCLP(salaryRef.p50)} / mes
            </p>
            <p className="text-xs text-muted-foreground">
              Mediana de referencia según ESI {salaryRef.esiYear ?? 2024} ({salaryRef.groupShortName ?? salaryRef.groupName}, {salaryRef.regionLabel}).{" "}
              <Link href="/metodologia" className="underline underline-offset-2 hover:text-foreground">
                Ver metodología
              </Link>
            </p>
          </div>
        ) : (
          <p className="mt-1 text-xs text-muted-foreground">Sueldo no informado en el aviso.</p>
        )}
      </div>

      {/* Condiciones */}
      <div className="flex flex-wrap gap-1.5">
        {offer.modality && (
          <span className="rounded-full border border-black/[0.1] px-2.5 py-1 text-xs text-foreground">
            {modalityLabels[offer.modality]}
          </span>
        )}
        {offer.schedule && (
          <span className="rounded-full border border-black/[0.1] px-2.5 py-1 text-xs text-foreground">
            {catalogScheduleLabels[offer.schedule]}
          </span>
        )}
        {offer.contract && (
          <span className="rounded-full border border-black/[0.1] px-2.5 py-1 text-xs text-foreground">
            {contractLabels[offer.contract]}
          </span>
        )}
        {offer.weeklyHours !== undefined && (
          <span className="rounded-full border border-black/[0.1] px-2.5 py-1 text-xs text-foreground">
            {offer.weeklyHours} h/sem
          </span>
        )}
        {offer.inclusionLaw21015 && (
          <span className="rounded-full border border-black/[0.1] px-2.5 py-1 text-xs text-foreground">
            Ley 21.015 (Inclusión)
          </span>
        )}
        {offer.noExperience && (
          <span className="rounded-full border border-black/[0.1] px-2.5 py-1 text-xs text-foreground">
            Sin experiencia
          </span>
        )}
        {offer.firstJob && (
          <span className="rounded-full border border-black/[0.1] px-2.5 py-1 text-xs text-foreground">
            Primer empleo
          </span>
        )}
      </div>

      {/* Calce con CV */}
      {matchInfo && !matchInfo.lacksRequirements && (
        <div className="grid gap-2 rounded-xl border border-black/[0.1] bg-background p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <SparklesIcon className="size-3.5" aria-hidden="true" />
              <span>Calce con tu perfil</span>
            </span>
            <span className="rounded-full bg-foreground px-2.5 py-0.5 text-xs font-semibold text-background">
              {Math.round(matchInfo.score)} %
            </span>
          </div>
          {matchInfo.calza.length > 0 && (
            <ul className="grid gap-1 text-xs text-foreground">
              {matchInfo.calza.map((item) => (
                <li key={item}>· {item}</li>
              ))}
            </ul>
          )}
          {matchInfo.teFalta.length > 0 && (
            <ul className="grid gap-1 text-xs text-muted-foreground">
              {matchInfo.teFalta.map((item) => (
                <li key={item}>· Por reforzar: {item}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Habilidades */}
      {offer.skills.length > 0 && (
        <div className="grid gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Habilidades mencionadas
          </p>
          <div className="flex flex-wrap gap-1.5">
            {offer.skills.map((skill) => (
              <span
                key={skill}
                className="rounded-full border border-black/[0.08] bg-muted/40 px-2.5 py-0.5 text-xs text-foreground"
              >
                {skill}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Brechas formativas ProgramBI (prohibido en Get on Board) */}
      {recommendedCourses.length > 0 && (
        <div className="grid gap-2 rounded-xl border border-black/[0.1] bg-muted/20 p-3.5">
          <p className="text-xs font-semibold text-foreground">
            Cursos cortos para cerrar brechas de este aviso
          </p>
          <div className="grid gap-2">
            {recommendedCourses.map((course) => (
              <a
                key={course.id}
                href={programbiUrl("empleos-brecha", course.path, course.id)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => track("job_course_click", { course_id: course.id, offer_id: offer.id })}
                className="flex items-center justify-between gap-2 rounded-lg border border-black/[0.08] bg-background px-3 py-2 text-xs hover:border-foreground/40"
              >
                <span className="font-medium text-foreground">{course.title}</span>
                <ArrowUpRightIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Alertas de estafa */}
      {offer.scamFlags && offer.scamFlags.length > 0 && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
          <AlertTriangleIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>{offer.scamFlags[0].message}</p>
        </div>
      )}

      {/* Acciones secundarias */}
      <div className="flex flex-wrap items-center gap-2 border-t border-black/[0.07] pt-3">
        <button
          type="button"
          onClick={onToggleSave}
          aria-pressed={isSaved}
          className={cn(
            "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors",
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
          onClick={onToggleCompare}
          aria-pressed={isComparing}
          className={cn(
            "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors",
            isComparing
              ? "border-black/30 bg-muted text-foreground"
              : "border-black/[0.12] bg-background text-foreground hover:bg-muted/60",
          )}
        >
          <ScaleIcon className="size-3.5" aria-hidden="true" />
          <span>{isComparing ? "En comparador" : "Comparar"}</span>
        </button>

        <button
          type="button"
          onClick={onOpenReport}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-black/[0.12] px-3.5 text-xs text-muted-foreground hover:text-foreground"
        >
          <FlagIcon className="size-3.5" aria-hidden="true" />
          <span>Reportar</span>
        </button>

        <Link
          href={`/empresas/retirar?aviso=${encodeURIComponent(offer.id)}`}
          className="ml-auto inline-flex min-h-9 items-center text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
        >
          Retirar aviso
        </Link>
      </div>
    </div>
  )
}

function ApplyButton({
  offer,
  onDirectApply,
}: {
  offer: JobCardOffer
  onDirectApply?: () => void
}) {
  const isDirect = classifyOfferSource(offer) === "directa"
  if (isDirect && onDirectApply) {
    return (
      <button
        type="button"
        onClick={() => {
          track("job_apply_click", {
            offer_id: offer.id,
            source: offer.source.id,
            mode: "one_click",
          })
          onDirectApply()
        }}
        className="flex min-h-11 w-full items-center justify-center rounded-full bg-foreground px-5 text-sm font-medium text-background transition-opacity hover:opacity-90"
      >
        Postular con un clic
      </button>
    )
  }

  return (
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
      }}
      className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-foreground px-5 text-sm font-medium text-background transition-opacity hover:opacity-90"
    >
      <span>Postular en el sitio de la empresa</span>
      <ArrowUpRightIcon className="size-4" aria-hidden="true" />
    </a>
  )
}

export function JobDetailSheet(props: JobDetailSheetProps) {
  const { offer, onClose, onDirectApply } = props
  const mobileCloseRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!offer) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose()
      }
    }
    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [offer, onClose])

  if (!offer) {
    return (
      <aside
        aria-label="Detalle del aviso"
        className="hidden xl:flex xl:sticky xl:top-20 xl:min-h-[24rem] xl:flex-col xl:items-center xl:justify-center xl:rounded-2xl xl:border xl:border-dashed xl:border-black/[0.14] xl:bg-muted/20 xl:p-6 xl:text-center"
      >
        <p className="text-sm font-medium text-foreground">Selecciona un aviso para ver el detalle</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Usa las teclas j y k para recorrer la lista o haz clic en una tarjeta.
        </p>
      </aside>
    )
  }

  return (
    <>
      {/* Panel fijo derecho en escritorio (xl+) */}
      <aside
        aria-label="Detalle del aviso seleccionado"
        className="hidden xl:flex xl:sticky xl:top-20 xl:max-h-[calc(100vh-6rem)] xl:flex-col xl:overflow-hidden xl:rounded-2xl xl:border xl:border-black/[0.12] xl:bg-background"
      >
        <div className="flex items-center justify-between border-b border-black/[0.08] px-5 py-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Detalle del aviso
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar detalle"
            className="flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <XIcon className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <DetailBody {...props} offer={offer} />
        </div>

        <div className="border-t border-black/[0.08] bg-background p-4">
          <ApplyButton offer={offer} onDirectApply={onDirectApply} />
        </div>
      </aside>

      {/* Sheet de pantalla completa en móvil/tablet (< xl) */}
      <div className="fixed inset-0 z-50 flex flex-col bg-background xl:hidden" role="dialog" aria-modal="true" aria-label={offer.title}>
        <div className="flex items-center justify-between border-b border-black/[0.08] px-4 py-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Detalle del aviso
          </span>
          <button
            ref={mobileCloseRef}
            type="button"
            onClick={onClose}
            aria-label="Cerrar detalle"
            className="flex size-9 items-center justify-center rounded-full border border-black/[0.12] text-foreground hover:bg-muted"
          >
            <XIcon className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-5">
          <DetailBody {...props} offer={offer} />
        </div>

        <div className="border-t border-black/[0.08] bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <ApplyButton offer={offer} onDirectApply={onDirectApply} />
        </div>
      </div>
    </>
  )
}
