"use client"

import { ArrowRightIcon, Building2Icon, FileSpreadsheetIcon, PartyPopperIcon, ShieldAlertIcon } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { track } from "@/lib/analytics"
import { cn } from "@/lib/utils"
import { EMPTY_DRAFT, type OfferDraft, type PanelData } from "./model"
import { JobPreview, OfferFields, QualityCard, type RegionOption } from "./offer-form"
import { BTN_PRIMARY, BTN_SOFT, Card, EmptyState } from "./ui"
import type { PanelActions } from "./workspace"

export function ComposerView({ data, actions, regions }: { data: PanelData; actions: PanelActions; regions: RegionOption[] }) {
  const [draft, setDraft] = useState<OfferDraft>(EMPTY_DRAFT)
  const [busy, setBusy] = useState<"published" | "draft" | null>(null)
  const [error, setError] = useState("")
  const [done, setDone] = useState<{ message: string; live: boolean; draft: boolean } | null>(null)
  const employer = data.activeEmployer
  const verified = employer?.status === "verified" || employer?.status === "trusted"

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
              <Link href="/empleos/publicar" className={BTN_SOFT}>
                Publicar sin cuenta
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
              <button
                type="button"
                onClick={() => {
                  setDraft(EMPTY_DRAFT)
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
    track("employer_publish_submit", { section: "empresas-panel" })
    setDone({ message: res.message, live: Boolean(res.live), draft: status === "draft" })
    window.scrollTo({ top: 0, behavior: "smooth" })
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
