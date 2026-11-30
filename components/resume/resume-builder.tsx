"use client"

import {
  ArrowLeftIcon, DownloadIcon, EyeIcon, FileTextIcon, ListChecksIcon, MessageSquareTextIcon, Undo2Icon,
} from "lucide-react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { track } from "@/lib/analytics"
import { offerIdPattern, type CatalogOffer } from "@/lib/jobs/catalog-model"
import { forgetOpenResume, formatOfferForResume, peekOpenResume, shareOpenResume } from "@/lib/jobs/cv-bridge"
import { jobSearchReturnHref } from "@/lib/jobs/search-return"
import { saveDownload } from "@/lib/resume/download"
import { blankResume, fileBase, hasContent, methods, resumeSchema, templates, type Method, type Resume } from "@/lib/resume/model"
import { applyEdit, editableProse, inferEdit, type Proposal } from "@/lib/resume/suggestions"
import { cn } from "@/lib/utils"
import { ResumeAssistant, type ChatLine } from "./resume-assistant"
import { ResumeFields } from "./resume-fields"
import { ResumePreview } from "./resume-preview"
import { ResumePrivacy } from "./resume-privacy"
import { ResumeReview } from "./resume-review"
import { ResumeStart } from "./resume-start"

function readMethod(value: string | null): Method {
  return methods.find((method) => method === value) ?? "manual"
}

export function ResumeBuilder() {
  const params = useSearchParams()
  const candidate = params.get("oferta") ?? ""
  const jobId = offerIdPattern.test(candidate) ? candidate : ""
  const notice = params.get("aviso") ?? ""
  const method = readMethod(params.get("modo"))
  const selected = params.get("plantilla")
  const template = method === "manual" ? (Object.keys(templates) as Resume["template"][]).find((value) => value === selected) : undefined
  return <BuilderWorkspace key={method + ":" + jobId + ":" + (template ?? "")} method={method} jobId={jobId} template={template} noticeId={offerIdPattern.test(notice) ? notice : undefined} />
}

type Panel = "assistant" | "score"
type PendingProposal = { base: Resume; result: Proposal; ai: boolean }
type History = { current: Resume; previous: Resume[] }

function BuilderWorkspace({ method, jobId, noticeId, template }: { method: Method; jobId: string; noticeId?: string; template?: Resume["template"] }) {
  const [started, setStarted] = useState(method === "manual")
  const [history, setHistory] = useState<History>(() => {
    const resume = (jobId ? peekOpenResume() : null) ?? blankResume()
    return { current: template && !jobId ? { ...resume, template } : resume, previous: [] }
  })
  const resume = history.current
  const [mobileView, setMobileView] = useState<"edit" | "preview">("edit")
  const [panel, setPanel] = useState<Panel>("assistant")
  const [mobilePanel, setMobilePanel] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [notice, setNotice] = useState<string>()
  const [offer, setOffer] = useState("")
  const [jobTitle, setJobTitle] = useState("")
  const [instruction, setInstruction] = useState("")
  const [consent, setConsent] = useState(false)
  const [focus, setFocus] = useState("")
  const [messages, setMessages] = useState<ChatLine[]>([])
  const [proposal, setProposal] = useState<PendingProposal | null>(null)
  const [busy, setBusy] = useState(false)
  const startedEvent = useRef(false)
  const request = useRef<AbortController | null>(null)
  const workspace = useRef<HTMLDivElement>(null)
  const assistantTrigger = useRef<HTMLButtonElement>(null)
  const assistantTitle = useRef<HTMLHeadingElement>(null)
  const documentReady = Boolean(hasContent(resume))
  const returnHref = jobId ? jobSearchReturnHref(jobId, noticeId) : ""
  const importHref = { pathname: "/cv/crear/editor", query: { oferta: jobId, modo: "importar", ...(noticeId ? { aviso: noticeId } : {}) } }

  useEffect(() => {
    if (startedEvent.current) return
    startedEvent.current = true
    track("cv_start", { method })
  }, [method])

  useEffect(() => () => request.current?.abort(), [])

  useEffect(() => {
    if (!jobId) return
    const controller = new AbortController()
    fetch("/api/empleos/catalogo?oferta=" + encodeURIComponent(jobId), { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("offer-unavailable")
        const { offer: job } = (await response.json()) as { offer: CatalogOffer }
        if (controller.signal.aborted) return
        setOffer(formatOfferForResume(job))
        setJobTitle(job.title)
        setInstruction("Adáptalo a esta oferta")
        setNotice("Cargamos la oferta «" + job.title + "» en el asistente. Puedes revisar el texto antes de pedir el ajuste.")
        if (window.matchMedia("(max-width: 1023px)").matches) setMobilePanel(true)
      })
      .catch(() => {
        if (!controller.signal.aborted) setNotice("Esta oferta ya no está en el catálogo. Puedes pegar su texto en el asistente.")
      })
    return () => controller.abort()
  }, [jobId])

  function commit(next: Resume) {
    setHistory(({ current, previous }) => current === next ? { current, previous } : {
      current: next, previous: [...previous.slice(-49), current],
    })
  }

  function undo() {
    setHistory(({ current, previous }) => {
      const restored = previous.at(-1)
      return restored ? { current: restored, previous: previous.slice(0, -1) } : { current, previous }
    })
  }

  function onReady(next: Resume, message?: string) {
    setHistory({ current: next, previous: [] })
    setNotice(message)
    setStarted(true)
  }

  function choosePanel(value: Panel, mobile = false) {
    setPanel(value)
    if (mobile) setMobilePanel(true)
    if (value === "score") track("cv_score_view", { with_offer: Boolean(offer.trim()) })
  }

  function showMobileView(value: "edit" | "preview") {
    if (mobileView === value) return
    setMobileView(value)
    window.requestAnimationFrame(() => {
      workspace.current?.focus({ preventScroll: true })
      workspace.current?.scrollIntoView({ block: "start" })
    })
  }

  function addMessage(role: ChatLine["role"], text: string) {
    setMessages((current) => [...current.slice(-11), { role, text }])
  }

  async function sendInstruction() {
    const prompt = instruction.trim()
    if (!prompt || proposal || request.current) return
    if (!documentReady) {
      addMessage("assistant", "Primero escribe o importa algo de tu CV.")
      return
    }
    const controller = new AbortController()
    request.current = controller
    const chosenFocus = editableProse(resume).some(({ key }) => key === focus) ? focus : ""
    setBusy(true)
    setInstruction("")
    addMessage("user", prompt)
    let actualAi = false
    const localPlan = inferEdit(prompt, Boolean(offer.trim()))
    if (chosenFocus) localPlan.focus = [chosenFocus]
    let result = applyEdit(resume, localPlan, offer)
    try {
      if (consent) {
        const response = await fetch("/api/cv/crear", {
          method: "POST", headers: { "Content-Type": "application/json" }, signal: controller.signal,
          body: JSON.stringify({ action: "edit", resume, instruction: prompt, offer, focus: chosenFocus, consent: true }),
        })
        const data = await response.json()
        if (!response.ok) {
          addMessage("assistant", data.message ?? "No pudimos usar IA para esta sugerencia.")
        } else {
          result = { resume: resumeSchema.parse(data.resume), changes: data.changes, notice: data.notice }
          actualAi = data.ai === true
        }
      }
      if (controller.signal.aborted) return
      if (result.changes.length) setProposal({ base: resume, result, ai: actualAi })
      addMessage("assistant", result.changes.length
        ? actualAi ? "Preparé una sugerencia para que la revises." : "Preparé una sugerencia con las reglas locales de edición."
        : result.notice ?? "Con la información disponible, este ajuste no produce cambios.")
      if (actualAi) track("cv_ai_edit", { stage: "proposed", has_changes: result.changes.length > 0 })
    } catch {
      if (controller.signal.aborted) return
      if (result.changes.length) setProposal({ base: resume, result, ai: false })
      addMessage("assistant", result.changes.length ? "La IA no estaba disponible. Preparé una sugerencia con las reglas locales." : "No pudimos completar la consulta. Vuelve a intentarlo.")
    } finally {
      if (request.current === controller) {
        request.current = null
        setBusy(false)
      }
    }
  }

  function accept() {
    if (!proposal || proposal.base !== resume) return
    commit(proposal.result.resume)
    if (proposal.ai) track("cv_ai_edit", { stage: "accepted" })
    setProposal(null)
    addMessage("assistant", "Sugerencia aplicada. Puedes revertirla en Deshacer.")
  }

  function discard() {
    if (proposal?.ai) track("cv_ai_edit", { stage: "discarded" })
    setProposal(null)
    addMessage("assistant", "Sugerencia descartada.")
  }

  function clearWorkspace(replacement?: Resume) {
    request.current?.abort()
    request.current = null
    if (!replacement) forgetOpenResume()
    setHistory({ current: replacement ?? blankResume(), previous: [] })
    if (!replacement || !jobId) {
      setOffer("")
      setInstruction("")
      setNotice(undefined)
    }
    setProposal(null)
    setFocus("")
    setMessages([])
    setConsent(false)
    setBusy(false)
  }

  async function download(format: "pdf" | "docx") {
    if (exporting || !documentReady) return
    setExporting(true)
    setNotice(undefined)
    try {
      const { renderResume } = await import("@/lib/resume/export")
      saveDownload(await renderResume(resume, format), fileBase(resume.basics.name) + "." + format)
      track("cv_download", { format })
    } catch (error) {
      setNotice(error instanceof Error && error.message.startsWith("El PDF") ? error.message : "No pudimos generar el archivo. Vuelve a intentarlo.")
    } finally {
      setExporting(false)
    }
  }

  if (!started && method !== "manual") return <ResumeStart method={method} onReady={onReady} backHref={returnHref || undefined} />

  const selectedPanel = panel === "assistant" ? (
    <ResumeAssistant
      instruction={instruction} onInstruction={setInstruction} messages={messages} busy={busy}
      onSend={() => void sendInstruction()} consent={consent} onConsent={setConsent} offer={offer} onOffer={setOffer}
      focus={focus} onFocusField={setFocus} fields={editableProse(resume)}
      proposal={proposal?.result ?? null} stale={Boolean(proposal && proposal.base !== resume)} onAccept={accept} onDiscard={discard}
    />
  ) : <ResumeReview resume={resume} offer={offer} onOffer={setOffer} />

  const panelTabs = (
    <div className="grid grid-cols-2 gap-1 border-b p-2.5">
      <Button type="button" variant="ghost" aria-pressed={panel === "assistant"} className={cn("h-10", panel === "assistant" && "bg-muted")}
        onClick={() => choosePanel("assistant")}>
        <MessageSquareTextIcon aria-hidden="true" /> Asistente
      </Button>
      <Button type="button" variant="ghost" aria-pressed={panel === "score"} className={cn("h-10", panel === "score" && "bg-muted")}
        onClick={() => choosePanel("score")}>
        <ListChecksIcon aria-hidden="true" /> Revisión
      </Button>
    </div>
  )

  return (
    <section className="min-w-0 flex-1 bg-muted/45 px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-8">
      <div className="mx-auto w-full max-w-[100rem]">
        <header className="flex flex-wrap items-end justify-between gap-3 border-b py-4 lg:py-5">
          <div>
            <Link href={returnHref || "/cv/crear"} prefetch={false} onNavigate={() => { if (jobId && documentReady) shareOpenResume(resume) }}
              className="inline-flex min-h-11 items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground">
              <ArrowLeftIcon className="size-3.5" aria-hidden="true" /> {returnHref ? "Volver a la oferta" : "Formas de partir"}
            </Link>
            <h1 className="display text-4xl sm:text-[2.75rem]">Tu currículum</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            {documentReady && (
              <Button asChild variant="ghost" className="h-10 rounded-full">
                <Link href="/empleos/mis-ofertas?desde=cv" prefetch={false} onNavigate={() => shareOpenResume(resume)}>Usar CV para buscar empleo</Link>
              </Button>
            )}
            <Button type="button" variant="outline" disabled={!history.previous.length} onClick={undo} className="h-10 rounded-full">
              <Undo2Icon aria-hidden="true" /> Deshacer
            </Button>
            <ResumePrivacy resume={resume} onLoad={clearWorkspace} onClear={() => clearWorkspace()} />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" disabled={exporting || !documentReady} className="h-10 rounded-full">
                  <DownloadIcon aria-hidden="true" /> {exporting ? "Generando…" : "Descargar"}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52 rounded-xl">
                <DropdownMenuItem className="min-h-10" onSelect={() => void download("pdf")}>Descargar PDF</DropdownMenuItem>
                <DropdownMenuItem className="min-h-10" onSelect={() => void download("docx")}>Descargar Word (.docx)</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        {notice && <p role="status" className="mt-3 rounded-xl border bg-background px-3 py-2 text-sm">{notice}</p>}
        {jobId && !documentReady && <>
          <div className="mt-3 rounded-xl border bg-background p-3 text-sm">
            <p>Completa tus datos o importa tu CV para adaptarlo a esta oferta.</p>
            <Link href={importHref} className="inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4">Importar mi CV</Link>
          </div>
        </>}
        <div ref={workspace} tabIndex={-1} className="mt-4 grid min-w-0 scroll-mt-24 items-start gap-3 outline-none lg:grid-cols-[minmax(17rem,0.92fr)_minmax(19rem,1.28fr)_minmax(16rem,0.82fr)] xl:gap-4">
          <div className={cn("min-w-0", mobileView !== "edit" && "hidden lg:block")}>
            <ResumeFields resume={resume} onChange={commit} />
          </div>
          <section aria-labelledby="cv-preview" className={cn("min-w-0 rounded-2xl border bg-muted/70 p-3 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto xl:p-4", mobileView !== "preview" && "hidden lg:block")}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 id="cv-preview" className="text-sm font-semibold">Vista previa</h2>
              <NativeSelect aria-label="Plantilla de currículum" value={resume.template} className="w-36" onChange={(event) => {
                const template = event.target.value as Resume["template"]
                commit({ ...resume, template })
              }}>
                {(Object.keys(templates) as Resume["template"][]).map((template) => <NativeSelectOption key={template} value={template}>{templates[template].label}</NativeSelectOption>)}
              </NativeSelect>
            </div>
            <ResumePreview resume={resume} />
          </section>
          <aside aria-label="Asistente y revisión del currículum" className="sticky top-20 hidden max-h-[calc(100dvh-6rem)] min-w-0 overflow-y-auto rounded-2xl border bg-background lg:block">
            {panelTabs}
            {selectedPanel}
          </aside>
        </div>
      </div>
      <nav aria-label="Herramientas del editor" className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-4px_18px_-12px_rgba(0,0,0,0.2)] backdrop-blur lg:hidden">
        <div className="mx-auto grid max-w-md grid-cols-3 gap-1.5">
          <Button type="button" variant={mobileView === "edit" ? "secondary" : "ghost"} aria-pressed={mobileView === "edit"}
            onClick={() => showMobileView("edit")} className="h-12 min-w-0 flex-col gap-0.5 px-1 text-xs"><FileTextIcon aria-hidden="true" /> Editar</Button>
          <Button type="button" variant={mobileView === "preview" ? "secondary" : "ghost"} aria-pressed={mobileView === "preview"}
            onClick={() => showMobileView("preview")} className="h-12 min-w-0 flex-col gap-0.5 px-1 text-xs"><EyeIcon aria-hidden="true" /> Vista previa</Button>
          <Button ref={assistantTrigger} type="button" variant="outline" aria-haspopup="dialog" onClick={() => choosePanel("assistant", true)}
            className="h-12 min-w-0 flex-col gap-0.5 px-1 text-xs"><MessageSquareTextIcon aria-hidden="true" /> Asistente</Button>
        </div>
      </nav>
      <Sheet open={mobilePanel} onOpenChange={setMobilePanel}>
        <SheetContent side="bottom" onCloseAutoFocus={(event) => { event.preventDefault(); assistantTrigger.current?.focus({ preventScroll: true }) }}
          onOpenAutoFocus={(event) => { event.preventDefault(); assistantTitle.current?.focus() }}
          className="max-h-[88dvh] gap-0 overflow-y-auto overscroll-contain rounded-t-3xl pb-[env(safe-area-inset-bottom)] lg:hidden">
          <SheetHeader className="border-b pr-14">
            <SheetTitle ref={assistantTitle} tabIndex={-1} className="outline-none">Asistente y revisión</SheetTitle>
            <SheetDescription>{jobTitle || "Revisa el CV o prepara un ajuste antes de aplicarlo."}</SheetDescription>
          </SheetHeader>
          {panelTabs}
          {jobId && !documentReady && <Link href={importHref} className="mx-4 mt-3 inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4">Importar mi CV</Link>}
          {selectedPanel}
        </SheetContent>
      </Sheet>
    </section>
  )
}
