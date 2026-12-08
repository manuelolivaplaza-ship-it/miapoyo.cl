"use client"

import {
  ArrowUpRightIcon,
  BookmarkCheckIcon,
  BookmarkIcon,
  CheckCircle2Icon,
  CheckIcon,
  CopyIcon,
  FileTextIcon,
  Loader2Icon,
  MessagesSquareIcon,
  MinusIcon,
  PlusIcon,
  PenLineIcon,
} from "lucide-react"
import Link from "next/link"
import { useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Textarea } from "@/components/ui/textarea"
import { accountRequest, updateAccountProfile } from "@/lib/account/session"
import type { LocalProfile } from "@/lib/alerts/types"
import { track } from "@/lib/analytics"
import { contractLabels } from "@/lib/jobs/catalog-model"
import { snapshotFromOffer, type RadarMatch } from "@/lib/jobs/radar"
import { modalityLabels, scheduleLabels } from "@/lib/jobs/types"
import { saveApplication, usePlatformStore } from "@/lib/platform/client-store"
import {
  applicationStatusLabels,
  defaultRadarPreferences,
  type ApplicationStatus,
} from "@/lib/platform/types"
import { cn } from "@/lib/utils"
import { CompanyMark, MatchRing, OfferFlags, SalaryCompare, offerPay } from "./offer-meta"

/** Datos concretos del aviso, en el orden en que alguien decide si postular. */
function offerFacts(match: RadarMatch) {
  const { offer, freshnessLabel } = match
  return [
    offer.modality && offer.modality !== "no_informada" ? modalityLabels[offer.modality] : null,
    offer.comuna || offer.coverage || null,
    offer.schedule ? scheduleLabels[offer.schedule] : null,
    offer.contract ? contractLabels[offer.contract] : null,
    freshnessLabel,
  ].filter((f): f is string => Boolean(f))
}

/** Cabecera del aviso: empresa, título en serif y datos. La usa el panel de escritorio y la hoja móvil. */
export function OfferHeading({ match, status }: { match: RadarMatch; status?: ApplicationStatus | null }) {
  const { offer, score } = match
  return (
    <div>
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <CompanyMark name={offer.company} size="lg" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-foreground">{offer.company || "Empresa verificada"}</p>
            <p className="truncate text-xs text-muted-foreground">Publicado en {offer.source.name}</p>
          </div>
        </div>
        <MatchRing score={score} size={56} />
      </div>
      <h2 className="display mt-4 text-[1.75rem] leading-[1.08] text-foreground sm:text-[2rem]">{offer.title}</h2>
      <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Datos del aviso">
        {offerFacts(match).map((fact) => (
          <li key={fact} className="rounded-md bg-[#F1F1EE] px-2 py-1 text-xs text-foreground">
            {fact}
          </li>
        ))}
        {status && (
          <li className="rounded-md bg-brand px-2 py-1 text-xs font-medium text-white">
            En tu tablero: {applicationStatusLabels[status]}
          </li>
        )}
      </ul>
    </div>
  )
}

export function ApplyCopilotPanel({
  match,
  profile,
  compact = false,
}: {
  match: RadarMatch
  profile: LocalProfile
  compact?: boolean
}) {
  const platform = usePlatformStore()
  const [generatingPitch, setGeneratingPitch] = useState(false)
  const [pitchText, setPitchText] = useState<string | null>(null)
  const [pitchError, setPitchError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [openedExternal, setOpenedExternal] = useState(false)
  const [addingSkill, setAddingSkill] = useState<string | null>(null)
  const [notesDraft, setNotesDraft] = useState<string | null>(null)
  const [expanded, setExpanded] = useState(false)
  const [savedFlash, setSavedFlash] = useState(false)

  const { offer, presentSkills, missingRequired, missing, ineSalary, calza, teFalta, noSabemos } = match
  const existingRecord = platform.applications[offer.id]
  const activePitch = pitchText ?? existingRecord?.pitch ?? null
  const currentStatus: ApplicationStatus | null = existingRecord?.status ?? null
  const snapshot = snapshotFromOffer(offer)
  const pay = offerPay(match)
  const notesValue = notesDraft !== null ? notesDraft : (existingRecord?.notes ?? "")

  async function handleAddRealSkill(skill: string) {
    if (addingSkill) return
    setAddingSkill(skill)
    try {
      const currentRadar = { ...defaultRadarPreferences(), ...(profile.radar ?? {}) }
      if (!currentRadar.skills.some((s) => s.toLowerCase() === skill.toLowerCase())) {
        const nextSkills = [...currentRadar.skills, skill].slice(0, 30)
        await updateAccountProfile({ radar: { ...currentRadar, skills: nextSkills } })
      }
    } finally {
      setAddingSkill(null)
    }
  }

  async function handleGeneratePitch() {
    if (generatingPitch) return
    setGeneratingPitch(true)
    setPitchError(null)
    try {
      if (!existingRecord) {
        await saveApplication({ offerId: offer.id, status: "guardada", snapshot })
      }
      const res = await accountRequest<{ pitch: string }>("/api/empleos/pitch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          offerId: offer.id,
          title: offer.title,
          company: offer.company,
          matchedSkills: presentSkills.slice(0, 10),
          experienceLabel: profile.experience,
        }),
      })
      setPitchText(res.pitch)
      await saveApplication({
        offerId: offer.id,
        status: existingRecord?.status ?? "guardada",
        snapshot,
        pitch: res.pitch,
      })
    } catch (err) {
      setPitchError(err instanceof Error ? err.message : "No pudimos redactar el mensaje ahora.")
    } finally {
      setGeneratingPitch(false)
    }
  }

  async function handleCopyPitch() {
    if (!activePitch) return
    try {
      await navigator.clipboard.writeText(activePitch)
      setCopied(true)
      setTimeout(() => setCopied(false), 2400)
    } catch {
      // Sin acceso al portapapeles.
    }
  }

  async function handleOpenPortal() {
    setOpenedExternal(true)
    track("job_apply_click", { source: offer.source.id, cargo: offer.cargoSlug ?? "otro" })
    if (!existingRecord) {
      await saveApplication({ offerId: offer.id, status: "guardada", snapshot })
    }
  }

  async function handleMarkApplied() {
    await saveApplication({
      offerId: offer.id,
      status: "postule",
      snapshot,
      notes: notesValue.trim(),
      pitch: activePitch,
    })
    setOpenedExternal(false)
  }

  async function handleSave() {
    await saveApplication({
      offerId: offer.id,
      status: existingRecord?.status ?? "guardada",
      snapshot,
      notes: notesValue.trim(),
      pitch: activePitch,
    })
    setSavedFlash(true)
    setTimeout(() => setSavedFlash(false), 2000)
  }

  const interviewHref = `/app/asistente?modo=entrevista&cargo=${encodeURIComponent(
    offer.cargoSlug ?? ineSalary?.cargoSlug ?? profile.cargo ?? "",
  )}&oferta=${encodeURIComponent(offer.id)}`

  const suggestedSkills = (missingRequired.length > 0 ? missingRequired : missing).slice(0, 8)
  const fits = calza.map((c) => c.replace(/\.$/, ""))
  const gaps = teFalta.map((c) => c.replace(/\.$/, ""))
  const description = offer.description?.trim() ?? ""
  const longDescription = description.length > 420

  return (
    <div key={offer.id} className="flex h-full flex-col bg-background">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className={cn("border-b border-black/[0.07] p-5 sm:p-7", compact && "pt-2 pr-14 sm:pt-4 sm:pr-16")}>
          <OfferHeading match={match} status={currentStatus} />
        </div>

        {openedExternal && currentStatus !== "postule" && (
          <div role="status" className="border-b border-black/[0.07] bg-foreground p-5 text-background sm:px-7">
            <p className="text-sm font-semibold">¿Enviaste tu postulación en {offer.source.name}?</p>
            <p className="mt-1 text-xs text-background/75">
              Guardamos copia de los requisitos y te recordamos hacer seguimiento en 7 días.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                onClick={handleMarkApplied}
                className="min-h-10 rounded-lg bg-background px-4 text-xs font-semibold text-foreground hover:bg-background/90"
              >
                <CheckCircle2Icon className="size-4" aria-hidden="true" />
                Sí, ya postulé
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setOpenedExternal(false)}
                className="min-h-10 rounded-lg text-xs text-background hover:bg-background/10 hover:text-background"
              >
                Todavía no
              </Button>
            </div>
          </div>
        )}

        {currentStatus === "postule" && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.07] bg-[#F1F1EE] px-5 py-4 sm:px-7">
            <div className="text-xs">
              <p className="font-semibold text-foreground">Postulación registrada</p>
              <p className="text-muted-foreground">Los requisitos del aviso quedaron respaldados en tu tablero.</p>
            </div>
            <Button asChild size="sm" className="min-h-10 rounded-lg px-4 text-xs">
              <Link href={interviewHref}>
                <MessagesSquareIcon className="size-3.5" aria-hidden="true" />
                Ensayar entrevista
              </Link>
            </Button>
          </div>
        )}

        <div className="divide-y divide-black/[0.07]">
          {/* 1. Por qué calzas */}
          <section aria-labelledby={`calce-${offer.id}`} className="p-5 sm:px-7 sm:py-6">
            <h3 id={`calce-${offer.id}`} className="text-sm font-semibold text-foreground">
              Por qué calzas
            </h3>
            {(fits.length > 0 || gaps.length > 0 || noSabemos.length > 0) && (
              <ul className="mt-3 space-y-2 text-[0.8125rem]">
                {fits.map((f) => (
                  <li key={f} className="flex items-start gap-2.5">
                    <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-brand text-white">
                      <CheckIcon className="size-3" aria-hidden="true" />
                    </span>
                    <span className="text-foreground">{f}</span>
                  </li>
                ))}
                {gaps.map((g) => (
                  <li key={g} className="flex items-start gap-2.5">
                    <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full border border-black/20 text-muted-foreground">
                      <MinusIcon className="size-3" aria-hidden="true" />
                    </span>
                    <span className="text-muted-foreground">{g}</span>
                  </li>
                ))}
                {noSabemos.length > 0 && (
                  <li className="pl-7.5 text-xs text-muted-foreground">
                    El aviso no informa: {noSabemos.slice(0, 4).join(", ")}.
                  </li>
                )}
              </ul>
            )}

            <div className="mt-4">
              <p className="text-xs text-muted-foreground">
                {presentSkills.length > 0
                  ? `${presentSkills.length} ${presentSkills.length === 1 ? "herramienta tuya aparece" : "herramientas tuyas aparecen"} en el aviso`
                  : "Aún no hay herramientas en común entre el aviso y tu perfil"}
              </p>
              {presentSkills.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {presentSkills.map((skill) => (
                    <span
                      key={skill}
                      className="inline-flex min-h-7 items-center gap-1 rounded-md bg-foreground px-2 text-xs font-medium text-background"
                    >
                      <CheckIcon className="size-3" aria-hidden="true" />
                      {skill}
                    </span>
                  ))}
                </div>
              )}
              {suggestedSkills.length > 0 && (
                <>
                  <p className="mt-3 text-xs text-muted-foreground">También pide · toca las que ya manejas para sumarlas</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {suggestedSkills.map((skill) => (
                      <button
                        key={skill}
                        type="button"
                        disabled={addingSkill === skill}
                        onClick={() => handleAddRealSkill(skill)}
                        aria-label={`Sumar ${skill} a mis habilidades`}
                        className="inline-flex min-h-8 items-center gap-1 rounded-md border border-dashed border-black/25 px-2 text-xs text-foreground transition-colors hover:border-solid hover:border-foreground disabled:opacity-60"
                      >
                        <PlusIcon className="size-3" aria-hidden="true" />
                        {skill}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </section>

          {/* 2. Sueldo */}
          <section aria-labelledby={`sueldo-${offer.id}`} className="p-5 sm:px-7 sm:py-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 id={`sueldo-${offer.id}`} className="text-sm font-semibold text-foreground">
                Sueldo
              </h3>
              <p className="text-right text-[0.8125rem]">
                <span className={offer.salary ? "font-semibold text-foreground" : "text-muted-foreground"}>{pay.primary}</span>
                {pay.secondary && pay.foreign && <span className="block text-xs text-muted-foreground">{pay.secondary}</span>}
              </p>
            </div>
            <div className="mt-4">
              {ineSalary ? (
                <SalaryCompare match={match} />
              ) : (
                <p className="text-xs text-muted-foreground">
                  No hay referencia oficial para este cargo. Revisa otros en{" "}
                  <Link href="/sueldos" className="font-medium text-foreground underline underline-offset-4 hover:no-underline">
                    Sueldos INE
                  </Link>
                  .
                </p>
              )}
            </div>
          </section>

          {/* 3. El aviso */}
          {description && (
            <section aria-labelledby={`aviso-${offer.id}`} className="p-5 sm:px-7 sm:py-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 id={`aviso-${offer.id}`} className="text-sm font-semibold text-foreground">
                  Sobre el aviso
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  <OfferFlags match={match} />
                </div>
              </div>
              <p
                className={cn(
                  "mt-3 whitespace-pre-line text-[0.8125rem] leading-relaxed text-foreground/80",
                  !expanded && "line-clamp-6",
                )}
              >
                {description}
              </p>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                {longDescription && (
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setExpanded((v) => !v)}
                    className="inline-flex min-h-9 items-center text-xs font-medium text-foreground underline underline-offset-4 hover:no-underline"
                  >
                    {expanded ? "Ver menos" : "Leer todo"}
                  </button>
                )}
                <a
                  href={offer.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-9 items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  Ver el aviso original en {offer.source.name}
                  <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                </a>
              </div>
            </section>
          )}

          {/* 4. Mensaje para el reclutador */}
          <section aria-labelledby={`mensaje-${offer.id}`} className="p-5 sm:px-7 sm:py-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 id={`mensaje-${offer.id}`} className="text-sm font-semibold text-foreground">
                  Mensaje para el reclutador
                </h3>
                <p className="mt-0.5 text-xs text-muted-foreground">Breve, con tus herramientas reales y sin inventar logros.</p>
              </div>
              {!activePitch && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={generatingPitch}
                  onClick={handleGeneratePitch}
                  className="min-h-10 rounded-lg px-3.5 text-xs"
                >
                  {generatingPitch ? (
                    <Loader2Icon className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                  ) : (
                    <PenLineIcon className="size-3.5" aria-hidden="true" />
                  )}
                  {generatingPitch ? "Redactando…" : "Redactar mensaje"}
                </Button>
              )}
            </div>
            {pitchError && (
              <p role="alert" className="mt-2 text-xs text-destructive">
                {pitchError}
              </p>
            )}
            {activePitch && (
              <div className="mt-3 rounded-xl border border-black/[0.08] bg-[#FAFAF9] p-4">
                <p className="text-[0.8125rem] leading-relaxed text-foreground">{activePitch}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCopyPitch}
                  className="mt-3 min-h-9 rounded-lg bg-background text-xs"
                >
                  {copied ? <CheckIcon className="size-3.5" aria-hidden="true" /> : <CopyIcon className="size-3.5" aria-hidden="true" />}
                  {copied ? "Copiado" : "Copiar mensaje"}
                </Button>
              </div>
            )}
          </section>

          {/* 5. Preparación y notas */}
          <section aria-label="Preparación y notas" className="space-y-4 p-5 sm:px-7 sm:py-6">
            <div className="grid gap-2 sm:grid-cols-2">
              <Link
                href={`/app/cv/editor?oferta=${encodeURIComponent(offer.id)}`}
                className="flex min-h-14 items-center gap-3 rounded-xl border border-black/[0.08] px-3.5 py-2.5 transition-colors hover:border-foreground/40"
              >
                <FileTextIcon className="size-4 shrink-0" aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block text-[0.8125rem] font-medium text-foreground">Adaptar mi CV</span>
                  <span className="block text-[0.6875rem] text-muted-foreground">Para este aviso, en el editor</span>
                </span>
              </Link>
              <Link
                href={interviewHref}
                className="flex min-h-14 items-center gap-3 rounded-xl border border-black/[0.08] px-3.5 py-2.5 transition-colors hover:border-foreground/40"
              >
                <MessagesSquareIcon className="size-4 shrink-0" aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block text-[0.8125rem] font-medium text-foreground">Ensayar entrevista</span>
                  <span className="block text-[0.6875rem] text-muted-foreground">Preguntas basadas en este aviso</span>
                </span>
              </Link>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor={`notes-${offer.id}`} className="text-xs font-medium">
                Nota privada
              </Label>
              <Textarea
                id={`notes-${offer.id}`}
                rows={2}
                value={notesValue}
                onChange={(e) => setNotesDraft(e.target.value)}
                placeholder="Pretensión de renta, nombre de contacto o fecha de entrevista"
                className="rounded-lg text-[0.8125rem]"
              />
            </div>
          </section>
        </div>
      </div>

      {/* Barra de acción fija */}
      <div className="flex items-center gap-2 border-t border-black/[0.07] bg-background px-5 py-3 sm:px-7">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void handleSave()}
          aria-label={existingRecord ? "Guardar cambios de esta oferta" : "Guardar oferta en mi tablero"}
          className="min-h-11 rounded-lg px-3.5 text-xs"
        >
          {existingRecord || savedFlash ? (
            <BookmarkCheckIcon className="size-4" aria-hidden="true" />
          ) : (
            <BookmarkIcon className="size-4" aria-hidden="true" />
          )}
          <span>{savedFlash ? "Guardado" : existingRecord ? "Guardar notas" : "Guardar"}</span>
        </Button>

        <Button asChild size="sm" onClick={handleOpenPortal} className="min-h-11 min-w-0 flex-1 rounded-lg px-4 text-[0.8125rem] font-semibold">
          <a href={offer.url} target="_blank" rel="noopener noreferrer" aria-label={`Postular en ${offer.source.name} (abre en una pestaña nueva)`}>
            <span className="truncate">Postular en {offer.source.name}</span>
            <ArrowUpRightIcon className="size-4 shrink-0" aria-hidden="true" />
          </a>
        </Button>
      </div>
    </div>
  )
}

export function ApplyCopilotSheet({
  match,
  profile,
  open,
  onOpenChange,
}: {
  match: RadarMatch | null
  profile: LocalProfile
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  // Arrastre del asa: la hoja sigue al dedo y se cierra si baja más de 120 px.
  const [dragY, setDragY] = useState(0)
  const dragStart = useRef<number | null>(null)
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setDragY(0)
  }

  if (!match) return null
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
    >
      <SheetContent
        side="bottom"
        style={dragY > 0 ? { transform: `translateY(${dragY}px)`, transition: "none" } : undefined}
        className="flex flex-col gap-0 overflow-hidden rounded-t-[1.75rem] border-black/[0.08] p-0 shadow-[0_-12px_40px_-12px_rgb(0_0_0/0.25)] data-[side=bottom]:mx-auto data-[side=bottom]:h-[92dvh] data-[side=bottom]:max-w-2xl data-[side=bottom]:duration-300 data-[side=bottom]:data-open:slide-in-from-bottom-full data-[side=bottom]:data-closed:slide-out-to-bottom-full sm:data-[side=bottom]:h-[88dvh] sm:data-[side=bottom]:border-x"
      >
        <div
          className="flex shrink-0 cursor-grab touch-none justify-center pt-2.5 pb-1 active:cursor-grabbing"
          onPointerDown={(e) => {
            dragStart.current = e.clientY
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => {
            if (dragStart.current === null) return
            setDragY(Math.max(0, e.clientY - dragStart.current))
          }}
          onPointerUp={() => {
            dragStart.current = null
            if (dragY > 120) onOpenChange(false)
            else setDragY(0)
          }}
          onPointerCancel={() => {
            dragStart.current = null
            setDragY(0)
          }}
          aria-hidden="true"
        >
          <span className="h-1.5 w-11 rounded-full bg-black/15" />
        </div>
        <SheetHeader className="sr-only">
          <SheetTitle>{match.offer.title}</SheetTitle>
          <SheetDescription>Detalle del aviso, calce con tu perfil y acciones para postular.</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1">
          <ApplyCopilotPanel match={match} profile={profile} compact />
        </div>
      </SheetContent>
    </Sheet>
  )
}
