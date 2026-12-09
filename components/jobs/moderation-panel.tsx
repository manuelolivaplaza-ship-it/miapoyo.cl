"use client"

import { CheckCircle2Icon, ExternalLinkIcon, RefreshCwIcon, ShieldAlertIcon, XCircleIcon } from "lucide-react"
import { useCallback, useEffect, useState } from "react"

export interface ModerationOffer {
  id: string
  title: string
  company: string
  region_slug: string | null
  comuna: string | null
  modality: string | null
  schedule: string | null
  contract: string | null
  salary: { min?: number; max?: number; currency?: string; basis?: string } | null
  description: string
  url: string
  date_posted: string
  availability: string
  moderation_status: string
  moderation_reason: string | null
  moderated_by: string | null
  moderated_at: string | null
  verified_at: string | null
  employer_rut: string | null
  employer_email_domain: string | null
  employer_website: string | null
  signals: {
    riskScore: number
    flags: string[]
    corporateDomainMatch: boolean
    rutValid: boolean
    duplicateLikely: boolean
  }
}

export interface ModerationEmployer {
  id: string
  slug: string
  name: string
  rut: string | null
  primary_domain: string | null
  website: string | null
  status: string
  trust_tier: string
  approved_offers_count: number
  created_at: string
}

type FilterTab = "pending_review" | "recent" | "all" | "employers"

const STATUS_LABELS: Record<string, string> = {
  pending_review: "Pendiente de revisión",
  approved: "Aprobada",
  rejected: "Rechazada",
  changes_requested: "Cambios solicitados",
}

function formatClp(value?: number): string {
  if (!value) return ""
  return new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(value)
}

export function ModerationPanel() {
  const [offers, setOffers] = useState<ModerationOffer[]>([])
  const [employers, setEmployers] = useState<ModerationEmployer[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [tab, setTab] = useState<FilterTab>("pending_review")
  const [busyId, setBusyId] = useState<string | null>(null)
  const [reasonDraft, setReasonDraft] = useState<Record<string, string>>({})
  const [pendingAction, setPendingAction] = useState<{
    id: string
    action: "reject" | "request_changes" | "suspend_employer"
  } | null>(null)
  const [feedback, setFeedback] = useState("")

  const loadOffers = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const res = await fetch("/api/panel/moderacion", { cache: "no-store" })
      const data = (await res.json().catch(() => ({}))) as {
        offers?: ModerationOffer[]
        employers?: ModerationEmployer[]
        message?: string
      }
      if (!res.ok) {
        setError(data.message ?? "No pudimos cargar las ofertas para moderar.")
        return
      }
      setOffers(data.offers ?? [])
      setEmployers(data.employers ?? [])
    } catch {
      setError("Error de conexión al cargar la cola de moderación.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    fetch("/api/panel/moderacion", { cache: "no-store" })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as {
          offers?: ModerationOffer[]
          employers?: ModerationEmployer[]
          message?: string
        }
        if (cancelled) return
        if (!res.ok) {
          setError(data.message ?? "No pudimos cargar las ofertas para moderar.")
          return
        }
        setOffers(data.offers ?? [])
        setEmployers(data.employers ?? [])
      })
      .catch(() => {
        if (!cancelled) setError("Error de conexión al cargar la cola de moderación.")
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  async function handleAction(
    id: string,
    action: "approve" | "reject" | "request_changes" | "verify_employer" | "suspend_employer",
    reason?: string,
  ) {
    setBusyId(id)
    setError("")
    setFeedback("")
    try {
      const res = await fetch("/api/panel/moderacion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action, reason: reason ?? "" }),
      })
      const data = (await res.json().catch(() => ({}))) as {
        message?: string
        moderation_status?: string
        indexing?: { ok?: boolean; skipped?: boolean }
      }
      if (!res.ok) {
        setError(data.message ?? "No pudimos aplicar la acción de moderación.")
        return
      }
      setPendingAction(null)
      const indexingNote =
        action === "approve" && data.indexing && !data.indexing.skipped
          ? data.indexing.ok
            ? " Google Indexing notificado."
            : " Google Indexing no confirmó la notificación."
          : ""
      setFeedback(`Estado actualizado (${STATUS_LABELS[data.moderation_status ?? ""] ?? action}).${indexingNote}`)
      await loadOffers()
    } catch {
      setError("Error de conexión al guardar la decisión.")
    } finally {
      setBusyId(null)
    }
  }

  const pendingCount = offers.filter((o) => o.moderation_status === "pending_review").length
  const filtered = offers.filter((o) => {
    if (tab === "pending_review") return o.moderation_status === "pending_review"
    if (tab === "recent") return o.moderation_status !== "pending_review"
    return true
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filtro de ofertas">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "pending_review"}
            onClick={() => setTab("pending_review")}
            className={`min-h-10 rounded-full px-4 text-xs font-medium transition-colors sm:text-sm ${
              tab === "pending_review"
                ? "bg-[#121210] text-white"
                : "border border-black/[0.12] bg-background text-foreground hover:border-foreground"
            }`}
          >
            Pendientes ({pendingCount})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "recent"}
            onClick={() => setTab("recent")}
            className={`min-h-10 rounded-full px-4 text-xs font-medium transition-colors sm:text-sm ${
              tab === "recent"
                ? "bg-[#121210] text-white"
                : "border border-black/[0.12] bg-background text-foreground hover:border-foreground"
            }`}
          >
            Historial reciente ({offers.length - pendingCount})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "all"}
            onClick={() => setTab("all")}
            className={`min-h-10 rounded-full px-4 text-xs font-medium transition-colors sm:text-sm ${
              tab === "all"
                ? "bg-[#121210] text-white"
                : "border border-black/[0.12] bg-background text-foreground hover:border-foreground"
            }`}
          >
            Todas ({offers.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "employers"}
            onClick={() => setTab("employers")}
            className={`min-h-10 rounded-full px-4 text-xs font-medium transition-colors sm:text-sm ${
              tab === "employers"
                ? "bg-[#121210] text-white"
                : "border border-black/[0.12] bg-background text-foreground hover:border-foreground"
            }`}
          >
            Empresas ({employers.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => void loadOffers()}
          disabled={loading}
          className="inline-flex min-h-10 items-center gap-2 rounded-full border border-black/[0.12] bg-background px-4 text-xs font-medium text-foreground hover:border-foreground disabled:opacity-50"
        >
          <RefreshCwIcon className={`size-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          <span>Actualizar</span>
        </button>
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {feedback}
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-black/[0.08] bg-[#FAFAFA] p-6 text-sm text-muted-foreground">
          Cargando avisos para revisión...
        </div>
      ) : tab === "employers" ? (
        employers.length === 0 ? (
          <div className="rounded-2xl border border-black/[0.08] bg-[#FAFAFA] p-6 text-sm text-muted-foreground">
            No hay empresas registradas en esta vista.
          </div>
        ) : (
          <div className="space-y-4">
            {employers.map((emp) => {
              const isBusy = busyId === emp.id
              const showSuspendReason = pendingAction?.id === emp.id && pendingAction.action === "suspend_employer"
              return (
                <article
                  key={emp.id}
                  className="space-y-3 rounded-2xl border border-black/[0.09] bg-background p-5 sm:p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-medium text-foreground">{emp.name}</h3>
                      <p className="text-xs text-muted-foreground">
                        Slug: {emp.slug} · RUT: {emp.rut || "Sin RUT"} · Dominio: {emp.primary_domain || "Sin dominio"} · Avisos aprobados: {emp.approved_offers_count}
                      </p>
                      <p className="mt-1 text-xs font-medium text-foreground">
                        Estado: {emp.status} · Nivel: {emp.trust_tier}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {emp.status !== "verified" && emp.status !== "trusted" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleAction(emp.id, "verify_employer")}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#121210] px-4 text-xs font-medium text-white hover:bg-[#121210]/90 disabled:opacity-50"
                        >
                          <CheckCircle2Icon className="size-3.5" aria-hidden="true" />
                          <span>Verificar empresa</span>
                        </button>
                      )}
                      {emp.status !== "suspended" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setPendingAction({ id: emp.id, action: "suspend_employer" })}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-red-300 bg-red-50 px-4 text-xs font-medium text-red-800 hover:bg-red-100 disabled:opacity-50"
                        >
                          <XCircleIcon className="size-3.5" aria-hidden="true" />
                          <span>Suspender empresa</span>
                        </button>
                      )}
                    </div>
                  </div>
                  {showSuspendReason && (
                    <div className="flex flex-wrap items-center gap-2 border-t border-black/[0.06] pt-3">
                      <input
                        type="text"
                        placeholder="Motivo de suspensión (mín. 5 caracteres)..."
                        value={reasonDraft[emp.id] ?? ""}
                        onChange={(e) => setReasonDraft((prev) => ({ ...prev, [emp.id]: e.target.value }))}
                        className="min-w-64 flex-1 rounded-xl border border-black/[0.12] px-3 py-2 text-xs"
                      />
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleAction(emp.id, "suspend_employer", reasonDraft[emp.id] ?? "")}
                        className="min-h-9 rounded-full bg-red-700 px-4 text-xs font-medium text-white"
                      >
                        Confirmar suspensión
                      </button>
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        )
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-black/[0.08] bg-[#FAFAFA] p-6 text-sm text-muted-foreground">
          No hay avisos en esta vista.
        </div>
      ) : (
        <div className="space-y-5">
          {filtered.map((offer) => {
            const isBusy = busyId === offer.id
            const showReasonBox = pendingAction?.id === offer.id
            const salaryLabel =
              offer.salary?.min || offer.salary?.max
                ? [formatClp(offer.salary.min), formatClp(offer.salary.max)].filter(Boolean).join(" a ")
                : "No informado"

            return (
              <article
                key={offer.id}
                className="space-y-4 rounded-2xl border border-black/[0.09] bg-background p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[#121210]/8 px-2.5 py-0.5 text-xs font-medium text-foreground">
                        {STATUS_LABELS[offer.moderation_status] ?? offer.moderation_status}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        Publicado: {offer.date_posted} · ID: {offer.id}
                      </span>
                    </div>
                    <h2 className="text-lg font-semibold text-foreground">{offer.title}</h2>
                    <p className="text-sm text-muted-foreground">
                      {offer.company}
                      {offer.employer_rut ? ` · RUT ${offer.employer_rut}` : ""}
                      {offer.employer_email_domain ? ` · @${offer.employer_email_domain}` : ""}
                    </p>
                  </div>

                  <a
                    href={offer.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-black/[0.12] px-3.5 text-xs font-medium text-foreground hover:border-foreground"
                  >
                    <span>URL postulación</span>
                    <ExternalLinkIcon className="size-3.5" aria-hidden="true" />
                  </a>
                </div>

                <div className="flex flex-wrap gap-2 text-xs">
                  <span
                    className={`rounded-full px-2.5 py-1 font-medium ${
                      offer.signals.corporateDomainMatch
                        ? "bg-emerald-50 text-emerald-900 border border-emerald-200"
                        : "bg-amber-50 text-amber-900 border border-amber-200"
                    }`}
                  >
                    {offer.signals.corporateDomainMatch ? "Dominio corporativo verificado" : "Correo gratuito / sin coincidencia"}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-1 font-medium ${
                      offer.signals.rutValid
                        ? "bg-emerald-50 text-emerald-900 border border-emerald-200"
                        : "bg-amber-50 text-amber-900 border border-amber-200"
                    }`}
                  >
                    {offer.signals.rutValid ? "RUT válido (Mód. 11)" : "Sin RUT validado"}
                  </span>
                  {offer.signals.duplicateLikely && (
                    <span className="rounded-full border border-red-200 bg-red-50 px-2.5 py-1 font-medium text-red-900">
                      Posible duplicado
                    </span>
                  )}
                  <span className="rounded-full border border-black/[0.1] bg-[#FAFAFA] px-2.5 py-1 font-medium text-foreground">
                    Riesgo: {offer.signals.riskScore}/100
                  </span>
                </div>

                {offer.signals.flags.length > 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-xs text-amber-950">
                    <div className="flex items-center gap-1.5 font-medium">
                      <ShieldAlertIcon className="size-4 shrink-0" aria-hidden="true" />
                      <span>Señales detectadas</span>
                    </div>
                    <ul className="mt-1.5 list-disc space-y-1 pl-5">
                      {offer.signals.flags.map((flag) => (
                        <li key={flag}>{flag}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="grid gap-2 rounded-xl border border-black/[0.08] bg-[#FAFAFA] p-3.5 text-xs text-muted-foreground sm:grid-cols-3">
                  <div>
                    <strong className="text-foreground">Ubicación:</strong>{" "}
                    {[offer.comuna, offer.region_slug].filter(Boolean).join(", ") || "Remoto / Todo Chile"}
                  </div>
                  <div>
                    <strong className="text-foreground">Condiciones:</strong>{" "}
                    {[offer.modality, offer.schedule, offer.contract].filter(Boolean).join(" · ")}
                  </div>
                  <div>
                    <strong className="text-foreground">Sueldo:</strong> {salaryLabel}
                  </div>
                </div>

                <p className="max-h-36 overflow-y-auto whitespace-pre-line rounded-xl border border-black/[0.06] bg-background p-3 text-xs leading-relaxed text-muted-foreground">
                  {offer.description}
                </p>

                {offer.moderation_reason && (
                  <p className="rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-3 py-2 text-xs text-foreground">
                    <strong>Motivo registrado:</strong> {offer.moderation_reason}
                  </p>
                )}

                {showReasonBox && (
                  <div className="space-y-3 rounded-xl border border-black/[0.12] bg-[#FAFAFA] p-4">
                    <label htmlFor={`reason-${offer.id}`} className="block text-xs font-medium text-foreground">
                      {pendingAction.action === "reject"
                        ? "Motivo del rechazo (obligatorio):"
                        : "Cambios solicitados al empleador (obligatorio):"}
                    </label>
                    <textarea
                      id={`reason-${offer.id}`}
                      rows={2}
                      value={reasonDraft[offer.id] ?? ""}
                      onChange={(e) => setReasonDraft((prev) => ({ ...prev, [offer.id]: e.target.value }))}
                      placeholder="Ej. Especifica rango salarial o corrige la URL de postulación."
                      className="w-full rounded-xl border border-black/[0.12] bg-background p-2.5 text-sm text-foreground outline-none focus:border-foreground"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void handleAction(offer.id, pendingAction.action, reasonDraft[offer.id] ?? "")
                        }
                        className="inline-flex min-h-10 items-center rounded-full bg-[#121210] px-4 text-xs font-medium text-white hover:bg-[#121210]/85 disabled:opacity-50"
                      >
                        {isBusy ? "Guardando..." : "Confirmar decisión"}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setPendingAction(null)}
                        className="inline-flex min-h-10 items-center rounded-full border border-black/[0.12] bg-background px-4 text-xs font-medium text-foreground"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleAction(offer.id, "approve")}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#121210] px-4 text-xs font-medium text-white hover:bg-[#121210]/85 disabled:opacity-50 sm:text-sm"
                  >
                    <CheckCircle2Icon className="size-4" aria-hidden="true" />
                    <span>Aprobar y publicar</span>
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => setPendingAction({ id: offer.id, action: "request_changes" })}
                    className="inline-flex min-h-11 items-center rounded-full border border-black/[0.14] bg-background px-4 text-xs font-medium text-foreground hover:border-foreground disabled:opacity-50 sm:text-sm"
                  >
                    Solicitar cambios
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => setPendingAction({ id: offer.id, action: "reject" })}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-4 text-xs font-medium text-red-900 hover:border-red-400 disabled:opacity-50 sm:text-sm"
                  >
                    <XCircleIcon className="size-4" aria-hidden="true" />
                    <span>Rechazar</span>
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
