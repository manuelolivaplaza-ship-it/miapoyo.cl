"use client"

import { ArrowUpRightIcon, BookmarkIcon, CheckIcon, FileTextIcon, SparklesIcon } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { track } from "@/lib/analytics"
import { contractLabels, jobStatusLabels, seniorityLabels, type JobStatus } from "@/lib/jobs/catalog-model"
import { salaryLabel } from "@/lib/jobs/catalog-normalize"
import type { RankedJob } from "@/lib/jobs/search-ranking"
import { modalityLabels, scheduleLabels } from "@/lib/jobs/types"

const estados = Object.keys(jobStatusLabels) as JobStatus[]

export function PersonalizedOfferCard({ job, state, regionName, onState, showScore = true, alternative, noticeId, onAdapt }: {
  job: RankedJob; state?: JobStatus; regionName: string | undefined; onState: (state: JobStatus) => void; showScore?: boolean
  alternative?: boolean; noticeId?: string; onAdapt?: () => void
}) {
  const { offer } = job
  const [explanation, setExplanation] = useState<string[]>()
  const [notice, setNotice] = useState("")
  const [busy, setBusy] = useState(false)
  const [seen, setSeen] = useState(false)
  const detail = [
    offer.modality === "no_informada"
      ? "Modalidad no informada"
      : offer.modality
        ? modalityLabels[offer.modality]
        : undefined,
    offer.modality === "remoto"
      ? offer.coverage
      : [offer.comuna, regionName].filter(Boolean).join(", ") || "Ubicación por confirmar",
    offer.schedule ? scheduleLabels[offer.schedule] : offer.contract ? contractLabels[offer.contract] : "Jornada sin informar",
    offer.minYears !== undefined
      ? `${offer.minYears} ${offer.minYears === 1 ? "año" : "años"} de experiencia`
      : offer.seniority ? "Experiencia " + seniorityLabels[offer.seniority].toLowerCase() : undefined,
  ].filter(Boolean)
  const important = new Set(job.missingRequired)
  const otherSkills = job.missing.filter((skill) => !important.has(skill))

  async function askAi() {
    setBusy(true)
    setNotice("")
    try {
      const result = await fetch("/api/empleos/explicar", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reasons: job.reasons, consent: true }),
      })
      const data = await result.json()
      if (!result.ok) { setNotice(data.message ?? "No se pudo consultar la IA."); return }
      if (Array.isArray(data.indices)) {
        setExplanation(data.indices.filter((index: unknown) => typeof index === "number")
          .map((index: number) => job.reasons[index]).filter(Boolean))
      }
    } catch { setNotice("No se pudo consultar la IA. Puedes revisar el calce original.") }
    finally { setBusy(false) }
  }

  function recordMatch() {
    if (seen) return
    setSeen(true)
    track("job_match_view", { source: offer.source.id, range: job.high ? "alto" : job.partial ? "parcial" : job.score >= 55 ? "medio" : "bajo" })
  }

  return (
    <article id={"oferta-" + offer.id} tabIndex={-1} className="scroll-mt-24 rounded-2xl border bg-background p-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-muted-foreground wrap-anywhere">
            {offer.company.trim() || `Fuente: ${offer.source.name}`}
          </p>
          <h3 className="mt-1 text-lg font-semibold wrap-anywhere sm:text-xl">{offer.title}</h3>
          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{detail.join(" · ")}</p>
        </div>
        {showScore && (
          <div className="shrink-0 rounded-xl bg-muted px-2.5 py-2 text-center">
            <strong className="block text-xl leading-none font-semibold tabular-nums">{job.score}<span className="sr-only"> de 100</span></strong>
            <span className="text-xs text-muted-foreground">{job.partial ? "Calce parcial" : job.high ? "Calce alto" : "Calce"}</span>
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span className={offer.salary ? "font-medium text-foreground" : ""}>{salaryLabel(offer.salary)}</span>
        <time dateTime={offer.datePosted}>{new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(offer.datePosted + "T12:00:00Z"))}</time>
        <a href={offer.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center underline underline-offset-4">{offer.source.name}</a>
        {alternative && <span className="rounded-md border px-1.5 py-1">Otro cargo</span>}
        {offer.availability === "unknown" && <span className="rounded-md border px-1.5 py-1">Vigencia por confirmar</span>}
        {state && <span className="rounded-md bg-muted px-1.5 py-1 lg:hidden">{jobStatusLabels[state]}</span>}
      </div>

      {showScore && job.reasons.length > 0 && (
        <div className="mt-1.5 rounded-xl border bg-muted/45 px-3 py-2.5">
          <p className="text-sm leading-relaxed text-foreground/85">{job.reasons.slice(0, 2).join(" ")}</p>
          <details className="mt-1" onToggle={(event) => { if (event.currentTarget.open) recordMatch() }}>
            <summary className="min-h-10 py-2.5 text-xs font-medium">Ver detalle del calce</summary>
            <div className="space-y-2.5 pb-1">
              <p className="text-xs leading-relaxed text-muted-foreground">{job.reasons.join(" ")}</p>
              {job.missingRequired.length > 0 && (
                <div>
                  <p className="text-xs font-medium">Requisitos que faltan en tu perfil</p>
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {job.missingRequired.slice(0, 12).map((skill) => <li key={skill} className="rounded-full border bg-background px-2 py-1 text-xs">{skill}</li>)}
                  </ul>
                </div>
              )}
              {otherSkills.length > 0 && <p className="text-xs leading-relaxed text-muted-foreground">
                Otras habilidades que menciona el aviso · {otherSkills.slice(0, 12).join(", ")}.
              </p>}
              {!!offer.description && <p className="line-clamp-3 text-xs leading-relaxed text-muted-foreground">{offer.description}</p>}
              {job.reasons.length > 1 && (
                <div className="rounded-xl border bg-background p-2.5">
                  <p className="text-xs text-muted-foreground">Al pedir el resumen autorizas procesar las razones del calce con nuestro servicio de IA. Tu CV, correo y nombre se quedan en MiApoyo.</p>
                  <Button type="button" variant="ghost" className="mt-1 h-10 px-2 text-xs" onClick={() => void askAi()} disabled={busy}>
                    <SparklesIcon aria-hidden="true" /> {busy ? "Preparando…" : "Resumir con IA"}
                  </Button>
                  {notice && <p role="status" className="text-xs">{notice}</p>}
                  {explanation?.length && <p role="status" className="text-xs leading-relaxed"><strong>Resumen de IA</strong> {explanation.join(" ")}</p>}
                </div>
              )}
            </div>
          </details>
        </div>
      )}
      <div className="mt-4 grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)_2.75rem] gap-1.5 sm:flex sm:flex-wrap sm:gap-2">
        <Button asChild className="h-11 rounded-xl px-1 text-xs sm:px-4 sm:text-sm lg:h-10 lg:rounded-full">
          <a href={offer.url} target="_blank" rel="noopener noreferrer" onClick={() => track("job_apply_click", { source: offer.source.id })}>
            Postular <ArrowUpRightIcon aria-hidden="true" /><span className="sr-only"> (abre el aviso original en otra pestaña)</span>
          </a>
        </Button>
        <Button asChild variant="outline" className="h-11 rounded-xl px-1 text-xs sm:px-3 sm:text-sm lg:h-10 lg:rounded-full">
          <Link href={{ pathname: "/cv/crear/editor", query: { oferta: offer.id, ...(noticeId ? { aviso: noticeId } : {}) } }} prefetch={false}
            onNavigate={onAdapt} onClick={() => track("job_cv_adapt", { source: offer.source.id })}>
            <FileTextIcon className="hidden sm:block" aria-hidden="true" /> Adaptar mi CV<span className="sr-only"> a esta oferta</span>
          </Link>
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="outline" aria-label={state ? jobStatusLabels[state] + ". Cambiar estado" : "Guardar o cambiar estado"}
              className="size-11 rounded-xl p-0 lg:h-10 lg:w-auto lg:rounded-full lg:border-transparent lg:px-3">
              {state && state !== "descartada" ? <CheckIcon aria-hidden="true" /> : <BookmarkIcon aria-hidden="true" />}
              <span className="hidden lg:inline">{state ? jobStatusLabels[state] : "Guardar o cambiar estado"}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48 rounded-xl">
            {estados.map((status) => (
              <DropdownMenuItem key={status} className="min-h-10" onSelect={() => onState(status)}>
                {status === "guardada" ? "Guardar oferta" : status === "postule" ? "Marcar postulé" : status === "entrevista" ? "Marcar entrevista" : "Descartar oferta"}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </article>
  )
}
