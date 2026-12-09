"use client"

import {
  CheckCircle2Icon,
  DownloadIcon,
  Edit3Icon,
  LogOutIcon,
  MailIcon,
  RefreshCwIcon,
  ShieldAlertIcon,
  Trash2Icon,
  XCircleIcon,
} from "lucide-react"
import Link from "next/link"
import { useCallback, useEffect, useState } from "react"
import {
  catalogScheduleLabels,
  contractLabels,
  modalities,
  schedules,
  type CatalogContract,
  type CatalogSchedule,
} from "@/lib/jobs/catalog-model"
import { modalityLabels, type Modality } from "@/lib/jobs/types"
import { BulkUploadTab } from "./employer-panel/BulkUploadTab"
import { FeedsAtsTab } from "./employer-panel/FeedsAtsTab"
import { RegisterClaimForm } from "./employer-panel/RegisterClaimForm"
import { StatsAuditTab } from "./employer-panel/StatsAuditTab"
import { TalentSearchTab } from "./employer-panel/TalentSearchTab"
import { TeamRolesTab } from "./employer-panel/TeamRolesTab"
import type {
  AuditLogItem,
  EmployerCompanySummary,
  EmployerFeedItem,
  EmployerRole,
  ImportBatchItem,
} from "./employer-panel/types"

interface PanelOffer {
  id: string
  title: string
  company: string
  comuna: string | null
  modality: string | null
  schedule: string | null
  contract: string | null
  salary: { min?: number; max?: number } | null
  description: string
  availability: string
  moderation_status: string | null
  date_posted: string
  valid_through: string | null
  views: number
  apply_clicks: number
  direct_applications_count: number
}

interface DirectApplication {
  id: string
  offer_id: string
  applicant_name: string
  applicant_email: string
  applicant_phone: string | null
  cover_message: string | null
  cv_payload: Record<string, unknown>
  match_score: number | null
  status: string
  first_status_change_at: string | null
  created_at: string
}

interface AtsConnectionItem {
  id: string
  company_name: string
  provider: string
  portal_slug_or_token: string
  status: string
  verified_at: string | null
}

interface Props {
  initialSession: { email: string; companySlug: string | null } | null
  magicLinkError?: string | null
  magicToken?: string | null
}

const APP_STATUS_OPTIONS = [
  { value: "recibida", label: "Recibida" },
  { value: "en_revision", label: "En revisión" },
  { value: "entrevista", label: "Entrevista" },
  { value: "descartada", label: "Descartada" },
  { value: "contratada", label: "Contratada" },
] as const

const CHILE_CONTRACTS: CatalogContract[] = ["indefinido", "plazo-fijo", "obra", "honorarios", "practica"]

export function EmployerPanel({ initialSession, magicLinkError, magicToken }: Props) {
  const [session, setSession] = useState(initialSession)
  const [loginEmail, setLoginEmail] = useState("")
  const [loginBusy, setLoginBusy] = useState(false)
  const [loginMsg, setLoginMsg] = useState("")
  const [loginPreviewUrl, setLoginPreviewUrl] = useState("")
  const [loginError, setLoginError] = useState(magicLinkError ?? "")

  const [loading, setLoading] = useState(Boolean(initialSession))
  const [companyName, setCompanyName] = useState("")
  const [activeEmployer, setActiveEmployer] = useState<EmployerCompanySummary | null>(null)
  const [companies, setCompanies] = useState<Array<{ employer: EmployerCompanySummary; role: EmployerRole }>>([])
  const [myRole, setMyRole] = useState<EmployerRole | null>(null)
  const [feeds, setFeeds] = useState<EmployerFeedItem[]>([])
  const [batches, setBatches] = useState<ImportBatchItem[]>([])
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([])
  const [activeTab, setActiveTab] = useState<"avisos" | "carga-masiva" | "talento" | "equipo" | "feeds" | "estadisticas">("avisos")
  const [offers, setOffers] = useState<PanelOffer[]>([])
  const [applications, setApplications] = useState<DirectApplication[]>([])
  const [atsConnections, setAtsConnections] = useState<AtsConnectionItem[]>([])
  const [companyNote, setCompanyNote] = useState("")
  const [feedback, setFeedback] = useState("")
  const [errorMsg, setErrorMsg] = useState("")

  const [editingOfferId, setEditingOfferId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState("")
  const [editComuna, setEditComuna] = useState("")
  const [editModality, setEditModality] = useState<Modality>("hibrido")
  const [editSchedule, setEditSchedule] = useState<CatalogSchedule>("completa")
  const [editContract, setEditContract] = useState<CatalogContract>("indefinido")
  const [editSalaryMin, setEditSalaryMin] = useState("")
  const [editSalaryMax, setEditSalaryMax] = useState("")
  const [editDescription, setEditDescription] = useState("")

  const loadPanel = useCallback(async () => {
    setLoading(true)
    setErrorMsg("")
    try {
      const res = await fetch("/api/empresas/panel", { cache: "no-store" })
      if (res.status === 401) {
        setSession(null)
        return
      }
      const json = (await res.json()) as {
        ok?: boolean
        session?: { email: string; companySlug: string | null; companyName: string }
        activeEmployer?: EmployerCompanySummary | null
        companies?: Array<{ employer: EmployerCompanySummary; role: EmployerRole }>
        myRole?: EmployerRole | null
        feeds?: EmployerFeedItem[]
        batches?: ImportBatchItem[]
        auditLogs?: AuditLogItem[]
        offers?: PanelOffer[]
        applications?: DirectApplication[]
        atsConnections?: AtsConnectionItem[]
        companyNote?: { comment: string } | null
        message?: string
      }
      if (!res.ok || !json.ok) {
        setErrorMsg(json.message ?? "No pudimos cargar el panel.")
        return
      }
      if (json.session) {
        setSession({ email: json.session.email, companySlug: json.session.companySlug })
        setCompanyName(json.session.companyName)
      }
      setActiveEmployer(json.activeEmployer ?? null)
      setCompanies(json.companies ?? [])
      setMyRole(json.myRole ?? null)
      setFeeds(json.feeds ?? [])
      setBatches(json.batches ?? [])
      setAuditLogs(json.auditLogs ?? [])
      setOffers(json.offers ?? [])
      setApplications(json.applications ?? [])
      setAtsConnections(json.atsConnections ?? [])
      setCompanyNote(json.companyNote?.comment ?? "")
    } catch {
      setErrorMsg("Error de conexión al cargar el panel.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (session) {
      const frame = requestAnimationFrame(() => {
        void loadPanel()
      })
      return () => cancelAnimationFrame(frame)
    }
    if (!magicToken) return
    let cancelled = false
    const frame = requestAnimationFrame(() => setLoginBusy(true))
    fetch("/api/empresas/panel/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: magicToken }),
    })
      .then((res) => res.json().then((json) => ({ ok: res.ok, json })))
      .then(({ ok, json }) => {
        if (cancelled) return
        if (ok && json.ok && json.email) {
          setSession({ email: json.email as string, companySlug: (json.companySlug as string | null) ?? null })
          window.history.replaceState({}, "", "/empresas/panel")
        } else {
          setLoginError((json.message as string) ?? "El enlace mágico no es válido o venció.")
        }
      })
      .catch(() => {
        if (!cancelled) setLoginError("Error de conexión al validar el enlace mágico.")
      })
      .finally(() => {
        cancelAnimationFrame(frame)
        if (!cancelled) setLoginBusy(false)
      })
    return () => {
      cancelled = true
    }
  }, [session, magicToken, loadPanel])

  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoginError("")
    setLoginMsg("")
    setLoginPreviewUrl("")
    setLoginBusy(true)
    try {
      const res = await fetch("/api/empresas/panel/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail.trim() }),
      })
      const json = (await res.json()) as { ok?: boolean; message?: string; previewUrl?: string }
      if (!res.ok || !json.ok) {
        setLoginError(json.message ?? "No pudimos enviar el enlace de acceso.")
        return
      }
      setLoginMsg(json.message ?? "Revisa tu correo corporativo para ingresar.")
      if (json.previewUrl) setLoginPreviewUrl(json.previewUrl)
    } catch {
      setLoginError("Error de conexión al solicitar el enlace.")
    } finally {
      setLoginBusy(false)
    }
  }

  async function handleLogout() {
    await fetch("/api/empresas/panel/auth", { method: "DELETE" })
    setSession(null)
  }

  async function runAction(payload: Record<string, unknown>) {
    setFeedback("")
    setErrorMsg("")
    try {
      const res = await fetch("/api/empresas/panel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const json = (await res.json()) as { ok?: boolean; message?: string }
      if (!res.ok || !json.ok) {
        setErrorMsg(json.message ?? "No pudimos completar la acción.")
        return false
      }
      setFeedback(json.message ?? "Cambio guardado.")
      await loadPanel()
      return true
    } catch {
      setErrorMsg("Error de conexión al guardar.")
      return false
    }
  }

  function startEditing(offer: PanelOffer) {
    setEditingOfferId(offer.id)
    setEditTitle(offer.title)
    setEditComuna(offer.comuna ?? "")
    setEditModality((offer.modality as Modality) || "hibrido")
    setEditSchedule((offer.schedule as CatalogSchedule) || "completa")
    setEditContract((offer.contract as CatalogContract) || "indefinido")
    setEditSalaryMin(offer.salary?.min ? String(offer.salary.min) : "")
    setEditSalaryMax(offer.salary?.max ? String(offer.salary.max) : "")
    setEditDescription(offer.description)
  }

  async function handleEditSave(e: React.FormEvent) {
    e.preventDefault()
    if (!editingOfferId) return
    const ok = await runAction({
      action: "edit_offer",
      offerId: editingOfferId,
      title: editTitle.trim(),
      comuna: editComuna.trim(),
      modality: editModality,
      schedule: editSchedule,
      contract: editContract,
      salaryMin: editSalaryMin ? Number(editSalaryMin) : null,
      salaryMax: editSalaryMax ? Number(editSalaryMax) : null,
      description: editDescription.trim(),
    })
    if (ok) setEditingOfferId(null)
  }

  function downloadApplicationsJson() {
    const slug = session?.companySlug ?? "empresa"
    const blob = new Blob([JSON.stringify(applications, null, 2)], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `postulaciones-${slug}.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  async function switchCompany(employerId: string) {
    setFeedback("")
    setErrorMsg("")
    const res = await fetch("/api/empresas/panel/switch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ employerId }),
    })
    if (res.ok) {
      await loadPanel()
    } else {
      setErrorMsg("No pudimos cambiar de empresa.")
    }
  }

  if (!session) {
    return (
      <section className="mx-auto max-w-lg space-y-5 rounded-2xl border border-black/[0.09] bg-background p-6 sm:p-8">
        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-foreground">Ingreso para empleadores verificados</h2>
          <p className="text-sm text-muted-foreground">
            Ingresa el correo corporativo con el que publicaste un aviso o conectaste tu ATS. Te enviaremos un enlace
            mágico de un solo uso.
          </p>
        </div>

        <form onSubmit={handleLoginSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="employer-login-email" className="block text-xs font-medium text-foreground">
              Correo corporativo
            </label>
            <input
              id="employer-login-email"
              type="email"
              required
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              placeholder="personas@tuempresa.cl"
              className="min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3 text-sm text-foreground focus:border-foreground focus:outline-none"
            />
          </div>

          {loginError && (
            <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900">
              <ShieldAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{loginError}</span>
            </div>
          )}

          {loginMsg && (
            <div role="status" className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-950">
              <p className="flex items-center gap-1.5 font-semibold">
                <CheckCircle2Icon className="size-4 shrink-0" aria-hidden="true" />
                <span>{loginMsg}</span>
              </p>
              {loginPreviewUrl && (
                <p>
                  Enlace de desarrollo:{" "}
                  <a href={loginPreviewUrl} className="font-medium underline underline-offset-2">
                    {loginPreviewUrl}
                  </a>
                </p>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={loginBusy}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#121210] px-5 text-sm font-medium text-white hover:bg-[#121210]/85 disabled:opacity-50"
          >
            <MailIcon className="size-4" aria-hidden="true" />
            <span>{loginBusy ? "Enviando..." : "Enviar enlace de acceso"}</span>
          </button>
        </form>
      </section>
    )
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-black/[0.09] bg-background p-5">
        <div className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground">Sesión verificada: {session.email}</p>
          <h2 className="text-lg font-semibold text-foreground">{companyName || "Panel de empresa"}</h2>
          {session.companySlug && (
            <Link href={`/empresas/${session.companySlug}`} className="text-xs underline underline-offset-2">
              Ver perfil público de la empresa
            </Link>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {companies.length > 1 && activeEmployer && (
            <select
              aria-label="Cambiar empresa activa"
              value={activeEmployer.id}
              onChange={(e) => void switchCompany(e.target.value)}
              className="min-h-10 rounded-full border border-black/[0.15] bg-background px-3 text-xs font-medium text-foreground"
            >
              {companies.map((c) => (
                <option key={c.employer.id} value={c.employer.id}>
                  {c.employer.name} ({c.role})
                </option>
              ))}
            </select>
          )}
          <Link
            href="/empresas/publicar"
            className="inline-flex min-h-10 items-center rounded-full bg-[#121210] px-4 text-xs font-medium text-white hover:bg-[#121210]/85"
          >
            Publicar nuevo aviso
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-black/[0.15] px-4 text-xs font-medium text-foreground hover:border-foreground"
          >
            <LogOutIcon className="size-3.5" aria-hidden="true" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </div>

      {!loading && !activeEmployer && <RegisterClaimForm onSuccess={() => void loadPanel()} />}

      <nav className="flex flex-wrap gap-2" aria-label="Secciones del panel de empresas">
        {(
          [
            ["avisos", "Avisos y postulaciones"],
            ["carga-masiva", "Carga Excel / CSV"],
            ["talento", "Búsqueda de talento"],
            ["equipo", "Equipo y roles"],
            ["feeds", "Feeds JSON / XML"],
            ["estadisticas", "Estadísticas y auditoría"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveTab(key)}
            className={`min-h-9 rounded-full px-4 text-xs font-medium transition-colors ${
              activeTab === key
                ? "bg-[#121210] text-white"
                : "border border-black/[0.12] bg-background text-foreground hover:border-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      {feedback && (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-950">
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-medium text-red-900">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-muted-foreground">Cargando avisos, postulaciones y conexiones...</p>
      ) : activeTab === "carga-masiva" ? (
        <BulkUploadTab batches={batches} onReload={() => void loadPanel()} />
      ) : activeTab === "talento" ? (
        <TalentSearchTab offers={offers} />
      ) : activeTab === "equipo" ? (
        <TeamRolesTab myRole={myRole} />
      ) : activeTab === "feeds" ? (
        <FeedsAtsTab feeds={feeds} onReload={() => void loadPanel()} />
      ) : activeTab === "estadisticas" ? (
        <StatsAuditTab offers={offers} auditLogs={auditLogs} isOwner={myRole === "propietario"} />
      ) : (
        <>
          <section className="space-y-4">
            <h3 className="text-base font-semibold text-foreground">Tus avisos ({offers.length})</h3>
            {offers.length === 0 ? (
              <p className="rounded-2xl border border-black/[0.09] bg-[#FAFAFA] p-5 text-sm text-muted-foreground">
                No hay avisos directos registrados para este dominio todavía.
              </p>
            ) : (
              <ul className="space-y-3">
                {offers.map((offer) => (
                  <li key={offer.id} className="space-y-3 rounded-2xl border border-black/[0.09] bg-background p-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-base font-semibold text-foreground">{offer.title}</span>
                          <span className="rounded-full border border-black/[0.09] bg-[#FAFAFA] px-2.5 py-0.5 text-[11px] font-medium">
                            {offer.availability} · {offer.moderation_status ?? "sin estado"}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground tabular-nums">
                          Publicado: {offer.date_posted} · Vigente hasta: {offer.valid_through ?? "sin fecha"} · Vistas:{" "}
                          {offer.views} · Clics postulación: {offer.apply_clicks} · Postulaciones directas:{" "}
                          {offer.direct_applications_count}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => startEditing(offer)}
                          className="inline-flex min-h-9 items-center gap-1 rounded-full border border-black/[0.15] px-3 text-xs font-medium text-foreground hover:border-foreground"
                        >
                          <Edit3Icon className="size-3.5" aria-hidden="true" />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => runAction({ action: "renew_offer", offerId: offer.id })}
                          className="inline-flex min-h-9 items-center gap-1 rounded-full border border-black/[0.15] px-3 text-xs font-medium text-foreground hover:border-foreground"
                        >
                          <RefreshCwIcon className="size-3.5" aria-hidden="true" />
                          <span>Renovar (máx. 60d)</span>
                        </button>
                        {offer.availability !== "closed" && (
                          <button
                            type="button"
                            onClick={() => runAction({ action: "close_offer", offerId: offer.id })}
                            className="inline-flex min-h-9 items-center gap-1 rounded-full border border-red-200 bg-red-50 px-3 text-xs font-medium text-red-900 hover:bg-red-100"
                          >
                            <XCircleIcon className="size-3.5" aria-hidden="true" />
                            <span>Cerrar</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {editingOfferId === offer.id && (
                      <form onSubmit={handleEditSave} className="space-y-3 border-t border-black/[0.08] pt-4">
                        <p className="text-xs text-amber-800">
                          Al editar un aviso, su estado vuelve a revisión de moderación (pending_review).
                        </p>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <input
                            type="text"
                            required
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            placeholder="Cargo"
                            className="min-h-10 rounded-xl border border-black/[0.15] px-3 text-xs"
                          />
                          <input
                            type="text"
                            value={editComuna}
                            onChange={(e) => setEditComuna(e.target.value)}
                            placeholder="Comuna"
                            className="min-h-10 rounded-xl border border-black/[0.15] px-3 text-xs"
                          />
                          <select
                            value={editModality}
                            onChange={(e) => setEditModality(e.target.value as Modality)}
                            className="min-h-10 rounded-xl border border-black/[0.15] px-3 text-xs"
                          >
                            {modalities.map((m) => (
                              <option key={m} value={m}>
                                {modalityLabels[m]}
                              </option>
                            ))}
                          </select>
                          <select
                            value={editSchedule}
                            onChange={(e) => setEditSchedule(e.target.value as CatalogSchedule)}
                            className="min-h-10 rounded-xl border border-black/[0.15] px-3 text-xs"
                          >
                            {schedules.map((s) => (
                              <option key={s} value={s}>
                                {catalogScheduleLabels[s]}
                              </option>
                            ))}
                          </select>
                          <select
                            value={editContract}
                            onChange={(e) => setEditContract(e.target.value as CatalogContract)}
                            className="min-h-10 rounded-xl border border-black/[0.15] px-3 text-xs"
                          >
                            {CHILE_CONTRACTS.map((c) => (
                              <option key={c} value={c}>
                                {contractLabels[c]}
                              </option>
                            ))}
                          </select>
                          <div className="flex gap-2">
                            <input
                              type="number"
                              value={editSalaryMin}
                              onChange={(e) => setEditSalaryMin(e.target.value)}
                              placeholder="Sueldo mín."
                              className="min-h-10 w-full rounded-xl border border-black/[0.15] px-3 text-xs"
                            />
                            <input
                              type="number"
                              value={editSalaryMax}
                              onChange={(e) => setEditSalaryMax(e.target.value)}
                              placeholder="Sueldo máx."
                              className="min-h-10 w-full rounded-xl border border-black/[0.15] px-3 text-xs"
                            />
                          </div>
                        </div>
                        <textarea
                          required
                          minLength={80}
                          rows={4}
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                          className="w-full rounded-xl border border-black/[0.15] p-3 text-xs"
                        />
                        <div className="flex gap-2">
                          <button
                            type="submit"
                            className="inline-flex min-h-9 items-center rounded-full bg-[#121210] px-4 text-xs font-medium text-white"
                          >
                            Guardar y enviar a revisión
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingOfferId(null)}
                            className="inline-flex min-h-9 items-center rounded-full border border-black/[0.15] px-4 text-xs font-medium"
                          >
                            Cancelar
                          </button>
                        </div>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-foreground">
                Postulaciones directas ({applications.length})
              </h3>
              {applications.length > 0 && (
                <button
                  type="button"
                  onClick={downloadApplicationsJson}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-black/[0.15] px-4 text-xs font-medium text-foreground hover:border-foreground"
                >
                  <DownloadIcon className="size-3.5" aria-hidden="true" />
                  <span>Descargar postulaciones y CV (JSON)</span>
                </button>
              )}
            </div>

            {applications.length === 0 ? (
              <p className="rounded-2xl border border-black/[0.09] bg-[#FAFAFA] p-5 text-sm text-muted-foreground">
                Aún no hay postulaciones directas recibidas.
              </p>
            ) : (
              <ul className="space-y-3">
                {applications.map((app) => (
                  <li key={app.id} className="space-y-2 rounded-2xl border border-black/[0.09] bg-background p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <p className="text-sm font-semibold text-foreground">{app.applicant_name}</p>
                        <p className="text-xs text-muted-foreground">
                          {app.applicant_email}
                          {app.applicant_phone ? ` · ${app.applicant_phone}` : ""} · Aviso: {app.offer_id}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <label htmlFor={`status-${app.id}`} className="text-xs text-muted-foreground">
                          Estado:
                        </label>
                        <select
                          id={`status-${app.id}`}
                          value={app.status}
                          onChange={(e) =>
                            runAction({
                              action: "update_application_status",
                              applicationId: app.id,
                              status: e.target.value,
                            })
                          }
                          className="min-h-9 rounded-xl border border-black/[0.15] bg-background px-3 text-xs font-medium"
                        >
                          {APP_STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    {app.cover_message && (
                      <p className="rounded-xl bg-[#FAFAFA] p-3 text-xs text-foreground/90">{app.cover_message}</p>
                    )}
                    <p className="text-[11px] text-muted-foreground">
                      Recibida: {app.created_at.slice(0, 10)}
                      {app.first_status_change_at
                        ? ` · Primer cambio de estado: ${app.first_status_change_at.slice(0, 10)}`
                        : " · Sin respuesta registrada aún"}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="space-y-4">
            <h3 className="text-base font-semibold text-foreground">
              Conexiones ATS ({atsConnections.length})
            </h3>
            {atsConnections.length === 0 ? (
              <p className="rounded-2xl border border-black/[0.09] bg-[#FAFAFA] p-5 text-sm text-muted-foreground">
                No tienes conexiones ATS registradas con este correo.{" "}
                <Link href="/empresas/conectar" className="underline underline-offset-2">
                  Conectar un ATS
                </Link>
              </p>
            ) : (
              <ul className="space-y-3">
                {atsConnections.map((conn) => (
                  <li
                    key={conn.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/[0.09] bg-background p-4"
                  >
                    <div className="space-y-0.5 text-xs">
                      <p className="font-semibold text-foreground">
                        {conn.company_name} · {conn.provider} ({conn.portal_slug_or_token})
                      </p>
                      <p className="text-muted-foreground">Estado: {conn.status}</p>
                    </div>
                    {conn.status !== "revoked" && (
                      <button
                        type="button"
                        onClick={() => runAction({ action: "revoke_ats", connectionId: conn.id })}
                        className="inline-flex min-h-9 items-center gap-1 rounded-full border border-red-200 bg-red-50 px-3.5 text-xs font-medium text-red-900 hover:bg-red-100"
                      >
                        <Trash2Icon className="size-3.5" aria-hidden="true" />
                        <span>Revocar conexión</span>
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="space-y-3 rounded-2xl border border-black/[0.09] bg-background p-5">
            <h3 className="text-base font-semibold text-foreground">Comentario de la empresa</h3>
            <p className="text-xs text-muted-foreground">
              Este texto se publica en el perfil público de tu empresa (/empresas/[slug]) con la etiqueta «Comentario
              de la empresa».
            </p>
            <textarea
              rows={3}
              maxLength={1200}
              value={companyNote}
              onChange={(e) => setCompanyNote(e.target.value)}
              placeholder="Ej. Nuestro proceso de selección consta de dos entrevistas y respondemos en un plazo máximo de 10 días hábiles."
              className="w-full rounded-xl border border-black/[0.15] p-3 text-sm text-foreground focus:border-foreground focus:outline-none"
            />
            <button
              type="button"
              onClick={() => runAction({ action: "save_company_note", comment: companyNote, companyName })}
              className="inline-flex min-h-10 items-center rounded-full bg-[#121210] px-5 text-xs font-medium text-white hover:bg-[#121210]/85"
            >
              Guardar comentario público
            </button>
          </section>
        </>
      )}
    </div>
  )
}
