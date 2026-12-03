"use client"

import {
  ArrowUpRightIcon,
  BookmarkIcon,
  CheckCircle2Icon,
  CheckIcon,
  CopyIcon,
  FileTextIcon,
  MessagesSquareIcon,
  PlusIcon,
} from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Textarea } from "@/components/ui/textarea"
import { accountRequest, updateAccountProfile } from "@/lib/account/session"
import type { LocalProfile } from "@/lib/alerts/types"
import { track } from "@/lib/analytics"
import { formatCLP } from "@/lib/format"
import { salaryLabel } from "@/lib/jobs/catalog-normalize"
import { snapshotFromOffer, type RadarMatch } from "@/lib/jobs/radar"
import { modalityLabels, scheduleLabels } from "@/lib/jobs/types"
import { saveApplication, usePlatformStore } from "@/lib/platform/client-store"
import {
  applicationStatusLabels,
  defaultRadarPreferences,
  type ApplicationStatus,
} from "@/lib/platform/types"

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

  const { offer, score, presentSkills, missingRequired, missing, ineSalary, freshnessLabel } = match
  const existingRecord = platform.applications[offer.id]
  const activePitch = pitchText ?? existingRecord?.pitch ?? null
  const currentStatus: ApplicationStatus | null = existingRecord?.status ?? null
  const snapshot = snapshotFromOffer(offer)
  const declaredSalary = offer.salary ? salaryLabel(offer.salary) : null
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

  const interviewHref = `/app/asistente?modo=entrevista&cargo=${encodeURIComponent(
    offer.cargoSlug ?? ineSalary?.cargoSlug ?? profile.cargo ?? "",
  )}&oferta=${encodeURIComponent(offer.id)}`

  const suggestedSkills = (missingRequired.length > 0 ? missingRequired : missing).slice(0, 8)

  return (
    <div key={offer.id} className="flex h-full flex-col bg-background">
      {/* Cabecera del inspector */}
      {!compact && (
        <div className="border-b border-black/[0.07] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-medium text-foreground">{offer.company || "Empresa verificada"}</span>
              <span>·</span>
              <span>{freshnessLabel}</span>
              <span>·</span>
              <span>{offer.modality ? modalityLabels[offer.modality] : "Remoto"}</span>
              {offer.schedule && (
                <>
                  <span>·</span>
                  <span>{scheduleLabels[offer.schedule]}</span>
                </>
              )}
            </div>
            <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-semibold text-foreground tabular-nums">
              {score}% calce
            </span>
          </div>
          <h2 className="mt-2 text-lg font-semibold leading-snug tracking-tight text-foreground">
            {offer.title}
          </h2>
          {currentStatus && (
            <p className="mt-1.5 text-xs text-muted-foreground">
              Estado en tu tablero:{" "}
              <span className="font-medium text-foreground">{applicationStatusLabels[currentStatus]}</span>
            </p>
          )}
        </div>
      )}

      {/* Contenido desplazable */}
      <div className="flex-1 divide-y divide-black/[0.06] overflow-y-auto">
        {openedExternal && currentStatus !== "postule" && (
          <div role="status" className="bg-muted/55 p-4">
            <p className="text-xs font-semibold text-foreground">
              ¿Enviaste tu postulación en {offer.source.name}?
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Guardaremos copia de los requisitos y agendaremos recordatorio en 7 días.
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <Button type="button" size="sm" onClick={handleMarkApplied} className="min-h-9 rounded-lg px-3 text-xs">
                <CheckCircle2Icon className="size-3.5" aria-hidden="true" />
                Marcar como Postulé
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setOpenedExternal(false)}
                className="min-h-9 rounded-lg text-xs"
              >
                Todavía no
              </Button>
            </div>
          </div>
        )}

        {currentStatus === "postule" && (
          <div className="flex flex-wrap items-center justify-between gap-2 bg-muted/35 px-5 py-3.5 text-xs">
            <div>
              <p className="font-semibold text-foreground">Postulación registrada</p>
              <p className="text-muted-foreground">Los requisitos del aviso quedaron respaldados.</p>
            </div>
            <Button asChild variant="outline" size="sm" className="min-h-9 rounded-lg bg-background text-xs">
              <Link href={interviewHref}>
                <MessagesSquareIcon className="size-3.5" aria-hidden="true" />
                Simular entrevista
              </Link>
            </Button>
          </div>
        )}

        {/* 1. Matriz de requisitos vs perfil */}
        <section aria-label="Requisitos y calce" className="space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-foreground">Calce de habilidades</h3>
            <span className="text-[0.6875rem] text-muted-foreground tabular-nums">
              {presentSkills.length} coincidencias
            </span>
          </div>

          {presentSkills.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {presentSkills.map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center gap-1 rounded-md border border-black/10 bg-muted/50 px-2 py-0.5 text-xs font-medium text-foreground"
                >
                  <CheckIcon className="size-3" aria-hidden="true" />
                  {skill}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              Aún no detectamos habilidades compartidas entre este aviso y tu perfil actual.
            </p>
          )}

          {suggestedSkills.length > 0 && (
            <div className="pt-1">
              <p className="text-[0.6875rem] text-muted-foreground">
                Pedidas en el aviso que no figuran en tu perfil (clic para sumar si la manejas):
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {suggestedSkills.map((skill) => (
                  <button
                    key={skill}
                    type="button"
                    disabled={addingSkill === skill}
                    onClick={() => handleAddRealSkill(skill)}
                    className="inline-flex min-h-8 items-center gap-1 rounded-md border border-dashed border-black/20 px-2 py-0.5 text-xs text-muted-foreground transition-colors hover:border-foreground hover:bg-muted hover:text-foreground"
                  >
                    <PlusIcon className="size-3" aria-hidden="true" />
                    {skill}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* 2. Sueldo declarado + Referencia oficial INE */}
        <section aria-label="Referencia salarial" className="space-y-2.5 p-5">
          <h3 className="text-xs font-semibold text-foreground">Referencia salarial</h3>
          {declaredSalary && (
            <div className="flex items-baseline justify-between text-xs">
              <span className="text-muted-foreground">Informado en el aviso</span>
              <span className="font-semibold text-foreground tabular-nums">{declaredSalary}</span>
            </div>
          )}
          {ineSalary ? (
            <div className="rounded-lg border border-black/[0.07] bg-[#FAFAFA] p-3.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs text-muted-foreground">Mediana líquida INE ({ineSalary.scopeLabel})</span>
                <span className="text-sm font-semibold text-foreground tabular-nums">{formatCLP(ineSalary.p50)}</span>
              </div>
              {ineSalary.p25 && ineSalary.p75 && (
                <div className="mt-2.5 space-y-1">
                  <div className="relative h-1.5 rounded-full bg-black/8" aria-hidden="true">
                    <div className="absolute inset-y-0 right-[22%] left-[22%] rounded-full bg-black/25" />
                    <div className="absolute -top-0.5 left-1/2 h-2.5 w-0.5 -translate-x-1/2 rounded-full bg-foreground" />
                  </div>
                  <div className="flex justify-between text-[0.6875rem] text-muted-foreground tabular-nums">
                    <span>P25: {formatCLP(ineSalary.p25)}</span>
                    <span>P75: {formatCLP(ineSalary.p75)}</span>
                  </div>
                </div>
              )}
              <p className="mt-2 text-[0.6875rem] text-muted-foreground">
                Grupo ocupacional «{ineSalary.groupName}» (INE, ESI).
              </p>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              Sin monto en CLP en el aviso. Consulta referencias por cargo en{" "}
              <Link href="/sueldos" className="underline underline-offset-4 hover:text-foreground">
                Sueldos INE
              </Link>
              .
            </p>
          )}
        </section>

        {/* 3. Presentación breve */}
        <section aria-label="Mensaje de postulación" className="space-y-2.5 p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold text-foreground">Mensaje para el reclutador</h3>
              <p className="text-[0.6875rem] text-muted-foreground">Basado solo en tus habilidades reales.</p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={generatingPitch}
              onClick={handleGeneratePitch}
              className="min-h-8 rounded-lg text-xs"
            >
              {generatingPitch ? "Redactando…" : activePitch ? "Ver guardado" : "Generar texto"}
            </Button>
          </div>
          {pitchError && (
            <p role="alert" className="text-xs text-destructive">
              {pitchError}
            </p>
          )}
          {activePitch && (
            <div className="space-y-2 rounded-lg border border-black/[0.07] bg-[#FAFAFA] p-3 text-xs leading-relaxed">
              <p className="text-foreground">{activePitch}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCopyPitch}
                className="min-h-8 rounded-md bg-background text-xs"
              >
                <CopyIcon className="size-3" aria-hidden="true" />
                {copied ? "Copiado" : "Copiar texto"}
              </Button>
            </div>
          )}
        </section>

        {/* 4. Resumen del aviso + CV + Notas */}
        <section aria-label="Detalles y notas" className="space-y-3 p-5">
          {offer.description && (
            <div>
              <h3 className="text-xs font-semibold text-foreground">Extracto del aviso</h3>
              <p className="mt-1 line-clamp-4 text-xs leading-relaxed text-muted-foreground">
                {offer.description}
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button asChild variant="outline" size="sm" className="min-h-9 rounded-lg text-xs">
              <Link href={`/app/cv/editor?oferta=${encodeURIComponent(offer.id)}`}>
                <FileTextIcon className="size-3.5" aria-hidden="true" />
                Adaptar o exportar CV
              </Link>
            </Button>
          </div>

          <div className="grid gap-1.5 pt-1">
            <Label htmlFor={`notes-${offer.id}`} className="text-xs font-medium">
              Nota privada de seguimiento
            </Label>
            <Textarea
              id={`notes-${offer.id}`}
              rows={2}
              value={notesValue}
              onChange={(e) => setNotesDraft(e.target.value)}
              placeholder="Ej. Pretensión indicada, nombre de contacto o fecha de entrevista."
              className="rounded-lg text-xs"
            />
          </div>
        </section>
      </div>

      {/* Barra de acción inferior */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.07] bg-background px-5 py-3.5">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            saveApplication({
              offerId: offer.id,
              status: existingRecord?.status ?? "guardada",
              snapshot,
              notes: notesValue.trim(),
              pitch: activePitch,
            })
          }
          className="min-h-10 rounded-lg px-3.5 text-xs"
        >
          {existingRecord ? (
            <>
              <CheckCircle2Icon className="size-3.5" aria-hidden="true" />
              Guardar cambios
            </>
          ) : (
            <>
              <BookmarkIcon className="size-3.5" aria-hidden="true" />
              Guardar oferta
            </>
          )}
        </Button>

        <Button asChild size="sm" onClick={handleOpenPortal} className="min-h-10 rounded-lg px-4 text-xs">
          <a href={offer.url} target="_blank" rel="noopener noreferrer">
            Postular en {offer.source.name}
            <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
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
  if (!match) return null
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col overflow-hidden p-0 sm:max-w-lg">
        <SheetHeader className="border-b border-black/[0.07] px-5 py-4 text-left pr-12">
          <p className="text-xs text-muted-foreground">
            {match.offer.company || "Empresa verificada"} · {match.score}% de calce
          </p>
          <SheetTitle className="text-base font-semibold leading-snug">{match.offer.title}</SheetTitle>
          <SheetDescription className="sr-only">
            Estación de postulación asistida y respaldo de oferta.
          </SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <ApplyCopilotPanel match={match} profile={profile} compact />
        </div>
      </SheetContent>
    </Sheet>
  )
}
