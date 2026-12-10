"use client"

// Ruta /cv/crear/editor y /app/cv/editor. Primero el paso de MiApoyo para partir (preguntas
// guiadas o importar un PDF o Word); luego el editor de Reactive Resume (components/resume/reactive-editor.tsx).
import { resumeDataSchema } from "@reactive-resume/schema/resume/data"
import type { Template } from "@reactive-resume/schema/templates"
import { useResumeStore } from "@rr-web/components/resume/use-resume"
import { ArrowLeftIcon, BriefcaseIcon, CheckIcon, CloudUploadIcon } from "lucide-react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { accountRequest, updateAccountProfile } from "@/lib/account/session"
import { useProfile } from "@/lib/alerts/use-local"
import { track } from "@/lib/analytics"
import { offerIdPattern } from "@/lib/jobs/catalog-model"
import { peekOpenResume, shareOpenResume } from "@/lib/jobs/cv-bridge"
import { jobSearchReturnHref } from "@/lib/jobs/search-return"
import { hydratePlatformForUser, updateResumeSummaryInStore, usePlatformStore } from "@/lib/platform/client-store"
import { hasContent, methods, type Method, type Resume } from "@/lib/resume/model"
import { hasProfileCvContent, profileToResume, resumeToProfilePatch } from "@/lib/resume/profile-bridge"
import { fromReactiveResume, reactiveTemplate, toReactiveResume } from "@/lib/resume/rr-bridge"
import { clearGuestCv, hasGuestCv, loadGuestCv, type StoredCv } from "@/lib/resume/storage"
import { mobileEditorFrame, mobilePlatformFrame } from "./mobile-frame"
import { EditorLoading } from "./editor-loading"
import { ResumeStart } from "./resume-start"

const DRAFT_KEY = "miapoyo:cv-borrador"

// El editor carga React PDF y pdf.js: solo en el navegador y cuando hace falta.
const ReactiveEditor = dynamic(() => import("./reactive-editor").then((module) => module.ReactiveEditor), {
  ssr: false,
  loading: () => <EditorLoading />,
})

function readMethod(value: string | null): Method {
  return methods.find((method) => method === value) ?? "manual"
}

function hasPopulatedLocalDraft(): boolean {
  if (typeof window === "undefined") return false
  try {
    const raw = window.sessionStorage.getItem(DRAFT_KEY)
    if (!raw) return false
    const { data } = JSON.parse(raw) as { data?: unknown }
    const parsed = resumeDataSchema.safeParse(data)
    if (!parsed.success) return false
    return Boolean(hasContent(fromReactiveResume(parsed.data).resume))
  } catch {
    return false
  }
}

function writeReactiveDraft(name: string | undefined, data: unknown) {
  try {
    window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ name: name ?? "Mi currículum", data }))
  } catch {
    // Almacenamiento de sesión opcional.
  }
}

function platformJobReturnHref(jobId: string, noticeId?: string) {
  const query = new URLSearchParams({ volver: jobId })
  if (noticeId) query.set("aviso", noticeId)
  return `/app/empleos?${query.toString()}`
}

export function ResumeBuilder({ platformMode = false }: { platformMode?: boolean }) {
  const params = useSearchParams()
  const pathname = usePathname()
  const inPlatform = platformMode || pathname.startsWith("/app")
  const candidate = params.get("oferta") ?? ""
  const jobId = offerIdPattern.test(candidate) ? candidate : ""
  const notice = params.get("aviso") ?? ""
  const method = readMethod(params.get("metodo") ?? params.get("modo"))
  const template = reactiveTemplate(params.get("plantilla"))
  return (
    <BuilderWorkspace
      key={method + ":" + jobId + ":" + (template ?? "") + ":" + (inPlatform ? "app" : "pub")}
      method={method}
      jobId={jobId}
      template={template}
      noticeId={offerIdPattern.test(notice) ? notice : undefined}
      inPlatform={inPlatform}
    />
  )
}

const noopSubscribe = () => () => {}

function BuilderWorkspace({
  method,
  jobId,
  noticeId,
  template,
  inPlatform,
}: {
  method: Method
  jobId: string
  noticeId?: string
  template?: Template
  inPlatform: boolean
}) {
  const { ready: profileReady, profile } = useProfile()
  const [started, setStarted] = useState(method === "manual")
  const [seed, setSeed] = useState<{ resume: Resume | null; notice?: string }>(() => ({ resume: jobId ? peekOpenResume() : null }))
  const [cloudFetched, setCloudFetched] = useState(false)
  const [guestFetched, setGuestFetched] = useState(false)
  const [guestPromptOpen, setGuestPromptOpen] = useState(false)
  const [importingGuest, setImportingGuest] = useState(false)
  const [editorKey, setEditorKey] = useState(0)
  const startedEvent = useRef(false)
  const cloudFetchStarted = useRef(false)
  const guestFetchStarted = useRef(false)

  const hasDraftOnClient = useSyncExternalStore(
    noopSubscribe,
    hasPopulatedLocalDraft,
    () => false,
  )

  const shouldFetchCloud = inPlatform && method === "manual" && !jobId && !seed.resume && !hasDraftOnClient
  const shouldLoadGuest = method === "manual" && !jobId && !seed.resume && !hasDraftOnClient
  const readyToRenderEditor =
    (!shouldFetchCloud || (profileReady && (!profile || cloudFetched))) &&
    (!shouldLoadGuest || (profileReady && (Boolean(profile) || guestFetched)))

  useEffect(() => {
    if (inPlatform) hydratePlatformForUser(profile?.id, profile?.email)
  }, [inPlatform, profile?.id, profile?.email])

  useEffect(() => {
    if (startedEvent.current) return
    startedEvent.current = true
    track("cv_start", { method })
  }, [method])

  useEffect(() => {
    if (!shouldFetchCloud || !profileReady || !profile || cloudFetched || cloudFetchStarted.current) return
    cloudFetchStarted.current = true

    let active = true
    void accountRequest<{
      resume: StoredCv | null
      extractedSkills?: string[]
      extractedYears?: number | null
      updatedAt?: string | null
    }>("/api/app/cv")
      .then((res) => {
        if (!active) return
        if (!res.resume) {
          // Si aún no tiene CV guardado pero ya completó datos de su perfil progresivo, pre-rellena el borrador.
          if (hasProfileCvContent(profile)) {
            const seeded = profileToResume(profile)
            writeReactiveDraft(profile.name ?? "Mi currículum", toReactiveResume(seeded, template))
          }
          return
        }
        if ("format" in res.resume) {
          writeReactiveDraft(res.resume.name ?? res.resume.data.basics.name, res.resume.data)
        } else {
          setSeed({ resume: res.resume, notice: "Cargamos tu currículum guardado en la cuenta." })
        }
        updateResumeSummaryInStore({
          hasResume: true,
          extractedSkills: res.extractedSkills ?? [],
          extractedYears: res.extractedYears ?? null,
          updatedAt: res.updatedAt ?? null,
        })
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setCloudFetched(true)
      })

    return () => {
      // Si el efecto se desmonta con la petición en curso (doble montaje de StrictMode o un perfil nuevo),
      // la siguiente ejecución vuelve a pedir el CV: si no, el editor quedaba esperando para siempre.
      active = false
      cloudFetchStarted.current = false
    }
  }, [cloudFetched, profile, profileReady, shouldFetchCloud, template])

  useEffect(() => {
    if (!shouldLoadGuest || !profileReady || profile || guestFetched || guestFetchStarted.current) return
    guestFetchStarted.current = true
    if (!hasGuestCv()) {
      Promise.resolve().then(() => setGuestFetched(true))
      return
    }
    let active = true
    void loadGuestCv()
      .then((cv) => {
        if (!active || !cv) return
        if ("format" in cv) {
          writeReactiveDraft(cv.name ?? cv.data.basics.name, cv.data)
        } else {
          setSeed({ resume: cv, notice: "Cargamos tu borrador guardado en este navegador." })
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setGuestFetched(true)
      })
    return () => {
      active = false
      guestFetchStarted.current = false
    }
  }, [guestFetched, profile, profileReady, shouldLoadGuest])

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setGuestPromptOpen(Boolean(profileReady && profile && hasGuestCv()))
    })
    return () => cancelAnimationFrame(frame)
  }, [profileReady, profile])

  async function handleImportGuestCv() {
    if (!profile || importingGuest) return
    setImportingGuest(true)
    try {
      const guestCv = await loadGuestCv()
      if (!guestCv) {
        clearGuestCv()
        setGuestPromptOpen(false)
        return
      }
      const res = await accountRequest<{
        savedInCloud: boolean
        updatedAt?: string
        extractedSkills: string[]
        extractedYears: number | null
      }>("/api/app/cv", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resume: guestCv }),
      })
      if ("format" in guestCv) {
        writeReactiveDraft(guestCv.name ?? guestCv.data.basics.name, guestCv.data)
        setSeed({ resume: null, notice: "Importamos tu currículum de invitado a tu cuenta." })
      } else {
        setSeed({ resume: guestCv, notice: "Importamos tu currículum de invitado a tu cuenta." })
      }
      updateResumeSummaryInStore({
        hasResume: true,
        updatedAt: res.updatedAt ?? new Date().toISOString(),
        extractedSkills: res.extractedSkills,
        extractedYears: res.extractedYears,
      })
      clearGuestCv()
      setGuestPromptOpen(false)
      setEditorKey((k) => k + 1)
      toast.success("Importamos tu currículum a tu cuenta.")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No pudimos importar tu currículum.")
    } finally {
      setImportingGuest(false)
    }
  }

  function handleDiscardGuestCv() {
    clearGuestCv()
    setGuestPromptOpen(false)
  }

  const backHref = inPlatform
    ? jobId
      ? platformJobReturnHref(jobId, noticeId)
      : "/app/cv"
    : jobId
      ? jobSearchReturnHref(jobId, noticeId)
      : undefined

  if (!started && method !== "manual") {
    return (
      <ResumeStart
        method={method}
        backHref={backHref}
        onReady={(resume, notice) => {
          setSeed({ resume, notice })
          setStarted(true)
        }}
      />
    )
  }

  if (!readyToRenderEditor) {
    // En la plataforma se reserva la barra superior para que la espera se vea igual de principio a fin.
    return inPlatform ? (
      <div className="flex h-svh flex-col overflow-hidden">
        <EditorLoading withBar />
      </div>
    ) : (
      <EditorLoading />
    )
  }

  const editor = (
    <ReactiveEditor
      key={editorKey}
      seed={seed.resume}
      seedNotice={seed.notice}
      template={template}
      jobId={jobId}
      noticeId={noticeId}
    />
  )

  const guestImportBanner = guestPromptOpen ? (
    <div
      role="region"
      aria-label="Importar currículum de invitado"
      className="flex flex-wrap items-center justify-between gap-2 border-b bg-[#FAFAFA] px-3 py-2 text-xs sm:px-4"
    >
      <p className="text-foreground">
        Tienes un currículum guardado como invitado en este navegador. ¿Quieres importarlo a tu cuenta?
      </p>
      <div className="flex shrink-0 items-center gap-2">
        <Button
          type="button"
          size="sm"
          disabled={importingGuest}
          onClick={() => void handleImportGuestCv()}
          className="h-8 rounded-md px-3 text-xs"
        >
          {importingGuest ? "Importando…" : "Importar a mi cuenta"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={importingGuest}
          onClick={handleDiscardGuestCv}
          className="h-8 rounded-md px-2.5 text-xs text-muted-foreground"
        >
          Descartar
        </Button>
      </div>
    </div>
  ) : null

  if (!inPlatform) {
    return (
      <>
        {guestImportBanner}
        <div className={"max-md:h-svh " + mobileEditorFrame}>{editor}</div>
      </>
    )
  }

  return (
    <div className="flex h-svh flex-col overflow-hidden">
      <PlatformEditorBar backHref={backHref ?? "/app/cv"} jobId={jobId} method={method} />
      {guestImportBanner}
      <div className={"min-h-0 flex-1 " + mobileEditorFrame + " " + mobilePlatformFrame + " [&_[data-app-workspace]]:!h-full [&_[data-app-workspace]_[id=artboard]]:!h-[calc(100%-3.5rem)] [&_[data-app-workspace]_[id=left]]:!h-[calc(100%-3.5rem)] [&_[data-app-workspace]_[id=right]]:!h-[calc(100%-3.5rem)]"}>
        {editor}
      </div>
    </div>
  )
}

function PlatformEditorBar({ backHref, jobId, method }: { backHref: string; jobId: string; method: Method }) {
  const { profile } = useProfile()
  const store = usePlatformStore()
  const liveResume = useResumeStore((state) => state.resume)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const projected = useMemo(() => (liveResume ? fromReactiveResume(liveResume.data).resume : null), [liveResume])
  const canShare = Boolean(projected && hasContent(projected))

  const syncedTimeLabel = useMemo(() => {
    const iso = store.resumeSummary.updatedAt
    if (!iso) return null
    const date = new Date(iso)
    if (Number.isNaN(date.getTime())) return null
    return new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(date)
  }, [store.resumeSummary.updatedAt])

  async function handleSaveToAccount() {
    if (!liveResume || !profile || saving) return
    setSaving(true)
    setError(null)
    try {
      const payload = {
        resume: {
          format: "reactive-resume" as const,
          name: (liveResume.name || liveResume.data.basics.name || "Mi currículum").slice(0, 64),
          data: liveResume.data,
        },
      }
      const res = await accountRequest<{
        savedInCloud: boolean
        updatedAt?: string
        extractedSkills: string[]
        extractedYears: number | null
      }>("/api/app/cv", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      updateResumeSummaryInStore({
        hasResume: true,
        updatedAt: res.updatedAt ?? new Date().toISOString(),
        extractedSkills: res.extractedSkills,
        extractedYears: res.extractedYears,
      })
      // Completa de vuelta los niveles vacíos del perfil (teléfono, resumen, historial laboral, estudios y skills).
      if (projected) {
        const profilePatch = resumeToProfilePatch(projected, profile, false)
        if (Object.keys(profilePatch).length > 0) {
          await updateAccountProfile(profilePatch).catch(() => undefined)
        }
      }
      track("cv_save", { method })
      if (res.savedInCloud) {
        toast.success("Guardamos tu currículum en tu cuenta.")
      } else {
        toast.warning("No pudimos confirmar el guardado en la nube. Intenta de nuevo en un momento.")
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "No pudimos guardar tu currículum en tu cuenta."
      setError(msg)
      toast.error(msg)
    } finally {
      setSaving(false)
    }
  }

  return (
    <header className="flex min-h-12 shrink-0 flex-wrap items-center max-md:flex-nowrap justify-between gap-2 border-b bg-background px-3 py-1.5 sm:px-4">
      <div className="flex flex-wrap items-center gap-2 max-md:flex-nowrap">
        <Link
          href={backHref}
          prefetch={false}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <ArrowLeftIcon className="size-4" aria-hidden="true" />
          <span>{jobId ? "Volver a la oferta" : "Mi currículum"}</span>
        </Link>

        {canShare && projected && (
          <Link
            href="/app/empleos?desde=cv"
            prefetch={false}
            onClick={() => shareOpenResume(projected)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-foreground hover:bg-muted max-sm:min-w-11 max-sm:justify-center max-sm:px-0"
          >
            <BriefcaseIcon className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">Usar en Empleos</span>
            <span className="sr-only sm:hidden">Empleos</span>
          </Link>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {error ? (
          <span role="alert" className="text-xs text-destructive">
            {error}
          </span>
        ) : syncedTimeLabel ? (
          <span className="hidden items-center gap-1 text-xs text-muted-foreground md:inline-flex">
            <CheckIcon className="size-3.5" aria-hidden="true" />
            En tu cuenta ({syncedTimeLabel})
          </span>
        ) : null}

        {profile ? (
          <Button
            type="button"
            size="sm"
            className="h-11 rounded-full px-4"
            disabled={saving || !liveResume}
            onClick={() => void handleSaveToAccount()}
          >
            <CloudUploadIcon className="size-4" aria-hidden="true" />
            <span className="max-md:hidden">{saving ? "Guardando…" : "Guardar en mi cuenta"}</span>
            <span className="md:hidden">{saving ? "Guardando…" : "Guardar"}</span>
          </Button>
        ) : (
          <Button asChild size="sm" variant="outline" className="h-11 rounded-full px-4">
            <Link href="/ingresar?seguir=/app/cv/editor" aria-label="Ingresar para guardar">
              <span className="max-md:hidden">Ingresar para guardar</span>
              <span className="md:hidden">Ingresar</span>
            </Link>
          </Button>
        )}
      </div>
    </header>
  )
}
