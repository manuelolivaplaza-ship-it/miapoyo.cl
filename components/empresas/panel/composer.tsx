"use client"

import {
  ArrowRightIcon,
  Building2Icon,
  CopyIcon,
  FileSpreadsheetIcon,
  FileUpIcon,
  PartyPopperIcon,
  ShieldAlertIcon,
  SparklesIcon,
} from "lucide-react"
import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { track } from "@/lib/analytics"
import { cn } from "@/lib/utils"
import {
  CONTRACT_LABEL,
  EMPTY_DRAFT,
  fmtSalary,
  MODALITY_LABEL,
  SCHEDULE_LABEL,
  type OfferDraft,
  type PanelData,
} from "./model"
import { JobPreview, OfferFields, QualityCard, type RegionOption } from "./offer-form"
import { BTN_PRIMARY, BTN_SOFT, Card, EmptyState, TEXTAREA } from "./ui"
import type { PanelActions } from "./workspace"

const DRAFT_SCHEDULES = ["completa", "parcial", "turnos", "practica"] as const
const DRAFT_CONTRACTS = ["indefinido", "plazo-fijo", "obra", "honorarios", "practica"] as const
const DRAFT_MODALITIES = ["presencial", "hibrido", "remoto"] as const

function pickEnum<T extends string>(val: unknown, allowed: readonly T[], fallback: T): T {
  return typeof val === "string" && (allowed as readonly string[]).includes(val) ? (val as T) : fallback
}

function formatDraftForPortals(draft: OfferDraft, companyName: string, regions: RegionOption[]): string {
  const regionName = regions.find((r) => r.slug === draft.regionSlug)?.name ?? draft.regionSlug
  const location =
    draft.modality === "remoto"
      ? "Remoto"
      : [draft.comuna.trim(), regionName].filter(Boolean).join(", ") || "Chile"
  const salary =
    draft.showSalary && (draft.salaryMin || draft.salaryMax)
      ? fmtSalary({
          min: draft.salaryMin ?? undefined,
          max: draft.salaryMax ?? undefined,
          basis: draft.salaryBasis,
        })
      : null

  const lines = [
    draft.title.trim(),
    `Empresa: ${companyName}`,
    `Ubicación: ${location}`,
    `Modalidad: ${MODALITY_LABEL[draft.modality] ?? draft.modality}`,
    `Jornada: ${SCHEDULE_LABEL[draft.schedule]}`,
    `Contrato: ${CONTRACT_LABEL[draft.contract]}`,
    ...(salary ? [`Sueldo: ${salary}`] : []),
    "",
    draft.description.trim(),
  ]
  if (draft.skills.length > 0) {
    lines.push("", `Habilidades: ${draft.skills.join(", ")}`)
  }
  const applyTarget =
    draft.applyMode === "external" && draft.applyUrl.trim() ? draft.applyUrl.trim() : "https://miapoyo.cl/empleos"
  lines.push("", `Postula aquí: ${applyTarget}`)
  return lines.join("\n")
}

export function ComposerView({ data, actions, regions }: { data: PanelData; actions: PanelActions; regions: RegionOption[] }) {
  const [draft, setDraft] = useState<OfferDraft>(EMPTY_DRAFT)
  const [busy, setBusy] = useState<"published" | "draft" | null>(null)
  const [error, setError] = useState("")
  const [done, setDone] = useState<{ message: string; live: boolean; draft: boolean } | null>(null)
  const [aiOpen, setAiOpen] = useState(false)
  const [aiText, setAiText] = useState("")
  const [aiFile, setAiFile] = useState<File | null>(null)
  const [aiBusy, setAiBusy] = useState(false)
  const [aiError, setAiError] = useState("")
  const [aiBanner, setAiBanner] = useState(false)
  const [aiFlags, setAiFlags] = useState<Array<{ level: string; message: string }>>([])
  const aiFileRef = useRef<HTMLInputElement>(null)
  const employer = data.activeEmployer
  const verified = employer?.status === "verified" || employer?.status === "trusted"

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const titulo = params.get("titulo")?.trim()
    const descripcion = params.get("descripcion")?.trim()
    const region = params.get("region")?.trim()
    const sueldoMinRaw = params.get("sueldoMin")
    const sueldoMaxRaw = params.get("sueldoMax")
    if (!titulo && !descripcion && !region && !sueldoMinRaw && !sueldoMaxRaw) return

    const parseSalary = (raw: string | null) => {
      if (!raw) return null
      const n = Number(raw)
      return Number.isFinite(n) && n >= 100_000 && n <= 50_000_000 ? Math.round(n) : null
    }

    const frame = requestAnimationFrame(() => {
      setDraft((prev) => ({
        ...prev,
        ...(titulo ? { title: titulo.slice(0, 180) } : {}),
        ...(descripcion ? { description: descripcion.slice(0, 5000) } : {}),
        ...(region && regions.some((r) => r.slug === region) ? { regionSlug: region } : {}),
        ...(parseSalary(sueldoMinRaw) !== null ? { salaryMin: parseSalary(sueldoMinRaw) } : {}),
        ...(parseSalary(sueldoMaxRaw) !== null ? { salaryMax: parseSalary(sueldoMaxRaw) } : {}),
      }))
    })
    return () => cancelAnimationFrame(frame)
  }, [regions])

  if (!employer) {
    return (
      <Card className="mx-auto max-w-2xl">
        <EmptyState
          icon={Building2Icon}
          title="Registra tu empresa para publicar desde el panel"
          body="Con la empresa registrada publicas en minutos, recibes postulaciones aquí y puedes sumar a tu equipo. Es gratis."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link href="/empresas/registro" className={BTN_PRIMARY}>
                Registrar empresa
                <ArrowRightIcon className="size-4" aria-hidden="true" />
              </Link>
            </div>
          }
        />
      </Card>
    )
  }

  if (done) {
    return (
      <Card className="mx-auto max-w-2xl">
        <EmptyState
          icon={PartyPopperIcon}
          title={done.draft ? "Borrador guardado" : done.live ? "¡Tu aviso ya está publicado!" : "Aviso enviado a revisión"}
          body={
            done.draft
              ? "Lo encuentras en Avisos, listo para publicar cuando quieras."
              : done.live
                ? "Ya aparece en las búsquedas de MiApoyo. Te avisaremos por correo cuando lleguen postulaciones."
                : "Lo revisamos antes de mostrarlo (suele tomar menos de un día hábil). Te avisaremos por correo."
          }
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <button type="button" onClick={() => actions.go("avisos")} className={BTN_PRIMARY}>
                Ver mis avisos
              </button>
              {!done.draft && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(formatDraftForPortals(draft, employer.name, regions))
                      actions.notify("Texto copiado para pegar en otros portales.", "success")
                    } catch {
                      actions.notify("No pudimos copiar al portapapeles.", "error")
                    }
                  }}
                  className={BTN_SOFT}
                >
                  <CopyIcon className="size-4" aria-hidden="true" />
                  Copiar para otros portales
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setDraft(EMPTY_DRAFT)
                  setAiBanner(false)
                  setAiFlags([])
                  setDone(null)
                }}
                className={BTN_SOFT}
              >
                Publicar otro
              </button>
            </div>
          }
        />
      </Card>
    )
  }

  function validate(status: "published" | "draft") {
    if (draft.title.trim().length < 4) return "Escribe un título de al menos 4 letras."
    if (status === "draft") return ""
    if (draft.description.trim().length < 40) return "La descripción es muy corta: cuenta al menos funciones y requisitos."
    if (draft.modality !== "remoto" && !draft.comuna.trim() && !draft.regionSlug) return "Indica la región o comuna del trabajo."
    if (draft.salaryMin !== null && draft.salaryMax !== null && draft.salaryMin > draft.salaryMax) return "Revisa el rango de sueldo."
    if (draft.applyMode === "external" && !/^https:\/\//.test(draft.applyUrl.trim())) return "El enlace para postular debe empezar con https://."
    return ""
  }

  async function submit(status: "published" | "draft") {
    const problem = validate(status)
    setError(problem)
    if (problem) return
    setBusy(status)
    const res = await actions.createOffer(draft, status)
    setBusy(null)
    if (!res.ok) {
      setError(res.message)
      return
    }
    track("employer_offer_created", { section: "empresas-panel" })
    if (status === "published") {
      track("employer_publish_submit", { section: "empresas-panel" })
    }
    if (res.live) {
      track("employer_offer_published", { section: "empresas-panel" })
    }
    setDone({ message: res.message, live: Boolean(res.live), draft: status === "draft" })
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  async function generateAiDraft() {
    setAiError("")
    if (!aiFile && aiText.trim().length < 20) {
      setAiError("Pega al menos unas líneas del cargo o sube un PDF (máx. 5 MB).")
      return
    }
    if (aiFile && aiFile.size > 5 * 1024 * 1024) {
      setAiError("El archivo PDF supera el máximo de 5 MB.")
      return
    }

    setAiBusy(true)
    try {
      let res: Response
      if (aiFile) {
        const form = new FormData()
        form.append("file", aiFile)
        if (aiText.trim()) form.append("text", aiText.trim())
        res = await fetch("/api/empresas/panel/borrador-ia", { method: "POST", body: form })
      } else {
        res = await fetch("/api/empresas/panel/borrador-ia", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: aiText.trim() }),
        })
      }

      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean
        message?: string
        draft?: {
          title?: string
          description?: string
          skills?: string[]
          modality?: string
          schedule?: string
          contract?: string
          regionSlug?: string | null
          comuna?: string | null
          salaryMin?: number | null
          salaryMax?: number | null
        }
        scamFlags?: Array<{ level: string; message: string }>
      }

      if (!res.ok || !json.ok || !json.draft) {
        setAiError(json.message ?? "No pudimos generar el borrador con IA.")
        return
      }

      const ai = json.draft
      setDraft((prev) => ({
        ...prev,
        title: typeof ai.title === "string" && ai.title ? ai.title : prev.title,
        description: typeof ai.description === "string" && ai.description ? ai.description : prev.description,
        skills: Array.isArray(ai.skills) ? ai.skills.slice(0, 12) : prev.skills,
        modality: pickEnum(ai.modality, DRAFT_MODALITIES, prev.modality),
        schedule: pickEnum(ai.schedule, DRAFT_SCHEDULES, prev.schedule),
        contract: pickEnum(ai.contract, DRAFT_CONTRACTS, prev.contract),
        regionSlug: typeof ai.regionSlug === "string" && ai.regionSlug ? ai.regionSlug : prev.regionSlug,
        comuna: typeof ai.comuna === "string" ? ai.comuna : prev.comuna,
        salaryMin: typeof ai.salaryMin === "number" ? ai.salaryMin : null,
        salaryMax: typeof ai.salaryMax === "number" ? ai.salaryMax : null,
      }))
      setAiFlags(Array.isArray(json.scamFlags) ? json.scamFlags : [])
      setAiBanner(true)
      setAiOpen(false)
      actions.notify("Borrador cargado. Revísalo antes de publicar.", "info")
    } catch {
      setAiError("Sin conexión al generar el borrador. Intenta nuevamente.")
    } finally {
      setAiBusy(false)
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void submit("published")
      }}
      className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]"
      noValidate
    >
      <div className="space-y-5">
        <Card className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-2xl bg-[var(--app-sky-soft)] text-[var(--app-sky)]">
                <SparklesIcon className="size-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-sm font-medium text-foreground">Autocompletar con IA (pega texto o sube PDF, máx. 5 MB)</h2>
                <p className="text-xs text-muted-foreground">Opcional: extrae cargo, descripción, modalidad y habilidades sin publicar automáticamente.</p>
              </div>
            </div>
            <button type="button" onClick={() => setAiOpen((v) => !v)} className={BTN_SOFT}>
              {aiOpen ? "Ocultar" : "Usar asistente IA"}
            </button>
          </div>

          {aiOpen && (
            <div className="mt-4 space-y-3 border-t border-black/[0.06] pt-4">
              <textarea
                rows={4}
                maxLength={15000}
                value={aiText}
                onChange={(e) => setAiText(e.target.value)}
                placeholder="Pega aquí la descripción del cargo, requisitos, horario o renta..."
                aria-label="Texto del aviso para autocompletar con IA"
                className={TEXTAREA}
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={aiFileRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    className="sr-only"
                    aria-label="Subir PDF de perfil de cargo"
                    onChange={(e) => {
                      const f = e.target.files?.[0] ?? null
                      setAiFile(f)
                    }}
                  />
                  <button type="button" onClick={() => aiFileRef.current?.click()} className={BTN_SOFT}>
                    <FileUpIcon className="size-4" aria-hidden="true" />
                    {aiFile ? aiFile.name : "Subir PDF (máx. 5 MB)"}
                  </button>
                  {aiFile && (
                    <button
                      type="button"
                      onClick={() => {
                        setAiFile(null)
                        if (aiFileRef.current) aiFileRef.current.value = ""
                      }}
                      className="text-xs text-muted-foreground underline underline-offset-2"
                    >
                      Quitar PDF
                    </button>
                  )}
                </div>
                <button type="button" disabled={aiBusy} onClick={() => void generateAiDraft()} className={BTN_PRIMARY}>
                  <SparklesIcon className="size-4" aria-hidden="true" />
                  {aiBusy ? "Generando borrador…" : "Generar borrador con IA"}
                </button>
              </div>
              {aiError && (
                <p role="alert" className="rounded-xl bg-[var(--app-rose-soft)] px-3.5 py-2.5 text-xs text-[#b4233a]">
                  {aiError}
                </p>
              )}
            </div>
          )}
        </Card>

        {aiBanner && (
          <div
            role="status"
            className="space-y-2 rounded-2xl border border-black/[0.08] bg-[var(--app-sky-soft)] px-4 py-3 text-xs text-foreground"
          >
            <p className="font-medium">Borrador generado con ayuda de IA — revisa y confirma antes de publicar</p>
            {aiFlags.map((f, i) => (
              <p key={i} className="text-[#a4560a]">
                Aviso: {f.message}
              </p>
            ))}
          </div>
        )}

        <Card className="p-5 sm:p-8">
          <OfferFields draft={draft} onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))} regions={regions} />
        </Card>

        <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="min-w-0 text-[13px] leading-relaxed text-muted-foreground">
            {verified ? (
              <>Tu empresa está verificada: el aviso se publica al instante si pasa el filtro automático.</>
            ) : (
              <>
                Mientras verificamos tu empresa, cada aviso pasa por una revisión breve antes de mostrarse. Vigencia:{" "}
                {data.limits.offerTtlDays} días, renovable.
              </>
            )}
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <button type="button" onClick={() => void submit("draft")} disabled={busy !== null} className={BTN_SOFT}>
              {busy === "draft" ? "Guardando…" : "Guardar borrador"}
            </button>
            <button type="submit" disabled={busy !== null} className={BTN_PRIMARY}>
              {busy === "published" ? "Enviando…" : verified ? "Publicar aviso" : "Enviar a revisión"}
              <ArrowRightIcon className="size-4" aria-hidden="true" />
            </button>
          </div>
        </Card>
        {error && (
          <p role="alert" className="flex items-start gap-2 rounded-2xl bg-[var(--app-rose-soft)] p-4 text-sm text-[#b4233a]">
            <ShieldAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {error}
          </p>
        )}
      </div>

      <aside className="space-y-5 xl:sticky xl:top-6 xl:self-start">
        <JobPreview draft={draft} companyName={employer.name} regions={regions} verified={verified} />
        <QualityCard draft={draft} />
        {actions.can("bulk_import") && (
          <button
            type="button"
            onClick={() => actions.go("carga")}
            className={cn("app-card flex w-full items-center gap-3 p-4 text-left transition-shadow hover:shadow-[0_12px_32px_-16px_rgb(16_24_40/0.25)]")}
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-[var(--app-mint-soft)] text-[#0b7a57]">
              <FileSpreadsheetIcon className="size-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-foreground">¿Tienes muchos avisos?</span>
              <span className="block text-xs text-muted-foreground">Súbelos todos juntos con una planilla Excel.</span>
            </span>
            <ArrowRightIcon className="size-4 text-muted-foreground" aria-hidden="true" />
          </button>
        )}
      </aside>
    </form>
  )
}
