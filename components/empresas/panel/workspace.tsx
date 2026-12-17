"use client"

import {
  ActivityIcon,
  ArrowRightIcon,
  BriefcaseBusinessIcon,
  Building2Icon,
  ChevronsUpDownIcon,
  CircleCheckIcon,
  FileSpreadsheetIcon,
  LayoutGridIcon,
  LogOutIcon,
  MenuIcon,
  PlugIcon,
  PlusIcon,
  ShieldAlertIcon,
  TelescopeIcon,
  UserPlusIcon,
  UsersRoundIcon,
} from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { BulkUploadTab } from "@/components/jobs/employer-panel/BulkUploadTab"
import { FeedsAtsTab } from "@/components/jobs/employer-panel/FeedsAtsTab"
import { StatsAuditTab } from "@/components/jobs/employer-panel/StatsAuditTab"
import { TalentSearchTab } from "@/components/jobs/employer-panel/TalentSearchTab"
import { trackOncePerSession } from "@/lib/analytics"
import type { EmployerPermission } from "@/lib/empresas/roles"
import { cn } from "@/lib/utils"
import { ApplicantsView } from "./applicants"
import { CompanyView } from "./company"
import { ComposerView } from "./composer"
import { buildDemoPanelData } from "./demo"
import { PanelLogin } from "./login"
import {
  EMPLOYER_STATUS_META,
  isManagedOffer,
  ROLE_LABEL,
  type ApplicationStatus,
  type OfferAction,
  type OfferDraft,
  type PanelApplication,
  type PanelData,
  type PanelOffer,
  type PanelView,
} from "./model"
import type { RegionOption } from "./offer-form"
import { OffersView } from "./offers"
import { OverviewView } from "./overview"
import { TeamView } from "./team"
import { BTN_PRIMARY, BTN_SOFT, Card, CardTitle, CompanyMark, EmptyState, ICON_BTN, PersonAvatar, Sheet, TonePill } from "./ui"

/* ---------- Contrato entre el marco y cada vista ---------- */

export interface GoOptions {
  offerId?: string
  applicationId?: string
  status?: string
  edit?: boolean
}

export interface PanelActions {
  isDemo: boolean
  can: (p: EmployerPermission) => boolean
  go: (view: PanelView, opts?: GoOptions) => void
  notify: (message: string, tone?: ToastTone) => void
  reload: () => Promise<void>
  offerAction: (offer: PanelOffer, action: OfferAction) => Promise<boolean>
  editOffer: (offer: PanelOffer, draft: OfferDraft) => Promise<boolean>
  createOffer: (draft: OfferDraft, status: "published" | "draft") => Promise<{ ok: boolean; message: string; live?: boolean }>
  setApplicationStatus: (app: PanelApplication, status: ApplicationStatus) => Promise<boolean>
  saveNote: (comment: string) => Promise<boolean>
  revokeAts: (id: string) => Promise<boolean>
  uploadLogo: (file: File) => Promise<boolean>
  removeLogo: () => Promise<boolean>
}

type ToastTone = "success" | "error" | "info"

interface Props {
  initialSession: { email: string; companySlug: string | null } | null
  magicToken?: string | null
  inviteToken?: string | null
  demo?: boolean
  initialView?: string | null
  autoOpenNew?: boolean
  preloadedAts?: { provider: string; slug: string }
  regions: RegionOption[]
}

type Phase = "validating" | "login" | "loading" | "ready" | "unavailable" | "error"

const VIEWS: PanelView[] = ["resumen", "avisos", "postulantes", "publicar", "talento", "carga", "integraciones", "equipo", "empresa", "actividad"]

const VIEW_COPY: Record<PanelView, { title: string; subtitle: string }> = {
  resumen: { title: "Resumen", subtitle: "" },
  avisos: { title: "Avisos", subtitle: "Publica, renueva y cierra tus avisos. Mira cuántas personas los ven y postulan." },
  postulantes: { title: "Postulantes", subtitle: "Revisa cada CV y mueve a las personas por tu proceso de selección." },
  publicar: { title: "Publicar aviso", subtitle: "Completa los datos y revisa en la vista previa cómo lo verán quienes buscan trabajo." },
  talento: { title: "Buscar talento", subtitle: "Personas que aceptaron ser contactadas por empresas verificadas." },
  carga: { title: "Carga masiva", subtitle: "Sube muchos avisos a la vez con una planilla Excel o CSV." },
  integraciones: { title: "Integraciones", subtitle: "Conecta tu ATS o un feed para publicar tus avisos automáticamente." },
  equipo: { title: "Equipo", subtitle: "Invita a tu equipo y define qué puede hacer cada persona." },
  empresa: { title: "Tu empresa", subtitle: "Datos, verificación y presentación pública." },
  actividad: { title: "Estadísticas", subtitle: "Cifras por aviso, descargas y registro de cambios del equipo." },
}

function toView(v: string | null | undefined): PanelView {
  if (v === "carga-masiva") return "carga"
  if (v === "feeds") return "integraciones"
  return v && (VIEWS as string[]).includes(v) ? (v as PanelView) : "resumen"
}

function readViewFromUrl(): PanelView {
  return toView(new URLSearchParams(window.location.search).get("vista"))
}

function normalize(json: Record<string, unknown>): PanelData {
  const session = (json.session ?? {}) as { email?: string; companySlug?: string | null; companyName?: string }
  const note = json.companyNote as { comment?: string } | null
  return {
    email: session.email ?? "",
    companyName: session.companyName ?? "Tu empresa",
    companySlug: session.companySlug ?? null,
    activeEmployer: (json.activeEmployer as PanelData["activeEmployer"]) ?? null,
    companies: (json.companies as PanelData["companies"]) ?? [],
    myRole: (json.myRole as PanelData["myRole"]) ?? null,
    permissions: (json.permissions as EmployerPermission[]) ?? [],
    limits: (json.limits as PanelData["limits"]) ?? { offerTtlDays: 30, maxRenewals: 3, unverifiedMaxOffers: 5 },
    offers: ((json.offers as PanelOffer[]) ?? []).map((o) => ({ ...o, views: o.views ?? 0, apply_clicks: o.apply_clicks ?? 0 })),
    applications: (json.applications as PanelApplication[]) ?? [],
    atsConnections: (json.atsConnections as PanelData["atsConnections"]) ?? [],
    companyNote: note?.comment ?? "",
    feeds: (json.feeds as PanelData["feeds"]) ?? [],
    batches: (json.batches as PanelData["batches"]) ?? [],
    auditLogs: (json.auditLogs as PanelData["auditLogs"]) ?? [],
  }
}

async function postJson(url: string, body: unknown, method = "POST") {
  try {
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>
    return { ok: res.ok && json.ok !== false, status: res.status, json }
  } catch {
    return { ok: false, status: 0, json: { message: "Sin conexión. Revisa tu internet e intenta de nuevo." } as Record<string, unknown> }
  }
}

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? "Buenos días" : h < 20 ? "Buenas tardes" : "Buenas noches"
}

export function EmployerWorkspace({
  initialSession,
  magicToken,
  inviteToken,
  demo = false,
  initialView,
  autoOpenNew = false,
  preloadedAts,
  regions,
}: Props) {
  const [phase, setPhase] = useState<Phase>(() =>
    demo ? "ready" : inviteToken || magicToken ? "validating" : initialSession ? "loading" : "login",
  )
  const [data, setData] = useState<PanelData | null>(() => (demo ? buildDemoPanelData() : null))
  const [loginError, setLoginError] = useState("")
  const [errorMsg, setErrorMsg] = useState("")
  const [view, setView] = useState<PanelView>(() =>
    preloadedAts ? "integraciones" : autoOpenNew ? "publicar" : toView(initialView),
  )
  const [focus, setFocus] = useState<GoOptions>({})
  const [navKey, setNavKey] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)
  const [toast, setToast] = useState<{ message: string; tone: ToastTone; id: number } | null>(null)
  const toastTimer = useRef<number | undefined>(undefined)
  const initialAutoHandled = useRef(false)
  const arrivedWithMagicToken = useRef(Boolean(magicToken))
  const router = useRouter()

  const notify = useCallback((message: string, tone: ToastTone = "success") => {
    window.clearTimeout(toastTimer.current)
    setToast({ message, tone, id: Date.now() })
    toastTimer.current = window.setTimeout(() => setToast(null), 4200)
  }, [])

  const load = useCallback(async () => {
    if (demo) return
    try {
      const res = await fetch("/api/empresas/panel", { cache: "no-store" })
      if (res.status === 401) {
        setPhase("login")
        return
      }
      const json = (await res.json().catch(() => ({}))) as Record<string, unknown>
      if (res.status === 503) {
        setPhase("unavailable")
        return
      }
      if (!res.ok || !json.ok) {
        setErrorMsg((json.message as string) ?? "No pudimos cargar el panel.")
        setPhase("error")
        return
      }
      const normalized = normalize(json)
      setData(normalized)
      setPhase("ready")
      if (normalized.activeEmployer?.id) {
        if (arrivedWithMagicToken.current) {
          trackOncePerSession(`email_confirmed:${normalized.activeEmployer.id}`, "employer_email_confirmed")
        }
        if (normalized.activeEmployer.status === "verified") {
          trackOncePerSession(`verified:${normalized.activeEmployer.id}`, "employer_verified", {
            mode: normalized.activeEmployer.verified_mode ?? "auto",
          })
        }
      }
      if (!initialAutoHandled.current) {
        initialAutoHandled.current = true
        if (preloadedAts) {
          setView("integraciones")
        } else if (autoOpenNew || initialView === "publicar" || (!initialView && normalized.offers.length === 0)) {
          setView("publicar")
        }
      }
    } catch {
      setErrorMsg("Sin conexión. Revisa tu internet e intenta de nuevo.")
      setPhase("error")
    }
  }, [demo, autoOpenNew, initialView, preloadedAts])

  // Arranque: invitación de equipo, enlace de acceso o sesión guardada.
  useEffect(() => {
    let cancelled = false
    const frame = requestAnimationFrame(() => {
      if (demo) return
      const exchange = inviteToken
        ? postJson("/api/empresas/panel/equipo", { action: "accept_invite", token: inviteToken })
        : magicToken
          ? postJson("/api/empresas/panel/auth", { token: magicToken })
          : null
      if (exchange) {
        void exchange.then((res) => {
          if (cancelled) return
          window.history.replaceState(null, "", "/empresas/panel")
          if (res.ok) {
            if (inviteToken) notify("¡Bienvenido al equipo!", "success")
            setPhase("loading")
            void load()
          } else {
            setLoginError(
              (res.json.message as string) ??
                (inviteToken ? "La invitación no es válida o venció." : "El enlace no es válido o ya venció. Pide uno nuevo."),
            )
            setPhase("login")
          }
        })
      } else if (initialSession) {
        void load()
      }
    })
    const onPop = () => setView(readViewFromUrl())
    window.addEventListener("popstate", onPop)
    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
      window.removeEventListener("popstate", onPop)
    }
    // Solo al montar: los tokens se consumen una vez.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const can = useCallback((p: EmployerPermission) => Boolean(data?.permissions.includes(p)), [data])

  const go = useCallback(
    (next: PanelView, opts: GoOptions = {}) => {
      setView(next)
      setFocus(opts)
      setNavKey((k) => k + 1)
      setMenuOpen(false)
      const url = new URL(window.location.href)
      if (next === "resumen") url.searchParams.delete("vista")
      else url.searchParams.set("vista", next)
      window.history.pushState(null, "", url.pathname + url.search)
      window.scrollTo({ top: 0 })
    },
    [],
  )

  const patchLocal = useCallback((fn: (d: PanelData) => PanelData) => setData((d) => (d ? fn(d) : d)), [])

  const actions: PanelActions = useMemo(() => {
    const demoSaved = (message: string) => notify(`${message} (demostración: no se guarda)`, "info")
    const verified = data?.activeEmployer?.status === "verified" || data?.activeEmployer?.status === "trusted"

    return {
      isDemo: demo,
      can,
      go,
      notify,
      reload: load,

      async offerAction(offer, action) {
        const labels: Record<OfferAction, string> = {
          pause: "Aviso pausado.",
          publish: verified ? "Aviso publicado." : "Aviso enviado a revisión.",
          close: "Aviso cerrado. Ya no recibe postulaciones.",
          renew: "Vigencia renovada.",
        }
        if (demo) {
          patchLocal((d) => ({
            ...d,
            offers: d.offers.map((o) => {
              if (o.id !== offer.id) return o
              if (action === "pause") return { ...o, workflow_status: "paused", availability: "closed" }
              if (action === "close") return { ...o, workflow_status: "closed", availability: "closed" }
              if (action === "renew")
                return {
                  ...o,
                  valid_through: new Date(Date.now() + d.limits.offerTtlDays * 86_400_000).toISOString().slice(0, 10),
                  renewal_count: (o.renewal_count ?? 0) + 1,
                }
              return verified
                ? { ...o, workflow_status: "published", moderation_status: "approved", availability: "active" }
                : { ...o, workflow_status: "pending_review", moderation_status: "pending_review", availability: "closed" }
            }),
          }))
          demoSaved(labels[action])
          return true
        }
        if (action === "close" && !window.confirm(`¿Cerrar “${offer.title}”? Dejará de recibir postulaciones.`)) return false
        const res = isManagedOffer(offer)
          ? await postJson(`/api/empresas/panel/avisos/${encodeURIComponent(offer.id)}`, { action: action === "close" ? "close_filled" : action }, "PATCH")
          : action === "close" || action === "renew"
            ? await postJson("/api/empresas/panel", { action: action === "close" ? "close_offer" : "renew_offer", offerId: offer.id })
            : { ok: false, status: 400, json: { message: "Esta acción no está disponible para avisos antiguos." } as Record<string, unknown> }
        if (!res.ok) {
          notify((res.json.message as string) ?? "No pudimos completar la acción.", "error")
          return false
        }
        notify((res.json.message as string) && !isManagedOffer(offer) ? (res.json.message as string) : labels[action], "success")
        await load()
        return true
      },

      async editOffer(offer, draft) {
        if (demo) {
          patchLocal((d) => ({
            ...d,
            offers: d.offers.map((o) =>
              o.id === offer.id
                ? {
                    ...o,
                    title: draft.title,
                    description: draft.description,
                    comuna: draft.comuna || null,
                    region_slug: draft.regionSlug || null,
                    modality: draft.modality,
                    schedule: draft.schedule,
                    contract: draft.contract,
                    salary: draft.salaryMin || draft.salaryMax ? { min: draft.salaryMin ?? undefined, max: draft.salaryMax ?? undefined, basis: draft.salaryBasis } : null,
                    show_salary: draft.showSalary,
                    skills: draft.skills,
                  }
                : o,
            ),
          }))
          demoSaved("Cambios guardados.")
          return true
        }
        let res
        if (isManagedOffer(offer)) {
          res = await postJson(
            `/api/empresas/panel/avisos/${encodeURIComponent(offer.id)}`,
            {
              action: "edit",
              title: draft.title.trim(),
              description: draft.description.trim(),
              comuna: draft.comuna.trim() || null,
              regionSlug: draft.regionSlug || null,
              modality: draft.modality,
              schedule: draft.schedule,
              contract: draft.contract,
              salaryMin: draft.salaryMin,
              salaryMax: draft.salaryMax,
              salaryBasis: draft.salaryBasis,
              showSalary: draft.showSalary,
              applyMode: draft.applyMode,
              applyUrl: draft.applyMode === "external" ? draft.applyUrl.trim() : null,
            },
            "PATCH",
          )
        } else {
          if (draft.description.trim().length < 80) {
            notify("La descripción debe tener al menos 80 caracteres.", "error")
            return false
          }
          const money = (n: number | null) => (n && n >= 100_000 ? n : null)
          res = await postJson("/api/empresas/panel", {
            action: "edit_offer",
            offerId: offer.id,
            title: draft.title.trim(),
            description: draft.description.trim(),
            comuna: draft.comuna.trim(),
            modality: draft.modality,
            schedule: draft.schedule,
            contract: draft.contract,
            salaryMin: money(draft.salaryMin),
            salaryMax: money(draft.salaryMax),
          })
        }
        if (!res.ok) {
          notify((res.json.message as string) ?? "No pudimos guardar los cambios.", "error")
          return false
        }
        notify((res.json.message as string) || "Cambios guardados.", "success")
        await load()
        return true
      },

      async createOffer(draft, status) {
        if (demo) {
          const id = `demo-new-${Date.now()}`
          patchLocal((d) => ({
            ...d,
            offers: [
              {
                id,
                title: draft.title.trim(),
                company: d.companyName,
                comuna: draft.comuna || null,
                region_slug: draft.regionSlug || null,
                modality: draft.modality,
                schedule: draft.schedule,
                contract: draft.contract,
                salary: draft.salaryMin || draft.salaryMax ? { min: draft.salaryMin ?? undefined, max: draft.salaryMax ?? undefined, basis: draft.salaryBasis } : null,
                show_salary: draft.showSalary,
                apply_mode: draft.applyMode,
                url: draft.applyUrl || null,
                description: draft.description,
                skills: draft.skills,
                availability: verified && status === "published" ? "active" : "closed",
                workflow_status: status === "draft" ? "draft" : verified ? "published" : "pending_review",
                moderation_status: verified && status === "published" ? "approved" : "pending_review",
                moderation_reason: null,
                date_posted: new Date().toISOString().slice(0, 10),
                valid_through: new Date(Date.now() + d.limits.offerTtlDays * 86_400_000).toISOString().slice(0, 10),
                renewal_count: 0,
                employer_id: d.activeEmployer?.id ?? null,
                views: 0,
                apply_clicks: 0,
                direct_applications_count: 0,
              },
              ...d.offers,
            ],
          }))
          return { ok: true, message: "Guardado (demostración).", live: verified && status === "published" }
        }
        const res = await postJson("/api/empresas/panel/avisos", {
          title: draft.title.trim(),
          description: draft.description.trim(),
          comuna: draft.comuna.trim() || null,
          regionSlug: draft.regionSlug || null,
          modality: draft.modality,
          schedule: draft.schedule,
          contract: draft.contract,
          salaryMin: draft.salaryMin,
          salaryMax: draft.salaryMax,
          salaryBasis: draft.salaryBasis,
          showSalary: draft.showSalary,
          applyMode: draft.applyMode,
          applyUrl: draft.applyMode === "external" ? draft.applyUrl.trim() : null,
          skills: draft.skills,
          requirements: draft.requirements,
          status,
        })
        if (!res.ok) return { ok: false, message: (res.json.message as string) ?? "No pudimos guardar el aviso." }
        await load()
        return { ok: true, message: (res.json.message as string) ?? "Aviso guardado.", live: res.json.workflowStatus === "published" }
      },

      async setApplicationStatus(app, status) {
        const previous = app.status
        patchLocal((d) => ({
          ...d,
          applications: d.applications.map((a) =>
            a.id === app.id ? { ...a, status, first_status_change_at: a.first_status_change_at ?? new Date().toISOString() } : a,
          ),
        }))
        if (demo) {
          demoSaved("Etapa actualizada.")
          return true
        }
        const res = await postJson("/api/empresas/panel", { action: "update_application_status", applicationId: app.id, status })
        if (!res.ok) {
          patchLocal((d) => ({ ...d, applications: d.applications.map((a) => (a.id === app.id ? { ...a, status: previous } : a)) }))
          notify((res.json.message as string) ?? "No pudimos cambiar la etapa.", "error")
          return false
        }
        notify("Etapa actualizada.", "success")
        return true
      },

      async saveNote(comment) {
        if (demo) {
          patchLocal((d) => ({ ...d, companyNote: comment }))
          demoSaved("Presentación guardada.")
          return true
        }
        const res = await postJson("/api/empresas/panel", { action: "save_company_note", comment, companyName: data?.companyName })
        if (!res.ok) {
          notify((res.json.message as string) ?? "No pudimos guardar.", "error")
          return false
        }
        patchLocal((d) => ({ ...d, companyNote: comment }))
        notify("Presentación guardada.", "success")
        return true
      },

      async revokeAts(id) {
        if (demo) {
          demoSaved("Conexión revocada.")
          return true
        }
        if (!window.confirm("¿Desconectar este ATS? Sus avisos dejarán de sincronizarse.")) return false
        const res = await postJson("/api/empresas/panel", { action: "revoke_ats", connectionId: id })
        if (!res.ok) {
          notify((res.json.message as string) ?? "No pudimos desconectar el ATS.", "error")
          return false
        }
        notify("ATS desconectado.", "success")
        await load()
        return true
      },

      async uploadLogo(file) {
        if (demo) {
          demoSaved("Logo actualizado.")
          return true
        }
        try {
          const fd = new FormData()
          fd.append("file", file)
          const res = await fetch("/api/empresas/panel/logo", { method: "POST", body: fd })
          const json = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string }
          if (!res.ok || !json.ok) {
            notify(json.message ?? "No pudimos subir el logo.", "error")
            return false
          }
          notify(json.message ?? "Logo actualizado.", "success")
          await load()
          return true
        } catch {
          notify("Sin conexión al subir el logo.", "error")
          return false
        }
      },

      async removeLogo() {
        if (demo) {
          demoSaved("Logo retirado.")
          return true
        }
        try {
          const res = await fetch("/api/empresas/panel/logo", { method: "DELETE" })
          const json = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string }
          if (!res.ok || !json.ok) {
            notify(json.message ?? "No pudimos retirar el logo.", "error")
            return false
          }
          notify(json.message ?? "Logo retirado.", "success")
          await load()
          return true
        } catch {
          notify("Sin conexión al retirar el logo.", "error")
          return false
        }
      },
    }
  }, [demo, can, go, notify, load, patchLocal, data?.activeEmployer?.status, data?.companyName])

  async function logout() {
    if (demo) {
      router.push("/empresas/panel")
      return
    }
    await fetch("/api/empresas/panel/auth", { method: "DELETE" }).catch(() => null)
    setData(null)
    setPhase("login")
    window.history.replaceState(null, "", "/empresas/panel")
  }

  async function switchCompany(employerId: string) {
    if (demo) return
    const res = await postJson("/api/empresas/panel/switch", { employerId })
    if (!res.ok) {
      notify("No pudimos cambiar de empresa.", "error")
      return
    }
    setMenuOpen(false)
    await load()
    go("resumen")
  }

  if (phase === "login" || phase === "validating") {
    return <PanelLogin initialError={loginError} validating={phase === "validating"} />
  }

  if (phase === "unavailable" || phase === "error") {
    return (
      <div data-app-workspace className="grid min-h-dvh place-items-center bg-[var(--app-frame)] p-4">
        <Card className="w-full max-w-lg">
          <EmptyState
            icon={ShieldAlertIcon}
            title={phase === "unavailable" ? "El panel no está disponible en este entorno" : "No pudimos abrir tu panel"}
            body={
              phase === "unavailable"
                ? "Falta conectar la base de datos de empresas. En producción esto no ocurre."
                : errorMsg || "Intenta de nuevo en unos segundos."
            }
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <button type="button" onClick={() => window.location.reload()} className={BTN_SOFT}>
                  Reintentar
                </button>
                {phase === "unavailable" && process.env.NODE_ENV !== "production" && (
                  <Link href="/empresas/panel?demo=1" className={BTN_PRIMARY}>
                    Ver con datos de demostración
                  </Link>
                )}
              </div>
            }
          />
        </Card>
      </div>
    )
  }

  if (!data) return <PanelSkeleton />

  const unseen = data.applications.filter((a) => a.status === "recibida").length
  const employer = data.activeEmployer
  const nav = buildNav(data, can, unseen)
  const allowed = nav.flatMap((g) => g.items.map((i) => i.view))
  const current: PanelView = view === "publicar" ? (can("manage_offers") ? "publicar" : "resumen") : allowed.includes(view) ? view : "resumen"
  const copy = VIEW_COPY[current]
  const title = current === "resumen" ? greeting() : copy.title
  const subtitle = current === "resumen" ? `Esto es lo que pasa hoy en ${data.companyName}.` : copy.subtitle
  const status = employer ? EMPLOYER_STATUS_META[employer.status] : null

  const navList = (onPick?: () => void) => (
    <nav aria-label="Secciones del panel de empresa" className="space-y-5">
      {nav.map((group) => (
        <div key={group.label}>
          <p className="px-3 pb-1.5 text-[11px] font-semibold tracking-[0.08em] text-muted-foreground/80 uppercase">{group.label}</p>
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const active = item.view === current
              return (
                <li key={item.view}>
                  <button
                    type="button"
                    aria-current={active ? "page" : undefined}
                    onClick={() => {
                      go(item.view)
                      onPick?.()
                    }}
                    className={cn(
                      "flex min-h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-sm transition-[background-color,box-shadow,color]",
                      active
                        ? "bg-white font-medium text-foreground shadow-[0_1px_2px_rgb(16_24_40/0.06),0_0_0_1px_rgb(0_0_0/0.03)]"
                        : "text-foreground/75 hover:bg-white/60 hover:text-foreground",
                    )}
                  >
                    <item.icon className={cn("size-[1.05rem] shrink-0", active ? "text-foreground" : "text-muted-foreground")} strokeWidth={active ? 2 : 1.75} aria-hidden="true" />
                    <span className="flex-1 truncate">{item.label}</span>
                    {item.badge ? (
                      <span className="grid min-w-5 place-items-center rounded-full bg-[var(--app-sky)] px-1.5 text-[11px] font-semibold text-white tabular-nums">
                        {item.badge}
                        <span className="sr-only"> nuevas</span>
                      </span>
                    ) : item.count !== undefined ? (
                      <span className="text-xs text-muted-foreground tabular-nums">{item.count}</span>
                    ) : null}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )

  const companyCard = (
    <div className="relative rounded-2xl bg-white p-3 shadow-[0_1px_2px_rgb(16_24_40/0.05)]">
      <div className="flex items-center gap-3">
        <CompanyMark name={data.companyName} logoUrl={employer?.logo_url} logoUrl192={employer?.logo_url_192} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-foreground">{data.companyName}</p>
          <p className="truncate text-xs text-muted-foreground">{status ? status.label : "Acceso por dominio"}</p>
        </div>
        {data.companies.length > 1 && <ChevronsUpDownIcon className="size-4 text-muted-foreground" aria-hidden="true" />}
      </div>
      {data.companies.length > 1 && employer && (
        <select
          aria-label="Cambiar de empresa"
          value={employer.id}
          onChange={(e) => void switchCompany(e.target.value)}
          className="absolute inset-0 cursor-pointer opacity-0"
        >
          {data.companies.map((c) => (
            <option key={c.employer.id} value={c.employer.id}>
              {c.employer.name} ({ROLE_LABEL[c.role]})
            </option>
          ))}
        </select>
      )}
    </div>
  )

  const userRow = (
    <div className="flex items-center gap-2.5 rounded-2xl px-2 py-2">
      <PersonAvatar name={data.email} className="size-8 text-[11px]" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] text-foreground">{data.email}</p>
        <p className="text-[11px] text-muted-foreground">{data.myRole ? ROLE_LABEL[data.myRole] : "Acceso por dominio"}</p>
      </div>
      <button type="button" onClick={() => void logout()} aria-label={demo ? "Salir de la demostración" : "Cerrar sesión"} className={cn(ICON_BTN, "size-9")}>
        <LogOutIcon className="size-4" aria-hidden="true" />
      </button>
    </div>
  )

  return (
    <div data-app-workspace className="min-h-dvh bg-[var(--app-frame)] lg:flex">
      {/* Barra lateral (escritorio) */}
      <aside className="sticky top-0 hidden h-dvh w-[16.5rem] shrink-0 flex-col gap-4 overflow-y-auto px-3 pt-5 pb-3 lg:flex">
        <Link href="/empresas" className="inline-flex min-h-10 items-center gap-2.5 px-3" aria-label="MiApoyo para empresas">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marca/logo-miapoyo.png" alt="" width={640} height={152} className="h-[1.15rem] w-auto select-none" />
          <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-foreground shadow-[inset_0_0_0_1px_rgb(0_0_0/0.06)]">Empresas</span>
        </Link>
        {companyCard}
        {can("manage_offers") && (
          <button type="button" onClick={() => go("publicar")} className={cn(BTN_PRIMARY, "min-h-11 w-full")}>
            <PlusIcon className="size-4" aria-hidden="true" />
            Publicar aviso
          </button>
        )}
        <div className="mt-1 flex-1">{navList()}</div>
        {userRow}
      </aside>

      <div className="min-w-0 flex-1">
        {/* Barra superior (celular) */}
        <div className="sticky top-0 z-20 flex items-center gap-3 bg-[var(--app-frame)]/85 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 backdrop-blur-md lg:hidden">
          <CompanyMark name={data.companyName} logoUrl={employer?.logo_url} logoUrl192={employer?.logo_url_192} className="size-9 text-xs" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-foreground">{data.companyName}</p>
            <p className="truncate text-xs text-muted-foreground">{status ? status.label : "Panel de empresa"}</p>
          </div>
          <button type="button" onClick={() => setMenuOpen(true)} aria-label="Abrir menú del panel" className={cn(ICON_BTN, "bg-white shadow-[0_1px_2px_rgb(16_24_40/0.06)]")}>
            <MenuIcon className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mx-auto w-full max-w-[90rem] px-4 pb-36 sm:px-6 lg:px-10 lg:pb-14">
          {demo && (
            <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl bg-[var(--app-orange-soft)] px-4 py-2.5 text-[13px] text-[#a4560a] lg:mt-6">
              <span className="font-medium">Modo demostración.</span> Datos ficticios para revisar el diseño: nada se guarda.
              <Link href="/empresas/panel" className="ml-auto font-medium underline underline-offset-2">
                Salir
              </Link>
            </p>
          )}
          <header className="flex flex-wrap items-end justify-between gap-4 pt-4 pb-6 lg:pt-8 lg:pb-8">
            <div className="min-w-0">
              <h1 className="text-[1.75rem] leading-tight font-medium tracking-[-0.025em] text-foreground sm:text-[2.1rem]">{title}</h1>
              {subtitle && <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-[15px]">{subtitle}</p>}
            </div>
            <HeaderActions view={current} actions={actions} data={data} />
          </header>

          <ViewSwitch key={`${current}-${navKey}`} view={current} data={data} actions={actions} regions={regions} focus={focus} preloadedAts={preloadedAts} />
        </div>
      </div>

      {/* Navegación inferior (celular): las cuatro secciones de uso diario y publicar al centro */}
      <nav aria-label="Navegación rápida del panel" className="fixed inset-x-0 bottom-0 z-30 flex justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
        <ul className="glass glass-dense flex w-full max-w-md items-center justify-between rounded-full p-1.5 shadow-[inset_0_1px_0_var(--glass-highlight),0_18px_40px_-14px_rgb(0_0_0/0.3)]">
          {(
            [
              { view: "resumen", label: "Resumen", icon: LayoutGridIcon },
              { view: "avisos", label: "Avisos", icon: BriefcaseBusinessIcon },
              { view: "publicar", label: "Publicar", icon: PlusIcon, primary: true },
              { view: "postulantes", label: "Postulantes", icon: UsersRoundIcon, badge: unseen },
              { view: "empresa", label: "Empresa", icon: Building2Icon },
            ] as Array<{ view: PanelView; label: string; icon: typeof PlusIcon; primary?: boolean; badge?: number }>
          )
            .filter((i) => i.view === "resumen" || i.view === "empresa" || allowed.includes(i.view) || (i.view === "publicar" && can("manage_offers")))
            .map((item) => {
              const active = item.view === current
              return (
                <li key={item.view} className="flex flex-1 justify-center">
                  {item.primary ? (
                    <button
                      type="button"
                      onClick={() => go(item.view)}
                      aria-label="Publicar aviso"
                      aria-current={active ? "page" : undefined}
                      className="grid size-12 place-items-center rounded-full bg-[var(--app-ink)] text-white shadow-[0_8px_18px_-8px_rgb(14_29_27/0.8)] active:scale-95"
                    >
                      <PlusIcon className="size-5" aria-hidden="true" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => go(item.view)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "relative flex min-h-12 w-full flex-col items-center justify-center gap-0.5 rounded-full text-[11px] transition-colors",
                        active ? "bg-white/80 font-medium text-foreground" : "text-foreground/65",
                      )}
                    >
                      <item.icon className="size-[1.15rem]" strokeWidth={active ? 2 : 1.75} aria-hidden="true" />
                      {item.label}
                      {item.badge ? (
                        <span className="absolute top-1.5 right-[calc(50%-1.3rem)] size-2 rounded-full bg-[var(--app-sky)] ring-2 ring-white">
                          <span className="sr-only">{item.badge} nuevas</span>
                        </span>
                      ) : null}
                    </button>
                  )}
                </li>
              )
            })}
        </ul>
      </nav>

      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title="Panel de empresa">
        <div className="space-y-5">
          {companyCard}
          {navList(() => setMenuOpen(false))}
          <div className="border-t border-black/[0.06] pt-3">{userRow}</div>
        </div>
      </Sheet>

      <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 lg:bottom-8">
        {toast && (
          <p
            key={toast.id}
            className={cn(
              "toast-in pointer-events-auto flex max-w-md items-center gap-2.5 rounded-full px-4 py-2.5 text-sm shadow-[0_16px_40px_-12px_rgb(0_0_0/0.4)]",
              toast.tone === "error" ? "bg-[#b4233a] text-white" : "bg-[var(--app-ink)] text-white",
            )}
          >
            {toast.tone === "error" ? (
              <ShieldAlertIcon className="size-4 shrink-0" aria-hidden="true" />
            ) : (
              <CircleCheckIcon className="size-4 shrink-0 text-[#5eead4]" aria-hidden="true" />
            )}
            {toast.message}
          </p>
        )}
      </div>
    </div>
  )
}

interface NavItem {
  view: PanelView
  label: string
  icon: typeof PlusIcon
  count?: number
  badge?: number
}

function buildNav(data: PanelData, can: (p: EmployerPermission) => boolean, unseen: number): Array<{ label: string; items: NavItem[] }> {
  const employer = data.activeEmployer
  const groups: Array<{ label: string; items: Array<NavItem | false> }> = [
    {
      label: "Contratar",
      items: [
        { view: "resumen", label: "Resumen", icon: LayoutGridIcon },
        can("view_stats") && { view: "avisos", label: "Avisos", icon: BriefcaseBusinessIcon, count: data.offers.length },
        can("view_applications") && { view: "postulantes", label: "Postulantes", icon: UsersRoundIcon, badge: unseen },
        Boolean(employer) && can("search_talent") && { view: "talento", label: "Buscar talento", icon: TelescopeIcon },
      ],
    },
    {
      label: "Herramientas",
      items: [
        Boolean(employer) && can("bulk_import") && { view: "carga", label: "Carga masiva", icon: FileSpreadsheetIcon },
        ((Boolean(employer) && can("manage_feeds_ats")) || data.atsConnections.length > 0) && {
          view: "integraciones",
          label: "Integraciones",
          icon: PlugIcon,
        },
      ],
    },
    {
      label: "Empresa",
      items: [
        { view: "empresa", label: "Tu empresa", icon: Building2Icon },
        Boolean(employer) && { view: "equipo", label: "Equipo", icon: UserPlusIcon },
        can("view_stats") && { view: "actividad", label: "Estadísticas", icon: ActivityIcon },
      ],
    },
  ]
  return groups
    .map((g) => ({ label: g.label, items: g.items.filter(Boolean) as NavItem[] }))
    .filter((g) => g.items.length > 0)
}

function HeaderActions({ view, actions, data }: { view: PanelView; actions: PanelActions; data: PanelData }) {
  if (view === "avisos" && actions.can("manage_offers")) {
    return (
      <button type="button" onClick={() => actions.go("publicar")} className={cn(BTN_PRIMARY, "hidden lg:inline-flex")}>
        <PlusIcon className="size-4" aria-hidden="true" />
        Publicar aviso
      </button>
    )
  }
  if (view === "empresa" && data.companySlug) {
    return null
  }
  return null
}

function ViewSwitch({
  view,
  data,
  actions,
  regions,
  focus,
  preloadedAts,
}: {
  view: PanelView
  data: PanelData
  actions: PanelActions
  regions: RegionOption[]
  focus: GoOptions
  preloadedAts?: { provider: string; slug: string }
}) {
  switch (view) {
    case "avisos":
      return <OffersView data={data} actions={actions} regions={regions} focusOfferId={focus.offerId} openEdit={focus.edit} />
    case "postulantes":
      return (
        <ApplicantsView
          data={data}
          actions={actions}
          initialOfferId={focus.offerId}
          initialStatus={focus.status}
          initialApplicationId={focus.applicationId}
        />
      )
    case "publicar":
      return <ComposerView data={data} actions={actions} regions={regions} />
    case "empresa":
      return <CompanyView data={data} actions={actions} />
    case "equipo":
      return <TeamView data={data} actions={actions} />
    case "talento":
      return <TalentView data={data} />
    case "carga":
      return (
        <Legacy intro="Descarga la plantilla, complétala y súbela. Revisamos cada fila antes de publicar y puedes deshacer el lote durante 24 horas.">
          <BulkUploadTab batches={data.batches} onReload={() => void actions.reload()} />
        </Legacy>
      )
    case "integraciones":
      return <IntegrationsView data={data} actions={actions} preloadedAts={preloadedAts} />
    case "actividad":
      return (
        <Legacy>
          <StatsAuditTab offers={data.offers} auditLogs={data.auditLogs} isOwner={data.myRole === "propietario"} />
        </Legacy>
      )
    default:
      return <OverviewView data={data} actions={actions} />
  }
}

/** Contenedor para las herramientas existentes (carga masiva, feeds, talento): las lleva al estilo del panel. */
function Legacy({ intro, children }: { intro?: string; children: ReactNode }) {
  return (
    <div data-employer-legacy className="space-y-5">
      {intro && <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">{intro}</p>}
      {children}
    </div>
  )
}

function TalentView({ data }: { data: PanelData }) {
  const employer = data.activeEmployer
  const verified = employer?.status === "verified" || employer?.status === "trusted"
  if (!verified) {
    return (
      <Card className="mx-auto max-w-2xl">
        <EmptyState
          icon={TelescopeIcon}
          title="Disponible cuando tu empresa esté verificada"
          body="Para cuidar a las personas, solo empresas verificadas pueden ver perfiles anónimos y pedir contacto. Te avisaremos por correo cuando esté lista."
        />
      </Card>
    )
  }
  const managed = data.offers.filter(isManagedOffer)
  if (managed.length === 0) {
    return (
      <Card className="mx-auto max-w-2xl">
        <EmptyState
          icon={TelescopeIcon}
          title="Primero publica un aviso"
          body="Buscamos personas que calcen con un aviso tuyo: publica uno desde el panel para empezar."
        />
      </Card>
    )
  }
  return (
    <Legacy>
      <TalentSearchTab offers={managed} />
    </Legacy>
  )
}

const ATS_STATUS: Record<string, { label: string; tone: "live" | "wait" | "muted" | "alert" }> = {
  active: { label: "Conectado", tone: "live" },
  pending_verification: { label: "Por confirmar", tone: "wait" },
  revoked: { label: "Desconectado", tone: "muted" },
  error: { label: "Con error", tone: "alert" },
}

function IntegrationsView({
  data,
  actions,
  preloadedAts,
}: {
  data: PanelData
  actions: PanelActions
  preloadedAts?: { provider: string; slug: string }
}) {
  return (
    <div className="space-y-5">
      {preloadedAts && (
        <Card className="border border-emerald-500/30 bg-[var(--app-mint-soft)] p-6 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[#0b7a57]">
                Detectamos tu ATS ({preloadedAts.provider}) listo para conectar
              </p>
              <p className="text-xs text-[#0b7a57]/85">
                Conecta tu tablero <span className="font-medium">{preloadedAts.slug}</span> en 1 clic para sincronizar tus vacantes automáticamente.
              </p>
            </div>
            <Link
              href={`/empresas/conectar?provider=${encodeURIComponent(preloadedAts.provider)}&slug=${encodeURIComponent(preloadedAts.slug)}`}
              className={cn(BTN_PRIMARY, "min-h-10 shrink-0 text-xs")}
            >
              Conectar {preloadedAts.provider} en 1 clic
              <ArrowRightIcon className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </Card>
      )}
      <Card className="p-6 sm:p-7">
        <CardTitle
          title="Sistemas de reclutamiento (ATS)"
          hint="Si ya publicas en Buk, Greenhouse, Lever u otro ATS, conéctalo y tus avisos aparecen aquí solos."
          action={
            <Link href="/empresas/conectar" className={cn(BTN_SOFT, "min-h-9 shrink-0 text-[13px]")}>
              Conectar ATS
              <ArrowRightIcon className="size-3.5" aria-hidden="true" />
            </Link>
          }
        />
        {data.atsConnections.length === 0 ? (
          <p className="mt-5 rounded-2xl bg-[#f4f5f7] p-5 text-sm text-muted-foreground">Aún no conectas ningún ATS.</p>
        ) : (
          <ul className="mt-4 divide-y divide-black/[0.06]">
            {data.atsConnections.map((c) => {
              const meta = ATS_STATUS[c.status] ?? { label: c.status, tone: "muted" as const }
              return (
                <li key={c.id} className="flex flex-wrap items-center gap-3 py-3.5">
                  <span className="grid size-10 place-items-center rounded-2xl bg-[#f4f5f7] text-foreground">
                    <PlugIcon className="size-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-foreground capitalize">{c.provider}</span>
                    <span className="block truncate text-xs text-muted-foreground">{c.portal_slug_or_token}</span>
                  </span>
                  <TonePill tone={meta.tone}>{meta.label}</TonePill>
                  {c.status !== "revoked" && (
                    <button type="button" onClick={() => void actions.revokeAts(c.id)} className={cn(BTN_SOFT, "min-h-9 text-[13px]")}>
                      Desconectar
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </Card>
      {data.activeEmployer && actions.can("manage_feeds_ats") && (
        <Legacy>
          <FeedsAtsTab feeds={data.feeds} onReload={() => void actions.reload()} />
        </Legacy>
      )}
    </div>
  )
}

function PanelSkeleton() {
  return (
    <div data-app-workspace className="min-h-dvh bg-[var(--app-frame)] lg:flex" aria-busy="true" aria-label="Cargando tu panel">
      <div className="hidden w-[16.5rem] shrink-0 space-y-4 px-3 pt-5 lg:block">
        <div className="h-8 w-32 rounded-full bg-black/[0.05]" />
        <div className="h-16 rounded-2xl bg-white" />
        <div className="h-11 rounded-full bg-black/[0.07]" />
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="h-9 rounded-xl bg-black/[0.04]" />
        ))}
      </div>
      <div className="flex-1 space-y-5 px-4 pt-8 sm:px-6 lg:px-10">
        <div className="h-10 w-64 animate-pulse rounded-xl bg-black/[0.06]" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-[1.75rem] bg-white" />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-[1.75rem] bg-white" />
      </div>
    </div>
  )
}
