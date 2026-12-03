"use client"

import {
  ArrowLeftIcon, ArrowUpIcon, BookmarkCheckIcon, BookmarkIcon, BriefcaseBusinessIcon,
  CircleHelpIcon, HistoryIcon, MessagesSquareIcon, SquarePenIcon, XIcon,
} from "lucide-react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useEffect, useEffectEvent, useId, useRef, useState, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import iaConfig from "@/data/config/ia.json"
import { completedLevelsCount } from "@/lib/account/levels"
import { accountRequest } from "@/lib/account/session"
import type { LocalProfile } from "@/lib/alerts/types"
import { useProfile } from "@/lib/alerts/use-local"
import { track } from "@/lib/analytics"
import { SAVED_MESSAGE_LIMIT, type ChatMessage, type SavedChat } from "@/lib/assistant/history"
import { usePlatformStore } from "@/lib/platform/client-store"
import { cn } from "@/lib/utils"
import { AssistantSidebar } from "./assistant-sidebar"
import { ChatHistory } from "./chat-history"
import { ChatWelcome } from "./chat-welcome"
import { SafeText } from "./safe-text"

const RegisterDialog = dynamic(() => import("@/components/auth/register-dialog"), { ssr: false })

interface InterviewCargo {
  slug: string
  name: string
}

type ReasoningLevel = "low" | "medium"
type SavedVersion = { id: string; revision: number; count: number }
type ChatProps = { cargos: InterviewCargo[]; children: ReactNode; embeddedInApp?: boolean }

const UNAVAILABLE = "El asistente no puede responder en este momento. Tu borrador sigue aquí."
const { chatMessageMaxChars, chatMaxTurns } = iaConfig.limits
const historyUrl = "/api/chat/history"
const GUEST_CHAT_KEY = "miapoyo:guest-chat-count"
const GUEST_CHAT_LIMIT = 5

function readGuestChatCount(): number {
  if (typeof window === "undefined") return 0
  try {
    const raw = Number(window.sessionStorage.getItem(GUEST_CHAT_KEY) ?? 0)
    return Number.isFinite(raw) && raw > 0 ? Math.min(GUEST_CHAT_LIMIT, Math.floor(raw)) : 0
  } catch {
    return 0
  }
}

function writeGuestChatCount(count: number) {
  if (typeof window === "undefined") return
  try {
    window.sessionStorage.setItem(GUEST_CHAT_KEY, String(Math.min(GUEST_CHAT_LIMIT, Math.max(0, count))))
  } catch {
    // Almacenamiento de sesión opcional.
  }
}

function normalizeCargoKey(value: string) {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
}

function findCargo(cargos: InterviewCargo[], query: string | null | undefined): InterviewCargo | null {
  if (!query?.trim()) return null
  const trimmed = query.trim()
  const exact = cargos.find((c) => c.slug === trimmed)
  if (exact) return exact
  const normalized = normalizeCargoKey(trimmed)
  return cargos.find((c) => normalizeCargoKey(c.slug) === normalized || normalizeCargoKey(c.name) === normalized) ?? null
}

export function Chat(props: ChatProps) {
  const { profile } = useProfile()
  const owner = profile?.id ?? null
  const [session, setSession] = useState({ owner, key: 0 })
  // Mantiene el borrador al ingresar y descarta el chat al cambiar de una cuenta a otra.
  if (owner !== session.owner) setSession({ owner, key: session.key + Number(session.owner !== null) })
  return <ChatWorkspace key={session.key} {...props} owner={owner} profile={profile} />
}

function ChatWorkspace({
  cargos,
  children,
  embeddedInApp = false,
  owner,
  profile,
}: ChatProps & { owner: string | null; profile: LocalProfile | null }) {
  const profileCargo = profile?.cargo
  const id = useId()
  const searchParams = useSearchParams()
  const { applications } = usePlatformStore()
  const signedIn = owner !== null

  const modoParam = searchParams.get("modo")
  const cargoParam = searchParams.get("cargo")
  const offerParam = searchParams.get("oferta")?.trim() || null
  const chatParam = searchParams.get("chat")

  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [authOpen, setAuthOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [saved, setSaved] = useState<SavedVersion | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [interviewCargo, setInterviewCargo] = useState<InterviewCargo | null>(null)
  const [pickingOverride, setPickingOverride] = useState<boolean | null>(null)
  const [cargoOverride, setCargoOverride] = useState<string | null>(null)
  const [reasoning, setReasoning] = useState<ReasoningLevel>("low")
  const [dismissedOfferId, setDismissedOfferId] = useState<string | null>(null)
  const [guestCount, setGuestCount] = useState<number>(() => readGuestChatCount())
  const workspaceRef = useRef<HTMLElement>(null)
  const helpRef = useRef<HTMLDialogElement>(null)
  const historyRef = useRef<HTMLDialogElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const selectRef = useRef<HTMLSelectElement>(null)
  const interviewStartRef = useRef<HTMLButtonElement>(null)
  const authTriggerRef = useRef<HTMLElement | null>(null)
  const conversationRef = useRef<HTMLDivElement>(null)
  const followBottom = useRef(true)
  const requestRef = useRef<AbortController | null>(null)
  const newChatId = useRef<string | null>(null)
  const sentCount = useRef(0)

  const activeOfferSnapshot =
    offerParam && dismissedOfferId !== offerParam ? (applications[offerParam]?.snapshot ?? null) : null
  const preferredCargo =
    findCargo(cargos, cargoParam) ??
    findCargo(cargos, activeOfferSnapshot?.cargoSlug) ??
    findCargo(cargos, profileCargo)
  const picking = pickingOverride ?? (modoParam === "entrevista" && messages.length === 0 && !interviewCargo)
  const selectedCargo = cargoOverride ?? preferredCargo?.slug ?? ""

  useEffect(() => {
    const viewport = window.visualViewport
    const workspace = workspaceRef.current
    function fitKeyboard() {
      if (!viewport || !workspace) return
      const height = Math.floor(viewport.height)
      if (viewport.scale === 1 && height < window.innerHeight - 1) {
        const adjusted = embeddedInApp && window.innerWidth < 1024 ? Math.max(320, height - 64) : height
        workspace.style.setProperty("--assistant-height", `${adjusted}px`)
      } else {
        workspace.style.removeProperty("--assistant-height")
      }
    }

    fitKeyboard()
    viewport?.addEventListener("resize", fitKeyboard)
    return () => {
      viewport?.removeEventListener("resize", fitKeyboard)
      requestRef.current?.abort()
    }
  }, [embeddedInApp])

  useEffect(() => {
    const conversation = conversationRef.current
    if (messages.length && conversation && followBottom.current) conversation.scrollTop = conversation.scrollHeight
  }, [messages])

  useEffect(() => {
    if (picking) selectRef.current?.focus({ preventScroll: true })
  }, [picking])

  function showSavedChat(chat: SavedChat) {
    setMessages(chat.messages)
    setSaved(chat.revision === null ? null : { id: chat.id, revision: chat.revision, count: chat.messages.length })
    setInterviewCargo(cargos.find(({ slug }) => slug === chat.cargo) ?? null)
    setPickingOverride(false)
    setCargoOverride(null)
    setError(null)
    setSaveError(null)
    setInput("")
    followBottom.current = true
    newChatId.current = null
  }

  const onLoadedChat = useEffectEvent(showSavedChat)

  useEffect(() => {
    if (!signedIn || !chatParam) return
    const controller = new AbortController()
    accountRequest<SavedChat>(`${historyUrl}?id=${encodeURIComponent(chatParam)}`, {
      signal: controller.signal, headers: { "X-Miapoyo-Account": owner },
    })
      .then((chat) => {
        if (!controller.signal.aborted && !requestRef.current) onLoadedChat(chat)
      })
      .catch((error: Error) => { if (!controller.signal.aborted) setError(error.message) })
    return () => controller.abort()
  }, [owner, signedIn, chatParam])

  async function persist(
    thread: ChatMessage[], cargo: InterviewCargo | null, version: SavedVersion | null, controller: AbortController,
  ) {
    const conversationId = version?.id ?? (newChatId.current ??= crypto.randomUUID())
    try {
      const result = await accountRequest<{ id: string; revision: number }>(historyUrl, {
        method: "PUT", signal: controller.signal,
        headers: { "Content-Type": "application/json", "X-Miapoyo-Account": owner ?? "" },
        body: JSON.stringify({ id: conversationId, revision: version?.revision ?? null, messages: thread, cargo: cargo?.slug ?? null }),
      })
      if (requestRef.current === controller && !controller.signal.aborted) {
        setSaved({ ...result, count: thread.length })
        setSaveError(null)
      }
    } catch (error) {
      if (requestRef.current === controller && !controller.signal.aborted) {
        setSaveError(error instanceof Error ? error.message : "No pudimos guardar la conversación.")
      }
    }
  }

  async function saveCurrent(copy = false) {
    if (!signedIn || requestRef.current || messages.length < 2) return
    const controller = new AbortController()
    requestRef.current = controller
    if (copy) newChatId.current = null
    setSaveError(null)
    setBusy(true)
    try { await persist(messages, interviewCargo, copy ? null : saved, controller) } finally {
      if (requestRef.current === controller) {
        requestRef.current = null
        setBusy(false)
      }
    }
  }

  async function openSavedChat(storedId: string) {
    if (requestRef.current) return
    const controller = new AbortController()
    requestRef.current = controller
    setBusy(true)
    try {
      const chat = await accountRequest<SavedChat>(`${historyUrl}?id=${encodeURIComponent(storedId)}`, {
        signal: controller.signal, headers: { "X-Miapoyo-Account": owner ?? "" },
      })
      if (requestRef.current !== controller || controller.signal.aborted) return
      showSavedChat(chat)
      historyRef.current?.close()
    } catch (error) {
      if (!controller.signal.aborted) {
        historyRef.current?.close()
        setError(error instanceof Error ? error.message : "No pudimos abrir la conversación.")
      }
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null
        setBusy(false)
      }
    }
  }

  function openAuth(trigger: HTMLElement | null) {
    authTriggerRef.current = trigger
    setAuthOpen(true)
  }

  function openHistory() {
    setHistoryOpen(true)
    historyRef.current?.showModal()
  }

  async function send(text: string, opts: { interview?: InterviewCargo; display?: string } = {}) {
    const content = text.trim()
    if (!content || requestRef.current) return
    if (!signedIn && guestCount >= GUEST_CHAT_LIMIT) {
      setError("Usaste tus 5 mensajes sin cuenta. Crea una cuenta gratuita para seguir conversando.")
      openAuth(opts.interview ? interviewStartRef.current : inputRef.current)
      return
    }
    if (messages.length >= SAVED_MESSAGE_LIMIT) {
      setError("Llegaste al límite de esta conversación. Abre una nueva para seguir.")
      return
    }
    const controller = new AbortController()
    requestRef.current = controller
    const cargo = opts.interview ?? interviewCargo
    const answerId = crypto.randomUUID()
    const history: ChatMessage[] = [
      ...messages,
      { id: crypto.randomUUID(), role: "user", content, shown: opts.display },
    ]
    const context = history.slice(-chatMaxTurns)
    if (context[0]?.role === "assistant") context.shift()
    if (messages.length === 0) track("chat_start")
    if (opts.interview) track("interview_sim_start", { cargo: opts.interview.slug })
    sentCount.current += 1
    track("chat_message", { count: sentCount.current })
    if (!signedIn) {
      const nextGuest = Math.min(GUEST_CHAT_LIMIT, guestCount + 1)
      setGuestCount(nextGuest)
      writeGuestChatCount(nextGuest)
    }
    followBottom.current = true
    setMessages([...history, { id: answerId, role: "assistant", content: "" }])
    if (opts.interview) {
      setInterviewCargo(opts.interview)
      setPickingOverride(false)
    } else {
      setInput("")
    }
    setError(null)
    setBusy(true)

    let answer = ""
    let completed = false
    let failed = false
    const isCurrent = () => requestRef.current === controller && !controller.signal.aborted
    const fail = (message: string) => {
      if (!isCurrent() || failed) return
      failed = true
      setError(message)
      setMessages(messages)
      if (opts.interview) {
        setInterviewCargo(interviewCargo)
        setPickingOverride(true)
      } else {
        setInput((draft) => draft || content)
      }
    }

    try {
      const offerContext = activeOfferSnapshot
        ? {
            title: activeOfferSnapshot.title,
            company: activeOfferSnapshot.company,
            skills: activeOfferSnapshot.skills.slice(0, 16),
          }
        : undefined
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(owner ? { "X-Miapoyo-Account": owner } : {}) },
        signal: controller.signal,
        body: JSON.stringify({
          messages: context.map(({ role, content }) => ({ role, content })),
          mode: cargo ? "interview" : "chat",
          cargo: cargo?.slug,
          reasoning,
          ...(offerContext ? { offerContext } : {}),
        }),
      })

      if (!response.ok || !response.body) {
        const errorBody = (await response.json().catch(() => null)) as { message?: string } | null
        if (!isCurrent()) return
        if (response.status === 429) track("rate_limit_hit", { kind: "message" })
        if (response.status === 401) openAuth(inputRef.current)
        fail(response.status === 503 ? UNAVAILABLE : errorBody?.message ?? "No pude responder en este momento. Vuelve a intentarlo.")
        return
      }

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ""
      while (isCurrent()) {
        const { value, done } = await reader.read()
        if (done || !isCurrent()) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split("\n")
        buffer = lines.pop() ?? ""
        for (const line of lines) {
          let event: { t?: string; v?: string; message?: string } | null
          try {
            event = JSON.parse(line)
          } catch {
            continue
          }
          if (event?.t === "text" && event.v && !failed) {
            answer = (answer + event.v).slice(0, 12_000)
            const content = answer
            setMessages((current) => current.map((msg) =>
              msg.id === answerId ? { ...msg, content } : msg,
            ))
          } else if (event?.t === "error") {
            fail(event.message ?? "No pude responder en este momento.")
          } else if (event?.t === "done") {
            completed = true
          }
        }
      }
      if (!completed || !answer.trim()) {
        fail("No llegó una respuesta completa. Vuelve a intentarlo.")
      } else if (!failed && saved && isCurrent()) {
        await persist([...history, { id: answerId, role: "assistant", content: answer }], cargo, saved, controller)
      }
    } catch {
      fail("No pude responder. Revisa tu conexión e inténtalo de nuevo.")
    } finally {
      if (isCurrent()) {
        requestRef.current = null
        setBusy(false)
      }
    }
  }

  function reset() {
    requestRef.current?.abort()
    requestRef.current = null
    sentCount.current = 0
    newChatId.current = null
    followBottom.current = true
    setMessages([])
    setInput("")
    setInterviewCargo(null)
    setCargoOverride(null)
    setPickingOverride(false)
    setError(null)
    setBusy(false)
    setSaved(null)
    setSaveError(null)
    setDismissedOfferId(offerParam)
    const url = new URL(window.location.href)
    let changed = false
    for (const key of ["chat", "modo", "cargo", "oferta"]) {
      if (url.searchParams.has(key)) {
        url.searchParams.delete(key)
        changed = true
      }
    }
    if (changed) window.history.replaceState(null, "", url)
    inputRef.current?.focus({ preventScroll: true })
  }

  function startInterview() {
    const cargo = cargos.find(({ slug }) => slug === selectedCargo)
    if (!cargo) return
    const company = activeOfferSnapshot?.company?.trim()
    const prompt = company
      ? `Quiero practicar una entrevista de trabajo para el cargo de ${cargo.name} en ${company}. Hazme la primera pregunta.`
      : `Quiero practicar una entrevista de trabajo para el cargo de ${cargo.name}. Hazme la primera pregunta.`
    const display = company
      ? `Practicar entrevista para ${cargo.name} (${company})`
      : `Practicar entrevista para ${cargo.name}`
    void send(prompt, {
      interview: cargo,
      display,
    })
  }

  return (
    <section
      ref={workspaceRef}
      data-assistant-workspace={embeddedInApp ? undefined : ""}
      aria-label="Chat de orientación laboral"
      className={cn(
        "grid w-full overflow-hidden bg-background",
        embeddedInApp
          ? "h-[var(--assistant-height,calc(100dvh-6.5rem))] min-h-[calc(100dvh-6.5rem)] grid-cols-1 lg:h-full lg:min-h-0 lg:flex-1"
          : "h-[var(--assistant-height,100dvh)] lg:grid-cols-[auto_minmax(0,1fr)]",
      )}
    >
      {!embeddedInApp && (
        <AssistantSidebar
          signedIn={signedIn}
          onNewConversation={reset}
          onHelp={() => helpRef.current?.showModal()}
          onHistory={openHistory}
          onRegister={openAuth}
        />
      )}

      <div className={cn(
        "grid min-h-0 min-w-0 grid-rows-[auto_minmax(0,1fr)_auto]",
        !embeddedInApp && "col-start-1 row-start-1 lg:col-start-2",
      )}>
        <div className={cn(
          "row-start-1 flex min-h-14 items-center gap-2 border-b border-black/[0.07] px-2 pt-[env(safe-area-inset-top)] sm:px-4",
          embeddedInApp
            ? "px-4 sm:px-6 lg:px-7"
            : interviewCargo ? "lg:border-0 lg:px-6" : "lg:hidden",
        )}>
          {!embeddedInApp && (
            <Button asChild variant="ghost" size="icon-lg" className="text-muted-foreground lg:hidden">
              <Link href="/" aria-label="Volver al inicio">
                <ArrowLeftIcon className="size-5" aria-hidden="true" />
              </Link>
            </Button>
          )}
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {embeddedInApp && (
              <>
                <span className="text-xs font-medium text-muted-foreground">Herramientas</span>
                <span className="text-xs text-muted-foreground/50" aria-hidden="true">/</span>
              </>
            )}
            <h1 className="truncate text-base font-semibold tracking-tight text-foreground sm:text-lg">
              {interviewCargo ? `Entrevista · ${interviewCargo.name}` : "Asistente y entrevistas"}
            </h1>
            {embeddedInApp && profile && (
              <Link
                href="/app/perfil"
                title="Editar lo que el Asistente IA sabe sobre tu perfil e historial laboral"
                className="hidden items-center gap-1.5 rounded-md border border-black/[0.08] bg-[#FAFAFA] px-2.5 py-1 text-[0.6875rem] font-medium text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground md:inline-flex"
              >
                <span className="size-1.5 rounded-full bg-foreground" aria-hidden="true" />
                <span>
                  Contexto activo · Nivel {completedLevelsCount(profile)}/4
                  {preferredCargo ? ` (${preferredCargo.name})` : ""}
                </span>
              </Link>
            )}
          </div>
          <div className={cn("flex items-center gap-1 text-muted-foreground", !embeddedInApp && "lg:hidden")}>
            {embeddedInApp && !interviewCargo && !picking && (
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={() => setPickingOverride(true)}
                className="min-h-11 px-2.5 text-xs sm:px-3"
              >
                <MessagesSquareIcon className="size-[1.125rem]" aria-hidden="true" />
                <span className="hidden sm:inline">Simular entrevista</span>
              </Button>
            )}
            {signedIn && (
              <Button
                type="button"
                variant="ghost"
                size={embeddedInApp ? "default" : "icon-lg"}
                onClick={openHistory}
                aria-label="Historial"
                className={embeddedInApp ? "min-h-11 px-2.5 text-xs sm:px-3" : undefined}
              >
                <HistoryIcon className="size-[1.125rem]" aria-hidden="true" />
                {embeddedInApp && <span className="hidden sm:inline">Historial</span>}
              </Button>
            )}
            <Button type="button" variant="ghost" size="icon-lg" onClick={() => helpRef.current?.showModal()} aria-label="Cómo funciona">
              <CircleHelpIcon className="size-[1.125rem]" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size={embeddedInApp ? "default" : "icon-lg"}
              onClick={reset}
              aria-label="Nueva conversación"
              className={embeddedInApp ? "min-h-11 px-2.5 text-xs sm:px-3" : undefined}
            >
              <SquarePenIcon className="size-[1.125rem]" aria-hidden="true" />
              {embeddedInApp && <span className="hidden sm:inline">Nueva conversación</span>}
            </Button>
          </div>
        </div>

        <div
          ref={conversationRef}
          onScroll={(event) => {
            const panel = event.currentTarget
            followBottom.current = panel.scrollHeight - panel.scrollTop - panel.clientHeight < 75
          }}
          className={cn(
            "row-start-2 min-h-0 overflow-y-auto overscroll-y-contain",
            messages.length === 0 && !activeOfferSnapshot && "flex",
          )}
        >
          {activeOfferSnapshot && (
            <div className="mx-auto w-full max-w-3xl px-4 pt-4 sm:px-6">
              <div className="flex items-start gap-3 rounded-xl border bg-muted/45 p-3.5 text-sm">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg border bg-background">
                  <BriefcaseBusinessIcon className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-muted-foreground">Practicando para este aviso</p>
                  <p className="mt-0.5 font-semibold wrap-anywhere">
                    {activeOfferSnapshot.title}
                    {activeOfferSnapshot.company ? ` en ${activeOfferSnapshot.company}` : ""}
                  </p>
                  {activeOfferSnapshot.skills.length > 0 && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      Requisitos del aviso: {activeOfferSnapshot.skills.slice(0, 5).join(", ")}
                      {activeOfferSnapshot.skills.length > 5 ? ` (+${activeOfferSnapshot.skills.length - 5})` : ""}
                    </p>
                  )}
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  onClick={() => setDismissedOfferId(offerParam)}
                  aria-label="Quitar referencia de aviso"
                  className="shrink-0 text-muted-foreground"
                >
                  <XIcon className="size-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          )}

          {messages.length === 0 ? (
            <ChatWelcome
              embeddedInApp={embeddedInApp}
              onDraft={(question) => {
                setInput(question)
                setPickingOverride(false)
                setError(null)
                inputRef.current?.focus({ preventScroll: true })
              }}
              onInterview={() => setPickingOverride(true)}
            />
          ) : (
            <div className="mx-auto w-full max-w-3xl px-4 py-5 sm:px-6 sm:py-8">
              <h1 className="sr-only">Asistente de carrera con IA</h1>
              <div role="log" aria-label="Conversación" aria-busy={busy} className="space-y-6 sm:space-y-8">
                {messages.map((msg) => msg.role === "user" ? (
                  <div key={msg.id} className="ml-auto w-fit max-w-[85%] rounded-[1.2rem] rounded-tr-sm bg-muted px-4 py-3 text-[0.9375rem] leading-relaxed wrap-anywhere">
                    <p className="sr-only">Tú</p>
                    <p className="whitespace-pre-wrap">{msg.shown ?? msg.content}</p>
                  </div>
                ) : (
                  <div key={msg.id} className="text-[0.9375rem] leading-relaxed wrap-anywhere">
                    <p className="mb-1.5 text-sm font-semibold">Asistente MiApoyo</p>
                    {msg.content ? <SafeText text={msg.content} /> : <p className="text-sm text-muted-foreground">Buscando en los datos de MiApoyo…</p>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="row-start-3 mx-auto w-full max-w-3xl px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-6 lg:pb-[max(0.875rem,env(safe-area-inset-bottom))]">
          {error && (
            <p role="alert" className="mb-2 rounded-xl border bg-muted/75 px-3 py-2 text-sm text-foreground">
              {error}
            </p>
          )}
          {!signedIn && (
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
              <span>
                Te quedan {Math.max(0, GUEST_CHAT_LIMIT - guestCount)} de {GUEST_CHAT_LIMIT} mensajes sin cuenta
              </span>
              {messages.length > 0 && (
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    disabled
                    title="Crea una cuenta gratis para guardar conversaciones"
                    className="min-h-9 px-2.5 text-xs text-muted-foreground"
                  >
                    <BookmarkIcon aria-hidden="true" /> Guardar conversación
                  </Button>
                  <button
                    type="button"
                    onClick={(event) => openAuth(event.currentTarget)}
                    className="inline-flex min-h-9 items-center font-medium text-foreground underline decoration-foreground/40 underline-offset-4 hover:decoration-foreground"
                  >
                    Crear cuenta gratis
                  </button>
                </div>
              )}
            </div>
          )}
          {signedIn && messages.length > 0 && (
            <div className="mb-1 flex flex-wrap items-center justify-end gap-1">
              {saveError && <p role="alert" className="mr-auto flex-1 text-sm text-muted-foreground">{saveError}</p>}
              {saved?.count === messages.length ? (
                <span role="status" className="inline-flex min-h-11 items-center gap-1.5 px-2 py-1 text-xs text-muted-foreground">
                  <BookmarkCheckIcon className="size-4" aria-hidden="true" /> Guardada
                </span>
              ) : (
                <Button type="button" variant="ghost" disabled={busy} onClick={() => void saveCurrent()} className="min-h-11 px-3 text-xs text-muted-foreground">
                  <BookmarkIcon aria-hidden="true" /> {saved ? "Guardar cambios" : "Guardar conversación"}
                </Button>
              )}
              {saveError && saved && (
                <Button type="button" variant="outline" disabled={busy} onClick={() => void saveCurrent(true)} className="min-h-11 px-3 text-xs">
                  Guardar una copia
                </Button>
              )}
            </div>
          )}
          <form
            onSubmit={(event) => {
              event.preventDefault()
              void send(input)
            }}
            className="overflow-hidden rounded-[1.6rem] border border-foreground/15 bg-background shadow-[0_3px_16px_-7px_rgb(0_0_0/0.22)] transition-colors focus-within:border-foreground/40 focus-within:ring-1 focus-within:ring-foreground/10"
          >
            {picking && (
              <div className="flex flex-wrap items-end gap-2 border-b bg-muted/45 px-3 py-2.5 sm:px-4">
                <div className="min-w-32 flex-1">
                  <Label htmlFor={`${id}-cargo`} className="mb-1.5 text-xs">Cargo de la entrevista</Label>
                  <NativeSelect
                    ref={selectRef}
                    id={`${id}-cargo`}
                    value={selectedCargo}
                    onChange={(event) => setCargoOverride(event.target.value)}
                    className="w-full"
                  >
                    <NativeSelectOption value="" disabled>Elige un cargo</NativeSelectOption>
                    {cargos.map(({ slug, name }) => (
                      <NativeSelectOption key={slug} value={slug}>{name}</NativeSelectOption>
                    ))}
                  </NativeSelect>
                </div>
                <Button ref={interviewStartRef} type="button" variant="outline" onClick={startInterview} disabled={!selectedCargo || busy} className="min-h-11 rounded-lg">
                  Iniciar práctica
                </Button>
                <button
                  type="button"
                  aria-label="Cerrar selector de entrevista"
                  onClick={() => { setPickingOverride(false); inputRef.current?.focus({ preventScroll: true }) }}
                  className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
                >
                  <XIcon className="size-4" aria-hidden="true" />
                </button>
              </div>
            )}
            <div className="flex items-end gap-1.5 p-1.5 sm:gap-2 sm:p-2">
              <Label htmlFor={`${id}-msg`} className="sr-only">Tu mensaje</Label>
              <textarea
                ref={inputRef}
                id={`${id}-msg`}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault()
                    void send(input)
                  }
                }}
                rows={1}
                maxLength={chatMessageMaxChars}
                enterKeyHint="send"
                placeholder={interviewCargo ? "Escribe tu respuesta…" : "Escribe tu pregunta…"}
                className="field-sizing-content min-h-11 max-h-[min(8rem,30dvh)] min-w-0 flex-1 resize-none bg-transparent px-2.5 py-2.5 text-base leading-6 outline-none placeholder:text-muted-foreground focus-visible:outline-none sm:px-3.5"
              />
              <Button
                type="submit"
                disabled={busy || !input.trim()}
                aria-label="Enviar mensaje"
                className="size-11 rounded-full p-0 disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
              >
                <ArrowUpIcon className="size-[1.15rem]" aria-hidden="true" />
              </Button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-muted/25 px-3 py-1.5 sm:px-4">
              <div role="group" aria-label="Nivel de respuesta" className="inline-flex items-center gap-1">
                {(
                  [
                    { value: "low", label: "Respuesta ágil" },
                    { value: "medium", label: "Análisis profundo" },
                  ] as const
                ).map((option) => {
                  const active = reasoning === option.value
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={active}
                      disabled={busy}
                      onClick={() => setReasoning(option.value)}
                      className={cn(
                        "inline-flex min-h-11 items-center rounded-full px-3 text-xs font-medium transition-colors",
                        active
                          ? "bg-foreground text-background"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground",
                      )}
                    >
                      {option.label}
                    </button>
                  )
                })}
              </div>
              {!interviewCargo && !picking && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setPickingOverride(true)}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <MessagesSquareIcon className="size-3.5" aria-hidden="true" />
                  Simular entrevista
                </button>
              )}
            </div>
          </form>
          {!signedIn && !embeddedInApp && (
            <div className="flex justify-center text-xs lg:hidden">
              <button
                type="button"
                onClick={(event) => openAuth(event.currentTarget)}
                className="inline-flex min-h-11 items-center font-medium text-foreground underline decoration-foreground/40 underline-offset-4 hover:decoration-foreground"
              >
                Crear cuenta
              </button>
            </div>
          )}
        </div>
      </div>
      <dialog
        ref={helpRef}
        aria-labelledby={`${id}-ayuda`}
        className="m-auto max-h-[min(42rem,calc(100dvh-2rem))] w-[calc(100%-2rem)] max-w-xl overflow-y-auto overscroll-contain rounded-2xl border bg-background text-foreground shadow-xl backdrop:bg-black/30"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b bg-background px-4 py-2 sm:px-6">
          <h2 id={`${id}-ayuda`} className="text-lg font-semibold">Cómo funciona el asistente</h2>
          <Button type="button" variant="ghost" size="icon-lg" onClick={() => helpRef.current?.close()} aria-label="Cerrar ayuda">
            <XIcon className="size-5" aria-hidden="true" />
          </Button>
        </div>
        <div className="p-4 sm:p-6">{children}</div>
      </dialog>
      {signedIn && (
        <dialog
          ref={historyRef}
          onClose={() => setHistoryOpen(false)}
          aria-labelledby={`${id}-historial`}
          className="m-auto max-h-[min(42rem,calc(100dvh-2rem))] w-[calc(100%-2rem)] max-w-xl overflow-y-auto overscroll-contain rounded-2xl border bg-background text-foreground shadow-xl backdrop:bg-black/30"
        >
          <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b bg-background px-4 py-2 sm:px-6">
            <h2 id={`${id}-historial`} className="text-lg font-semibold">Historial de conversaciones</h2>
            <Button type="button" variant="ghost" size="icon-lg" onClick={() => historyRef.current?.close()} aria-label="Cerrar historial">
              <XIcon className="size-5" aria-hidden="true" />
            </Button>
          </div>
          <div className="p-4 sm:p-6">
            {historyOpen && <ChatHistory onOpen={openSavedChat} opening={busy} onDeleted={(chatId) => {
              if (chatId === saved?.id) {
                setSaved(null)
                setSaveError(null)
                newChatId.current = null
              }
            }} />}
          </div>
        </dialog>
      )}
      {authOpen && (
        <RegisterDialog
          onClose={() => setAuthOpen(false)}
          onRestoreFocus={() => {
            const trigger = authTriggerRef.current
            const target = trigger?.isConnected && trigger.getClientRects().length ? trigger : inputRef.current
            target?.focus({ preventScroll: true })
          }}
        />
      )}
    </section>
  )
}
