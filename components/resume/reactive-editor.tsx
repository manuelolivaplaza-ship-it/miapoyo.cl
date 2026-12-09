"use client"

// Editor de CV de MiApoyo: la interfaz completa de Reactive Resume (vendor/reactive-resume) con las
// herramientas de MiApoyo: el chat del asistente en la barra derecha (alterna con las secciones de
// diseño), la revisión y, en el encabezado, Mis datos y usar el CV en Empleos. El borrador se guarda
// en esta pestaña.
import { ListChecksIcon, LockKeyIcon } from "@phosphor-icons/react"
import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import type { Template } from "@reactive-resume/schema/templates"
import { resumeDataSchema } from "@reactive-resume/schema/resume/data"
import { Button } from "@reactive-resume/ui/components/button"
import { setResumeSyncHandler } from "@rr-web/components/resume/use-resume"
import { ReactiveResumeBuilder } from "@rr-web/builder/builder"
import { useRightModeStore } from "@rr-web/builder/-store/right-mode"
import type { BuilderHost } from "@rr-web/host"
import { useProfile } from "@/lib/alerts/use-local"
import { offerIdPattern, type CatalogOffer } from "@/lib/jobs/catalog-model"
import { forgetOpenResume, formatOfferForResume, shareOpenResume } from "@/lib/jobs/cv-bridge"
import { jobSearchReturnHref } from "@/lib/jobs/search-return"
import { hasContent, type Resume } from "@/lib/resume/model"
import { fromReactiveResume, miapoyoDefaults, toReactiveResume, wrapReactiveResume, type ReactiveResume } from "@/lib/resume/rr-bridge"
import { clearGuestCv, saveGuestCv, type StoredCv } from "@/lib/resume/storage"
import { AssistantChat, AssistantFab, AssistantToggle } from "./assistant-chat"
import { MobileEditorActions } from "./mobile-editor-actions"
import { MobileViewBar } from "./mobile-view-bar"
import { ResumePrivacy } from "./resume-privacy"
import { ResumeReview } from "./resume-review"

const DRAFT_KEY = "miapoyo:cv-borrador"

function readDraft(): ReactiveResume | null {
  try {
    const raw = window.sessionStorage.getItem(DRAFT_KEY)
    if (!raw) return null
    const { name, data } = JSON.parse(raw) as { name?: string; data?: unknown }
    const parsed = resumeDataSchema.safeParse(data)
    return parsed.success ? wrapReactiveResume(parsed.data, name) : null
  } catch {
    return null
  }
}

function writeDraft(resume: ReactiveResume) {
  try {
    window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ name: resume.name, data: resume.data }))
  } catch {
    // Sin almacenamiento de sesión el borrador sigue en memoria mientras la página esté abierta.
  }
}

function clearDraft() {
  try {
    window.sessionStorage.removeItem(DRAFT_KEY)
  } catch { /* Nada que borrar. */ }
}

function blankReactiveResume(template?: Template) {
  const data = miapoyoDefaults()
  if (template) data.metadata.template = template
  return wrapReactiveResume(data)
}

export function ReactiveEditor({ seed, seedNotice, template, jobId, noticeId }: {
  seed: Resume | null
  seedNotice?: string
  template?: Template
  jobId: string
  noticeId?: string
}) {
  const { ready: profileReady, profile } = useProfile()
  const [initial, setInitial] = useState<ReactiveResume>(() => {
    if (seed && hasContent(seed)) return wrapReactiveResume(toReactiveResume(seed, template))
    const draft = jobId ? null : readDraft()
    if (draft) {
      if (template) draft.data.metadata.template = template
      return draft
    }
    return blankReactiveResume(template)
  })
  const [generation, setGeneration] = useState(0)
  const [current, setCurrent] = useState<ReactiveResume>(initial)
  const projection = useMemo(() => fromReactiveResume(current.data), [current.data])
  const documentReady = Boolean(hasContent(projection.resume))
  const returnHref = jobId ? jobSearchReturnHref(jobId, noticeId) : ""
  const [offer, setOffer] = useState("")

  useEffect(() => {
    setResumeSyncHandler((resume) => {
      setCurrent(resume as ReactiveResume)
      writeDraft(resume as ReactiveResume)
    })
    return () => setResumeSyncHandler(null)
  }, [])

  useEffect(() => {
    writeDraft(initial)
  }, [initial])

  useEffect(() => {
    if (!profileReady || profile || !documentReady) return
    const payload: StoredCv = {
      format: "reactive-resume",
      name: current.name.slice(0, 64),
      data: current.data,
    }
    const timer = window.setTimeout(() => {
      void saveGuestCv(payload)
    }, 650)
    return () => window.clearTimeout(timer)
  }, [profileReady, profile, documentReady, current])

  useEffect(() => {
    if (seedNotice) toast.info(seedNotice)
  }, [seedNotice])

  useEffect(() => {
    if (!offerIdPattern.test(jobId)) return
    const controller = new AbortController()
    fetch("/api/empleos/catalogo?oferta=" + encodeURIComponent(jobId), { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("offer-unavailable")
        const { offer: job } = (await response.json()) as { offer: CatalogOffer }
        if (controller.signal.aborted) return
        setOffer(formatOfferForResume(job))
        useRightModeStore.getState().setMode("chat")
        toast.info("Cargamos la oferta «" + job.title + "». Pide al asistente «Adáptalo a la oferta».")
      })
      .catch(() => {
        if (!controller.signal.aborted) toast.warning("Esta oferta ya no está en el catálogo. Puedes pegar su texto en el asistente.")
      })
    return () => controller.abort()
  }, [jobId])

  function replace(next: ReactiveResume) {
    setInitial(next)
    setCurrent(next)
    setGeneration((value) => value + 1)
  }

  function clearAll() {
    clearDraft()
    if (!profile) clearGuestCv()
    forgetOpenResume()
    setOffer("")
    replace(blankReactiveResume())
  }

  const stored: StoredCv = { format: "reactive-resume", name: current.name.slice(0, 64), data: current.data }

  const host: BuilderHost = {
    homeHref: returnHref || "/app/cv",
    homeLabel: returnHref ? "Volver a la oferta" : "Volver a Mi currículum",
    onDelete: clearAll,
    headerActions: (
      <>
        <AssistantToggle />
        {documentReady && (
          <Button
            size="sm"
            variant="ghost"
            className="hidden xl:inline-flex"
            nativeButton={false}
            render={
              <Link href="/app/empleos?desde=cv" prefetch={false} onNavigate={() => shareOpenResume(projection.resume)}>
                Usar CV en mi radar
              </Link>
            }
          />
        )}
        <MobileEditorActions />
        <ResumePrivacy
          resume={projection.resume}
          stored={stored}
          onClear={clearAll}
          onLoad={(cv) => replace("format" in cv ? wrapReactiveResume(cv.data, cv.name) : wrapReactiveResume(toReactiveResume(cv)))}
          trigger={
            <Button size="icon" variant="ghost" title="Mis datos y guardado" aria-label="Mis datos y guardado">
              <LockKeyIcon />
            </Button>
          }
        />
      </>
    ),
    rightSections: [
      {
        id: "revision",
        title: "Revisión MiApoyo",
        icon: <ListChecksIcon className="shrink-0" />,
        content: (
          <div className="-mx-4">
            <ResumeReview resume={projection.resume} offer={offer} onOffer={setOffer} />
          </div>
        ),
      },
    ],
    chat: <AssistantChat offer={offer} onOffer={setOffer} />,
    artboardOverlay: <AssistantFab />,
  }

  return (
    <>
      <ReactiveResumeBuilder key={generation} initialResume={initial} host={host} />
      <MobileViewBar />
    </>
  )
}
