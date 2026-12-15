"use client"

import {
  ArrowDownIcon, ArrowLeftIcon, ArrowUpIcon, BookmarkCheckIcon, BookmarkIcon, BriefcaseBusinessIcon,
  CircleAlertIcon, CircleHelpIcon, HistoryIcon, LayoutGridIcon, LightbulbIcon, MessagesSquareIcon, SquareIcon,
  SparklesIcon, SquarePenIcon, XIcon, ArrowRightIcon,
} from "lucide-react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useEffectEvent, useId, useRef, useState, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Label } from "@/components/ui/label"
import iaConfig from "@/data/config/ia.json"
import { completedLevelsCount } from "@/lib/account/levels"
import { accountRequest } from "@/lib/account/session"
import type { LocalProfile } from "@/lib/alerts/types"
import { useProfile } from "@/lib/alerts/use-local"
import { track } from "@/lib/analytics"
import {
  chatCardSchema, jobSearchMarkdown, TOOL_IDS, type BestOfferItem, type ChatCard, type JobResult, type OfferAnalysis, type SalaryCheck,
  type ToolId,
} from "@/lib/assistant/cards"
import { SAVED_MESSAGE_LIMIT, type ChatMessage, type SavedChat } from "@/lib/assistant/history"
import { formatCLP } from "@/lib/format"
import { clearGuestChats, exportAllGuestChats, type GuestChat } from "@/lib/guest/chats"
import { usePlatformStore } from "@/lib/platform/client-store"
import { cn } from "@/lib/utils"
import { AppAssistantSidebar } from "./app-assistant-sidebar"
import { AssistantSidebar } from "./assistant-sidebar"
import { BestOffersCard, OfferAnalysisCard, SalaryCheckCard, ToolLauncherCard } from "./chat-cards"
import { bestOffersSummary, pickBestOffers } from "./best-offers"
import { STARTER_META, type StarterId } from "./tool-style"
import { usePlatformRadar } from "@/components/platform/radar-context"
import { ChatHistory } from "./chat-history"
import { InterviewDock, InterviewReportCard, MicButton, questionFrom, useCanDictate, useDictation } from "./interview"
import { JobSearchCard } from "./job-search-card"
import { AssistantMessage, UserMessage } from "./chat-message"
import {
  ToolPanel, type InterviewSetup, type JobSearchRequest, type Option, type ToolHandlers, type ToolPrefill,
} from "./chat-tool-panel"
import { ChatWelcome, WelcomeStarters, WelcomeToolCards } from "./chat-welcome"

/** Orden de las herramientas en el menú del campo de texto. */
const MENU_TOOLS: ToolId[] = ["empleos", "entrevista", "aviso", "sueldo", "carta"]

const DEFAULT_SETUP: InterviewSetup = { focus: "mixta", length: 5, level: "intermedio" }

const FOCUS_PROMPT: Record<InterviewSetup["focus"], string> = {
  mixta: "Mezcla presentación, preguntas conductuales y de conocimientos del cargo.",
  rrhh: "Es una primera entrevista con recursos humanos: motivación, trayectoria, pretensiones de renta y disponibilidad.",
  conductual: "Haz preguntas conductuales sobre situaciones reales y evalúa si respondo con el método STAR.",
  tecnica: "Haz preguntas técnicas y casos prácticos propios del cargo.",
  dificil: "Haz preguntas difíciles: debilidades, brechas en mi currículum, por qué dejé mi último trabajo y presión.",
}

const LEVEL_PROMPT: Record<InterviewSetup["level"], string> = {
  inicial: "nivel inicial o junior",
  intermedio: "nivel intermedio",
  senior: "nivel senior",
}

/** Hora actual: solo se llama desde eventos (al empezar la entrevista), no al dibujar. */
const timestamp = () => Date.now()

/** Entrevista en curso: dónde empezó en el hilo, cuántas preguntas se acordaron y si ya se evaluó. */
type InterviewSession = { startIndex: number; setup: InterviewSetup | null; startedAt: number | null; finished: boolean }

const RegisterDialog = dynamic(() => import("@/components/auth/register-dialog"), { ssr: false })

interface InterviewCargo {
  slug: string
  name: string
}

type ReasoningLevel = "low" | "medium"
type SavedVersion = { id: string; revision: number; count: number }
type ChatProps = { cargos: InterviewCargo[]; regions?: Option[]; children: ReactNode; embeddedInApp?: boolean }
type OfferContext = { title: string; company?: string; skills: string[] }
type SendOpts = {
  interview?: InterviewCargo
  setup?: InterviewSetup
  display?: string
  base?: ChatMessage[]
  keepInput?: boolean
  offer?: OfferContext
}
type SueldoPayload = Parameters<ToolHandlers["onSueldo"]>[0]
/** Lo que la persona quiso hacer antes de tener cuenta: se ejecuta al ingresar. */
type Pending =
  | { kind: "message"; text: string; opts: SendOpts }
  | { kind: "aviso"; texto: string; label: string }
  | { kind: "sueldo"; payload: SueldoPayload }

const UNAVAILABLE = "El asistente no puede responder en este momento. Tu borrador sigue aquí."
const { chatMessageMaxChars, chatMaxTurns } = iaConfig.limits
const historyUrl = "/api/chat/history"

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
  regions = [],
  children,
  embeddedInApp = false,
  owner,
  profile,
}: ChatProps & { owner: string | null; profile: LocalProfile | null }) {
  const profileCargo = profile?.cargo
  const id = useId()
  const searchParams = useSearchParams()
  const router = useRouter()
  const { applications } = usePlatformStore()
  const platformRadar = usePlatformRadar()
  const signedIn = owner !== null

  const modoParam = searchParams.get("modo")
  const cargoParam = searchParams.get("cargo")
  const offerParam = searchParams.get("oferta")?.trim() || null
  const chatParam = searchParams.get("chat")
  const toolParam = searchParams.get("herramienta")

  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState("")
  const [busy, setBusy] = useState(false)
  const [streamingId, setStreamingId] = useState<string | null>(null)
  const [thinking, setThinking] = useState<{ id: string; label: string } | null>(null)
  const [showJump, setShowJump] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [authOpen, setAuthOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [saved, setSaved] = useState<SavedVersion | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [interviewCargo, setInterviewCargo] = useState<InterviewCargo | null>(null)
  const [interviewSession, setInterviewSession] = useState<InterviewSession | null>(null)
  const lastSetupRef = useRef<InterviewSetup>(DEFAULT_SETUP)
  const canDictate = useCanDictate()
  const dictation = useDictation((text) => {
    if (!text) return
    setInput((draft) => (draft + (draft && !/\s$/.test(draft) ? " " : "") + text).slice(0, chatMessageMaxChars))
  })
  const [toolState, setToolState] = useState<{ tool: ToolId; prefill?: ToolPrefill } | null | undefined>(undefined)
  const [offerOverride, setOfferOverride] = useState<OfferContext | null>(null)
  const [reasoning, setReasoning] = useState<ReasoningLevel>("low")
  const [dismissedOfferId, setDismissedOfferId] = useState<string | null>(null)
  const [pendingImportChats, setPendingImportChats] = useState<GuestChat[]>([])
  const [importingChats, setImportingChats] = useState(false)
  const workspaceRef = useRef<HTMLElement>(null)
  const helpRef = useRef<HTMLDialogElement>(null)
  const historyRef = useRef<HTMLDialogElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const authTriggerRef = useRef<HTMLElement | null>(null)
  const conversationRef = useRef<HTMLDivElement>(null)
  const composerRef = useRef<HTMLDivElement>(null)
  const followBottom = useRef(true)
  const requestRef = useRef<AbortController | null>(null)
  const newChatId = useRef<string | null>(null)
  const sentCount = useRef(0)
  const pendingRef = useRef<Pending | null>(null)

  const activeOfferSnapshot =
    offerParam && dismissedOfferId !== offerParam ? (applications[offerParam]?.snapshot ?? null) : null
  const preferredCargo =
    findCargo(cargos, cargoParam) ??
    findCargo(cargos, activeOfferSnapshot?.cargoSlug) ??
    findCargo(cargos, profileCargo)
  const urlTool: ToolId | null =
    modoParam === "entrevista" ? "entrevista" : TOOL_IDS.find((t) => t === toolParam) ?? null
  const activeTool =
    toolState === undefined
      ? urlTool && messages.length === 0 && !interviewCargo
        ? { tool: urlTool, prefill: undefined }
        : null
      : toolState
  const offerContext: OfferContext | null = activeOfferSnapshot
    ? {
        title: activeOfferSnapshot.title,
        company: activeOfferSnapshot.company || undefined,
        skills: activeOfferSnapshot.skills.slice(0, 16),
      }
    : offerOverride
  const savedOffers = Object.values(applications).map((a) => a.snapshot)

  useEffect(() => {
    const viewport = window.visualViewport
    const workspace = workspaceRef.current
    function fitKeyboard() {
      if (!viewport || !workspace) return
      const height = Math.floor(viewport.height)
      if (viewport.scale === 1 && height < window.innerHeight - 1) {
        const adjusted = embeddedInApp && window.innerWidth < 1024 ? Math.max(320, height) : height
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

  function showSavedChat(chat: SavedChat) {
    setMessages(chat.messages)
    setSaved(chat.revision === null ? null : { id: chat.id, revision: chat.revision, count: chat.messages.length })
    const savedCargo = cargos.find(({ slug }) => slug === chat.cargo) ?? null
    const evaluated = chat.messages.some((m) => m.card?.kind === "evaluacion")
    setInterviewCargo(evaluated ? null : savedCargo)
    setInterviewSession(savedCargo && !evaluated ? { startIndex: 0, setup: null, startedAt: null, finished: false } : null)
    setToolState(null)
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

  // Conversaciones que quedaron de antes en este navegador: se ofrecen para pasar a la cuenta.
  useEffect(() => {
    if (!signedIn) return
    let cancelled = false
    void exportAllGuestChats().then((chats) => {
      if (cancelled) return
      const valid = chats.filter((chat) => chat.messages.length >= 2)
      if (valid.length > 0) setPendingImportChats(valid)
    })
    return () => {
      cancelled = true
    }
  }, [signedIn])

  async function importGuestChatsToAccount() {
    if (!signedIn || importingChats || pendingImportChats.length === 0) return
    setImportingChats(true)
    try {
      await accountRequest<{ importedCount: number }>("/api/cuenta/importar-invitado", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Miapoyo-Account": owner ?? "" },
        body: JSON.stringify({
          consent: true,
          chats: pendingImportChats.map((c) => ({
            id: c.id,
            cargo: c.cargo,
            messages: c.messages,
          })),
        }),
      })
      clearGuestChats()
      setPendingImportChats([])
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos importar tus conversaciones anteriores.")
    } finally {
      setImportingChats(false)
    }
  }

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

  /** Sin cuenta, guarda lo que la persona quiso hacer y abre el registro; con cuenta, deja seguir. */
  function requireAccount(pending: Pending, trigger: HTMLElement | null) {
    if (signedIn) return true
    pendingRef.current = pending
    setError(null)
    openAuth(trigger)
    return false
  }

  function scrollToEnd() {
    followBottom.current = true
    requestAnimationFrame(() => {
      const conversation = conversationRef.current
      if (conversation) conversation.scrollTo({ top: conversation.scrollHeight, behavior: "smooth" })
    })
  }

  function openTool(tool: ToolId, prefill?: ToolPrefill) {
    setToolState({ tool, prefill })
    setError(null)
    track("chat_tool_use", { tool, step: "open" })
    scrollToEnd()
  }

  async function send(text: string, opts: SendOpts = {}) {
    const content = text.trim()
    if (!content || requestRef.current) return
    if (!requireAccount({ kind: "message", text: content, opts }, inputRef.current)) return
    const base = opts.base ?? messages
    if (base.length >= SAVED_MESSAGE_LIMIT) {
      setError("Llegaste al límite de esta conversación. Abre una nueva para seguir.")
      return
    }
    const controller = new AbortController()
    requestRef.current = controller
    const cargo = opts.interview ?? interviewCargo
    const answerId = crypto.randomUUID()
    const history: ChatMessage[] = [...base, { id: crypto.randomUUID(), role: "user", content, shown: opts.display }]
    const context = history.slice(-(chatMaxTurns * 2))
    if (context[0]?.role === "assistant") context.shift()
    if (base.length === 0) track("chat_start")
    if (opts.interview) track("interview_sim_start", { cargo: opts.interview.slug })
    sentCount.current += 1
    track("chat_message", { count: sentCount.current })
    followBottom.current = true
    setMessages([...history, { id: answerId, role: "assistant", content: "" }])
    const previousSession = interviewSession
    if (opts.interview) {
      setInterviewCargo(opts.interview)
      setInterviewSession({ startIndex: base.length, setup: opts.setup ?? null, startedAt: timestamp(), finished: false })
    } else if (!opts.keepInput) setInput("")
    if (dictation.listening) dictation.stop()
    setToolState(null)
    setError(null)
    setBusy(true)
    setStreamingId(answerId)

    let answer = ""
    let card: ChatCard | undefined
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
        setInterviewSession(previousSession)
        setToolState({ tool: "entrevista", prefill: { cargo: opts.interview.slug } })
      } else if (!opts.keepInput) {
        setInput((draft) => draft || content)
      }
    }

    try {
      const offer = opts.offer ?? offerContext ?? undefined
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(owner ? { "X-Miapoyo-Account": owner } : {}) },
        signal: controller.signal,
        body: JSON.stringify({
          messages: context.map(({ role, content }) => ({ role, content })),
          mode: cargo ? "interview" : "chat",
          cargo: cargo?.slug,
          reasoning,
          ...(offer ? { offerContext: offer } : {}),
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
          let event: { t?: string; v?: string; message?: string; card?: unknown } | null
          try {
            event = JSON.parse(line)
          } catch {
            continue
          }
          if (event?.t === "text" && event.v && !failed) {
            answer = (answer + event.v).slice(0, 12_000)
            const content = answer
            setMessages((current) => current.map((msg) => (msg.id === answerId ? { ...msg, content } : msg)))
          } else if (event?.t === "card") {
            const parsed = chatCardSchema.safeParse(event.card)
            if (parsed.success) {
              card = parsed.data
              const next = parsed.data
              setMessages((current) => current.map((msg) => (msg.id === answerId ? { ...msg, card: next } : msg)))
            }
          } else if (event?.t === "error") {
            fail(event.message ?? "No pude responder en este momento.")
          } else if (event?.t === "done") {
            completed = true
          }
        }
      }
      if (completed && !answer.trim() && card) {
        answer = "Te dejé la herramienta aquí abajo."
        const content = answer
        setMessages((current) => current.map((msg) => (msg.id === answerId ? { ...msg, content } : msg)))
      }
      if (!completed || !answer.trim()) {
        fail("No llegó una respuesta completa. Vuelve a intentarlo.")
      } else if (!failed && isCurrent() && saved) {
        const finalThread: ChatMessage[] = [
          ...history,
          { id: answerId, role: "assistant", content: answer, ...(card ? { card } : {}) },
        ]
        await persist(finalThread, cargo, saved, controller)
      }
    } catch {
      fail("No pude responder. Revisa tu conexión e inténtalo de nuevo.")
    } finally {
      if (isCurrent()) {
        requestRef.current = null
        setBusy(false)
        setStreamingId(null)
      }
    }
  }

  /** Herramientas que responden con una tarjeta: el aviso analizado o la oferta comparada. */
  async function runCardTool(options: {
    tool: "aviso" | "sueldo" | "empleos" | "entrevista"
    body: unknown
    userContent: string
    shown: string
    thinkingLabel: string
    restore: () => void
    onSuccess?: () => void
  }) {
    if (requestRef.current) return
    const controller = new AbortController()
    requestRef.current = controller
    const answerId = crypto.randomUUID()
    const history: ChatMessage[] = [
      ...messages,
      { id: crypto.randomUUID(), role: "user", content: options.userContent.slice(0, chatMessageMaxChars), shown: options.shown.slice(0, 200) },
    ]
    followBottom.current = true
    setMessages([...history, { id: answerId, role: "assistant", content: "" }])
    setToolState(null)
    setError(null)
    setBusy(true)
    setThinking({ id: answerId, label: options.thinkingLabel })
    track("chat_tool_use", { tool: options.tool, step: "submit" })
    const isCurrent = () => requestRef.current === controller && !controller.signal.aborted
    const undo = (message: string) => {
      setMessages(messages)
      setError(message)
      options.restore()
    }
    try {
      const response = await fetch(`/api/chat/herramientas/${options.tool}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Miapoyo-Account": owner ?? "" },
        body: JSON.stringify(options.body),
        signal: controller.signal,
      })
      const json = (await response.json().catch(() => null)) as { card?: unknown; content?: string; message?: string } | null
      if (!isCurrent()) return
      const card = chatCardSchema.safeParse(json?.card)
      if (!response.ok || !card.success || !json?.content) {
        if (response.status === 401) openAuth(null)
        undo(response.status === 503 ? UNAVAILABLE : json?.message ?? "No pude completar la herramienta. Vuelve a intentarlo.")
        return
      }
      const finalThread: ChatMessage[] = [
        ...history,
        { id: answerId, role: "assistant", content: json.content.slice(0, 12_000), card: card.data },
      ]
      setMessages(finalThread)
      options.onSuccess?.()
      if (saved) await persist(finalThread, options.tool === "entrevista" ? null : interviewCargo, saved, controller)
    } catch {
      if (isCurrent()) undo("No pude conectar. Revisa tu conexión e inténtalo de nuevo.")
    } finally {
      if (isCurrent()) {
        requestRef.current = null
        setBusy(false)
        setThinking(null)
      }
    }
  }

  function runAviso(texto: string, label: string) {
    if (!requireAccount({ kind: "aviso", texto, label }, null)) return
    void runCardTool({
      tool: "aviso",
      body: { texto },
      userContent: `Analiza este aviso de empleo frente a mi perfil: ${label}`,
      shown: `Analizar aviso · ${label}`,
      thinkingLabel: "Leyendo el aviso y cruzándolo con tu perfil…",
      restore: () => setToolState({ tool: "aviso", prefill: { texto } }),
    })
  }

  function runSueldo(payload: SueldoPayload) {
    if (!requireAccount({ kind: "sueldo", payload }, null)) return
    const cargoName = cargos.find((c) => c.slug === payload.cargo)?.name ?? payload.cargo
    const regionLabel = payload.region === "nacional" ? "Chile" : regions.find((r) => r.slug === payload.region)?.name ?? payload.region
    void runCardTool({
      tool: "sueldo",
      body: payload,
      userContent: `Me ofrecieron ${formatCLP(payload.monto)} líquidos como ${cargoName} en ${regionLabel}. ¿Cómo está frente al INE?`,
      shown: `¿Es buena una oferta de ${formatCLP(payload.monto)}? · ${cargoName}`,
      thinkingLabel: "Comparando con el rango del INE…",
      restore: () => setToolState({ tool: "sueldo", prefill: payload }),
    })
  }

  /** Busca ofertas del catálogo: no usa IA ni pide cuenta. */
  function runEmpleos(request: JobSearchRequest) {
    const regionLabel =
      request.region === "nacional" ? null : regions.find((r) => r.slug === request.region)?.name ?? request.region
    const modalityLabel = { presencial: "presencial", hibrido: "híbrida", remoto: "remota", "": null }[request.modalidad]
    const what = request.consulta ? ` de ${request.consulta}` : ""
    const detail = [regionLabel ?? "todo Chile", modalityLabel, request.sinExperiencia ? "sin experiencia" : null].filter(Boolean).join(", ")
    void runCardTool({
      tool: "empleos",
      body: {
        consulta: request.consulta,
        region: request.region === "nacional" ? null : request.region,
        modalidad: request.modalidad || null,
        sinExperiencia: request.sinExperiencia,
      },
      userContent: `Busca ofertas de empleo abiertas${what} (${detail}).`,
      shown: `Buscar empleos${what} · ${detail}`,
      thinkingLabel: "Revisando las ofertas abiertas…",
      restore: () =>
        setToolState({
          tool: "empleos",
          prefill: { consulta: request.consulta, region: request.region, modalidad: request.modalidad, sinExperiencia: request.sinExperiencia },
        }),
    })
  }

  /** Cierra la práctica con una evaluación de 1 a 7 por respuesta. */
  function finishInterview() {
    if (!interviewCargo || !interviewSession || requestRef.current) return
    const cargo = interviewCargo
    const transcript = messages
      .slice(interviewSession.startIndex)
      .filter((m) => m.content.trim() && !m.card)
      .map(({ role, content }) => ({ role, content: content.slice(0, 12_000) }))
      .slice(-40)
    track("interview_sim_finish", { cargo: cargo.slug })
    void runCardTool({
      tool: "entrevista",
      body: { cargo: cargo.slug, messages: transcript },
      userContent: `Terminé la práctica de entrevista para ${cargo.name}. Evalúa mis respuestas.`,
      shown: "Terminar y evaluar",
      thinkingLabel: "Revisando tus respuestas y poniendo nota…",
      restore: () => {},
      onSuccess: () => {
        setInterviewCargo(null)
        setInterviewSession(null)
      },
    })
  }

  const onSignedIn = useEffectEvent(() => {
    const pending = pendingRef.current
    if (!pending) return
    pendingRef.current = null
    if (pending.kind === "message") void send(pending.text, pending.opts)
    else if (pending.kind === "aviso") runAviso(pending.texto, pending.label)
    else runSueldo(pending.payload)
  })

  useEffect(() => {
    if (signedIn) onSignedIn()
  }, [signedIn])

  /** Corta la respuesta que está llegando y deja lo que ya se escribió. */
  function stop() {
    requestRef.current?.abort()
    requestRef.current = null
    setBusy(false)
    setStreamingId(null)
    setMessages((current) => current.filter((m) => m.role !== "assistant" || m.content.trim()))
    inputRef.current?.focus({ preventScroll: true })
  }

  /** Vuelve a pedir la última respuesta con la misma pregunta. */
  function regenerate() {
    const lastUser = messages.findLastIndex((m) => m.role === "user")
    if (lastUser < 0 || requestRef.current) return
    const question = messages[lastUser]
    void send(question.content, { base: messages.slice(0, lastUser), display: question.shown, keepInput: true })
  }

  function jumpToBottom() {
    const conversation = conversationRef.current
    if (!conversation) return
    followBottom.current = true
    conversation.scrollTo({ top: conversation.scrollHeight, behavior: "smooth" })
  }

  function reset() {
    requestRef.current?.abort()
    requestRef.current = null
    pendingRef.current = null
    sentCount.current = 0
    newChatId.current = null
    followBottom.current = true
    setMessages([])
    setInput("")
    setInterviewCargo(null)
    setInterviewSession(null)
    setToolState(null)
    setOfferOverride(null)
    if (dictation.listening) dictation.stop()
    setError(null)
    setBusy(false)
    setStreamingId(null)
    setThinking(null)
    setShowJump(false)
    setSaved(null)
    setSaveError(null)
    setDismissedOfferId(offerParam)
    const url = new URL(window.location.href)
    let changed = false
    for (const key of ["chat", "modo", "cargo", "oferta", "herramienta"]) {
      if (url.searchParams.has(key)) {
        url.searchParams.delete(key)
        changed = true
      }
    }
    if (changed) window.history.replaceState(null, "", url)
    inputRef.current?.focus({ preventScroll: true })
  }

  function startInterview(slug: string, setup: InterviewSetup = DEFAULT_SETUP, offer?: OfferContext) {
    const cargo = cargos.find((c) => c.slug === slug)
    if (!cargo) return
    lastSetupRef.current = setup
    const company = (offer ?? offerContext)?.company?.trim()
    const prompt = [
      `Quiero practicar una entrevista de trabajo para el cargo de ${cargo.name}${company ? ` en ${company}` : ""}, ${LEVEL_PROMPT[setup.level]}.`,
      FOCUS_PROMPT[setup.focus],
      `Serán ${setup.length} preguntas, una a la vez. Después de cada respuesta dame una retroalimentación breve y sigue. Hazme la primera pregunta.`,
    ].join(" ")
    void send(prompt.slice(0, chatMessageMaxChars), {
      interview: cargo,
      setup,
      display: `Entrevista · ${cargo.name}${company ? ` (${company})` : ""} · ${setup.length} preguntas`,
      offer,
    })
  }

  function practiceOffer(data: OfferAnalysis) {
    const offer: OfferContext = {
      title: data.titulo.slice(0, 180),
      company: data.empresa ? data.empresa.slice(0, 160) : undefined,
      skills: data.requisitos.map((r) => r.texto.slice(0, 70)).slice(0, 16),
    }
    setOfferOverride(offer)
    const slug = data.sueldo?.cargoSlug
    if (slug && cargos.some((c) => c.slug === slug)) startInterview(slug, DEFAULT_SETUP, offer)
    else openTool("entrevista")
  }

  function rehearseNegotiation(data: SalaryCheck) {
    void send(
      `Quiero ensayar la negociación de sueldo. Me ofrecieron ${formatCLP(data.monto)} líquidos como ${data.rango.cargo} en ${data.rango.alcance}. Haz el papel de la persona de recursos humanos: parte con la oferta, responde a mis argumentos con objeciones realistas y, después de cada respuesta mía, dame una retroalimentación breve.`,
      { display: `Ensayar negociación · ${formatCLP(data.monto)}` },
    )
  }

  const toolHandlers: ToolHandlers = {
    onAviso: runAviso,
    onSueldo: runSueldo,
    onCarta: (prompt, display) => void send(prompt, { display, keepInput: true }),
    onEntrevista: (slug, setup) => startInterview(slug, setup),
    onEmpleos: runEmpleos,
  }

  /** «Mis mejores ofertas»: elige del radar ya calculado, sin llamar al modelo, y deja la tarjeta en el chat. */
  function runBestOffers() {
    if (!platformRadar || requestRef.current || busy) return
    if (!platformRadar.ready) {
      setError("Estamos cargando las ofertas del radar. Prueba de nuevo en unos segundos.")
      return
    }
    const data = pickBestOffers(platformRadar.matches, platformRadar.reviewed)
    const question: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: "Búscame las ofertas de empleo que mejor calzan con mi perfil.",
      shown: "Busca mis mejores ofertas",
    }
    const answer: ChatMessage = {
      id: crypto.randomUUID(),
      role: "assistant",
      content: bestOffersSummary(data).slice(0, 12_000),
      card: { kind: "ofertas", data },
    }
    followBottom.current = true
    setToolState(null)
    setError(null)
    setMessages((current) => [...current, question, answer])
    track("chat_tool_use", { tool: "ofertas", step: "submit" })
    scrollToEnd()
  }

  function offerFromBest(item: BestOfferItem): OfferContext {
    return { title: item.titulo, company: item.empresa, skills: item.habilidades.slice(0, 16) }
  }

  function improveApplication(item: BestOfferItem) {
    const offer = offerFromBest(item)
    setOfferOverride(offer)
    const prompt = [
      `Quiero postular a «${item.titulo}» en ${item.empresa} (${item.lugar}). Mi calce con el aviso es ${item.calce}%.`,
      item.tienes.length ? `Ya tengo: ${item.tienes.join(", ")}.` : "",
      item.faltan.length ? `Me falta: ${item.faltan.join(", ")}.` : "",
      "Dame un plan concreto para mejorar mi postulación: qué destacar en mi currículum y en el mensaje a la empresa, cómo cubrir lo que me falta y qué preparar para la entrevista.",
    ]
      .filter(Boolean)
      .join(" ")
      .slice(0, chatMessageMaxChars)
    void send(prompt, { display: `¿Cómo mejoro mi postulación a ${item.empresa}?`.slice(0, 200), offer })
  }

  function practiceBestOffer(item: BestOfferItem) {
    const offer = offerFromBest(item)
    setOfferOverride(offer)
    if (item.cargoSlug && cargos.some((c) => c.slug === item.cargoSlug)) startInterview(item.cargoSlug, DEFAULT_SETUP, offer)
    else openTool("entrevista")
  }

  function practiceJob(item: JobResult) {
    const offer: OfferContext = { title: item.titulo, company: item.empresa, skills: item.habilidades.slice(0, 16) }
    setOfferOverride(offer)
    if (item.cargoSlug && cargos.some((c) => c.slug === item.cargoSlug)) startInterview(item.cargoSlug, DEFAULT_SETUP, offer)
    else openTool("entrevista")
  }

  function startStarter(id: StarterId) {
    if (id === "ofertas") runBestOffers()
    else openTool(id)
  }

  function renderCard(msg: ChatMessage, isLast: boolean) {
    const card = msg.card
    if (!card) return null
    if (card.kind === "aviso") {
      return (
        <OfferAnalysisCard
          data={card.data}
          busy={busy}
          onPractice={() => practiceOffer(card.data)}
          onLetter={() => openTool("carta", { puesto: card.data.titulo, empresa: card.data.empresa })}
        />
      )
    }
    if (card.kind === "sueldo") {
      return <SalaryCheckCard data={card.data} busy={busy} onRehearse={() => rehearseNegotiation(card.data)} />
    }
    if (card.kind === "ofertas") {
      return (
        <BestOffersCard
          data={card.data}
          busy={busy}
          onImprove={improveApplication}
          onInterview={practiceBestOffer}
          onLetter={(item) => openTool("carta", { puesto: item.titulo, empresa: item.empresa })}
        />
      )
    }
    if (card.kind === "empleos") {
      return (
        <JobSearchCard
          data={card.data}
          busy={busy}
          canInterview={(item) => Boolean(item.cargoSlug && cargos.some((c) => c.slug === item.cargoSlug))}
          onInterview={practiceJob}
          onLetter={(item) => openTool("carta", { puesto: item.titulo, empresa: item.empresa })}
          onRefine={() => openTool("empleos", { consulta: card.data.consulta, sinExperiencia: card.data.sinExperiencia })}
        />
      )
    }
    if (card.kind === "evaluacion") {
      const retryCargo = cargos.find((c) => c.name === card.data.cargo)
      return (
        <InterviewReportCard
          data={card.data}
          busy={busy}
          onRetry={() => (retryCargo ? startInterview(retryCargo.slug, lastSetupRef.current) : openTool("entrevista"))}
          onAnother={() => openTool("entrevista", retryCargo ? { cargo: retryCargo.slug } : undefined)}
        />
      )
    }
    return <ToolLauncherCard tool={card.tool} disabled={busy || (isLast && activeTool?.tool === card.tool)} onOpen={() => openTool(card.tool)} />
  }

  const interviewStats = (() => {
    if (!interviewSession) return { asked: 0, answered: 0, lastQuestion: "" }
    const thread = messages.slice(interviewSession.startIndex)
    const questions = thread.filter((m) => m.role === "assistant" && m.content.trim() && !m.card)
    const answered = Math.max(0, thread.filter((m) => m.role === "user").length - 1)
    const last = questions.at(-1)
    return { asked: questions.length, answered, lastQuestion: last && last.id !== streamingId ? questionFrom(last.content) : "" }
  })()

  const empty = messages.length === 0
  const floatingComposer = embeddedInApp && !(empty && !activeTool)

  // La conversación deja libre abajo el alto de la caja flotante, que crece con el texto o los avisos.
  useEffect(() => {
    const composer = composerRef.current
    const conversation = conversationRef.current
    if (!floatingComposer || !composer || !conversation) return
    const publish = () => conversation.style.setProperty("--composer-h", `${Math.ceil(composer.getBoundingClientRect().height)}px`)
    publish()
    const observer = new ResizeObserver(publish)
    observer.observe(composer)
    return () => {
      observer.disconnect()
      conversation.style.removeProperty("--composer-h")
    }
  }, [floatingComposer])
  const isSaved = saved !== null && saved.count === messages.length
  const iconButton =
    "inline-flex size-10 shrink-0 items-center justify-center rounded-full text-foreground/70 transition-colors hover:bg-black/[0.05] hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
  const floatPill =
    "inline-flex h-10 items-center justify-center gap-2 rounded-full bg-white px-4 text-sm font-medium text-foreground shadow-[inset_0_0_0_1px_rgb(0_0_0/0.09)] transition-colors hover:bg-[#f6f6f5]"
  const floatIcon =
    "inline-flex size-10 items-center justify-center rounded-full bg-white text-foreground/75 shadow-[inset_0_0_0_1px_rgb(0_0_0/0.09)] transition-colors hover:bg-[#f6f6f5] hover:text-foreground disabled:pointer-events-none disabled:opacity-40"

  // Vuelve a la página anterior de la plataforma; si se entró directo, al resumen (o a empleos sin cuenta).
  function goBack() {
    if (window.history.length > 1) router.back()
    else router.push(profile ? "/app" : "/app/empleos")
  }

  const chip =
    "inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-[0.8125rem] font-medium transition-colors disabled:opacity-50"

  const toolPanel = activeTool && (
    <ToolPanel
      key={activeTool.tool}
      tool={activeTool.tool}
      prefill={activeTool.prefill}
      cargos={cargos}
      regions={regions}
      defaults={{ cargo: preferredCargo?.slug, cargoName: preferredCargo?.name, region: profile?.region }}
      savedOffers={savedOffers}
      interviewContext={offerContext ? `${offerContext.title}${offerContext.company ? ` · ${offerContext.company}` : ""}` : undefined}
      headingAs={empty && !embeddedInApp ? "h1" : "h2"}
      busy={busy}
      onClose={() => {
        setToolState(null)
        inputRef.current?.focus({ preventScroll: true })
      }}
      handlers={toolHandlers}
    />
  )

  return (
    <section
      ref={workspaceRef}
      data-assistant-workspace={embeddedInApp ? undefined : ""}
      aria-label="Chat de orientación laboral"
      className={cn(
        "grid w-full overflow-hidden bg-background",
        embeddedInApp
          ? "h-[var(--assistant-height,100dvh)] min-h-dvh grid-cols-1 lg:h-full lg:min-h-0 lg:flex-1 lg:grid-cols-[auto_minmax(0,1fr)]"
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
      {embeddedInApp && (
        <AppAssistantSidebar
          tools={platformRadar ? ["ofertas", ...MENU_TOOLS] : MENU_TOOLS}
          signedIn={signedIn}
          busy={busy}
          onBack={goBack}
          onNewConversation={reset}
          onTool={startStarter}
          onHistory={openHistory}
          onHelp={() => helpRef.current?.showModal()}
        />
      )}

      <div
        className={cn(
          "relative grid min-h-0 min-w-0 grid-rows-[auto_minmax(0,1fr)_auto]",
          empty && !activeTool && "lg:grid-rows-[auto_minmax(0,1fr)_auto_minmax(0,1fr)]",
          "col-start-1 row-start-1 lg:col-start-2",
        )}
      >
        {embeddedInApp && (
          // Controles flotantes sobre el chat: en el teléfono, volver y nueva conversación; en escritorio esos viven en la barra lateral.
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center gap-2 bg-gradient-to-b from-background from-50% to-transparent px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-6 sm:px-5 lg:pt-4">
            <h1 className="sr-only">Asistente</h1>
            <button type="button" onClick={goBack} className={cn(floatPill, "pointer-events-auto max-sm:w-10 max-sm:px-0 lg:hidden")}>
              <ArrowLeftIcon className="size-4" aria-hidden="true" />
              <span className="max-sm:sr-only">Volver</span>
            </button>
            <div className="flex min-w-0 flex-1 justify-center">
              {interviewCargo && (
                <span className="pointer-events-auto inline-flex h-10 min-w-0 items-center gap-2 rounded-full bg-[#f2e9fc] px-4 text-xs font-medium text-[#5b1a9c]">
                  <MessagesSquareIcon className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    <span className="max-sm:sr-only">Entrevista · </span>
                    {interviewCargo.name}
                  </span>
                </span>
              )}
            </div>
            <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
              {signedIn && messages.length > 1 && (
                <button
                  type="button"
                  onClick={() => void saveCurrent()}
                  disabled={busy || isSaved}
                  aria-label={isSaved ? "Conversación guardada" : saved ? "Guardar cambios" : "Guardar conversación"}
                  title={isSaved ? "Guardada" : saved ? "Guardar cambios" : "Guardar conversación"}
                  className={cn(floatIcon, isSaved && "disabled:opacity-100")}
                >
                  {isSaved ? (
                    <BookmarkCheckIcon className="size-[1.125rem]" aria-hidden="true" />
                  ) : (
                    <BookmarkIcon className="size-[1.125rem]" aria-hidden="true" />
                  )}
                </button>
              )}
              {signedIn && (
                <button type="button" onClick={openHistory} aria-label="Historial" title="Historial" className={cn(floatIcon, "lg:hidden")}>
                  <HistoryIcon className="size-[1.125rem]" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={reset}
                title="Nueva conversación"
                className={cn(
                  floatPill,
                  "bg-[var(--app-ink,#0e1d1b)] text-white shadow-none hover:bg-[var(--app-ink,#0e1d1b)] hover:opacity-90 max-sm:w-10 max-sm:px-0 lg:hidden",
                )}
              >
                <SquarePenIcon className="size-4" aria-hidden="true" />
                <span className="max-sm:sr-only">Nueva conversación</span>
              </button>
            </div>
          </div>
        )}

        {/* Barra superior mínima del asistente público: título y acciones en iconos */}
        {!embeddedInApp && (
        <div
          className={cn(
            "row-start-1 flex min-h-14 items-center gap-1 px-2 pt-[env(safe-area-inset-top)] sm:px-4",
            embeddedInApp
              ? "pr-16 pl-4 sm:pr-16 sm:pl-5 lg:h-14 lg:min-h-0 lg:border-b lg:border-black/[0.07] lg:px-6"
              : interviewCargo || (signedIn && messages.length > 1)
                ? "lg:px-6"
                : "lg:hidden",
          )}
        >
          {/* En el teléfono no hay menú inferior dentro del chat: la flecha lleva de vuelta */}
          <Link
            href={embeddedInApp ? "/app" : "/"}
            aria-label={embeddedInApp ? "Volver al resumen" : "Volver al inicio"}
            title={embeddedInApp ? "Volver al resumen" : "Volver al inicio"}
            className={cn(iconButton, "-ml-2 lg:hidden")}
          >
            <ArrowLeftIcon className="size-5" aria-hidden="true" />
          </Link>
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <p
              className={cn(
                "truncate text-[1.0625rem] font-semibold tracking-tight text-foreground",
                embeddedInApp && "lg:text-sm",
                interviewCargo && "max-sm:sr-only",
              )}
            >
              {embeddedInApp ? "Asistente" : "Asistente laboral"}
            </p>
            {interviewCargo && (
              <span className="inline-flex h-8 min-w-0 items-center gap-1.5 rounded-full border border-black/10 bg-white px-3 text-xs font-medium text-foreground">
                <MessagesSquareIcon className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  <span className="max-sm:sr-only">Entrevista · </span>
                  {interviewCargo.name}
                </span>
              </span>
            )}
          </div>
          <div className="flex shrink-0 items-center">
            {signedIn && messages.length > 1 && (
              <button
                type="button"
                onClick={() => void saveCurrent()}
                disabled={busy || isSaved}
                aria-label={isSaved ? "Conversación guardada" : saved ? "Guardar cambios" : "Guardar conversación"}
                title={isSaved ? "Guardada" : saved ? "Guardar cambios" : "Guardar conversación"}
                className={cn(iconButton, isSaved && "disabled:opacity-100")}
              >
                {isSaved ? (
                  <BookmarkCheckIcon className="size-[1.125rem]" aria-hidden="true" />
                ) : (
                  <BookmarkIcon className="size-[1.125rem]" aria-hidden="true" />
                )}
              </button>
            )}
            <span role="status" className="sr-only">
              {isSaved ? "Conversación guardada" : ""}
            </span>
            {signedIn && (
              <button
                type="button"
                onClick={openHistory}
                aria-label="Historial"
                title="Historial"
                className={cn(iconButton, !embeddedInApp && "lg:hidden")}
              >
                <HistoryIcon className="size-[1.125rem]" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={() => helpRef.current?.showModal()}
              aria-label="Cómo funciona"
              title="Cómo funciona"
              className={cn(iconButton, !embeddedInApp && "lg:hidden", interviewCargo && "max-sm:hidden")}
            >
              <CircleHelpIcon className="size-[1.125rem]" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={reset}
              aria-label="Nueva conversación"
              title="Nueva conversación"
              className={cn(iconButton, !embeddedInApp && "lg:hidden")}
            >
              <SquarePenIcon className="size-[1.125rem]" aria-hidden="true" />
            </button>
            {!embeddedInApp && !signedIn && (
              <button
                type="button"
                onClick={(event) => openAuth(event.currentTarget)}
                className="ml-1 inline-flex h-9 items-center rounded-full bg-foreground px-3.5 text-[0.8125rem] font-semibold text-background lg:hidden"
              >
                Ingresar
              </button>
            )}
          </div>
        </div>
        )}

        <div
          ref={conversationRef}
          onScroll={(event) => {
            const panel = event.currentTarget
            const distance = panel.scrollHeight - panel.scrollTop - panel.clientHeight
            followBottom.current = distance < 75
            setShowJump(distance > 240)
          }}
          className={cn(
            "row-start-2 min-h-0 overflow-y-auto overscroll-y-contain",
            empty && "flex flex-col",
            embeddedInApp && "pt-16 lg:pt-[4.5rem]",
            floatingComposer && "pb-[var(--composer-h,9rem)]",
          )}
        >
          {signedIn && pendingImportChats.length > 0 && (
            <div className="mx-auto w-full max-w-3xl px-4 pt-3 sm:px-6">
              <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-black/10 bg-white px-4 py-3 text-sm">
                <p className="min-w-0 flex-1 text-foreground">
                  Tienes {pendingImportChats.length}{" "}
                  {pendingImportChats.length === 1 ? "conversación guardada" : "conversaciones guardadas"} en este navegador.
                  ¿Las pasamos a tu cuenta?
                </p>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    size="sm"
                    disabled={importingChats}
                    onClick={() => void importGuestChatsToAccount()}
                    className="h-9 rounded-full px-4"
                  >
                    {importingChats ? "Importando…" : "Importar"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={importingChats}
                    onClick={() => {
                      clearGuestChats()
                      setPendingImportChats([])
                    }}
                    className="h-9 rounded-full px-3 text-muted-foreground"
                  >
                    Descartar
                  </Button>
                </div>
              </div>
            </div>
          )}

          {activeOfferSnapshot && (
            <div className="mx-auto w-full max-w-3xl px-4 pt-3 sm:px-6">
              <div className="flex items-center gap-3 rounded-2xl border border-black/10 bg-white py-3 pr-2 pl-3.5 text-sm">
                <span className="tile size-10">
                  <BriefcaseBusinessIcon className="size-[1.125rem]" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-muted-foreground">Practicando para este aviso</p>
                  <p className="truncate font-semibold">
                    {activeOfferSnapshot.title}
                    {activeOfferSnapshot.company ? ` · ${activeOfferSnapshot.company}` : ""}
                  </p>
                  {activeOfferSnapshot.skills.length > 0 && (
                    <p className="truncate text-xs text-muted-foreground">
                      {activeOfferSnapshot.skills.slice(0, 5).join(" · ")}
                      {activeOfferSnapshot.skills.length > 5 ? ` · +${activeOfferSnapshot.skills.length - 5}` : ""}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setDismissedOfferId(offerParam)}
                  aria-label="Quitar referencia de aviso"
                  className={iconButton}
                >
                  <XIcon className="size-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {empty ? (
            activeTool ? (
              <div className="mx-auto mt-auto w-full max-w-3xl px-3 pt-4 pb-4 sm:px-6">{toolPanel}</div>
            ) : (
              <ChatWelcome
                onTool={startStarter}
                onPrompt={(text) => void send(text)}
                cargoName={preferredCargo?.name}
                withOffers={platformRadar !== null}
                embeddedInApp={embeddedInApp}
                signedIn={signedIn}
                firstName={profile?.name?.trim().split(/\s+/)[0]}
              />
            )
          ) : (
            <div className="mx-auto w-full max-w-3xl px-4 pt-4 pb-10 sm:px-6 sm:pt-6">
              {!embeddedInApp && <h1 className="sr-only">Asistente de carrera con IA</h1>}
              <div role="log" aria-label="Conversación" aria-busy={busy} className="space-y-7 sm:space-y-9">
                {messages.map((msg, index) => {
                  const isLast = index === messages.length - 1
                  return msg.role === "user" ? (
                    <UserMessage key={msg.id} text={msg.shown ?? msg.content} />
                  ) : (
                    <AssistantMessage
                      key={msg.id}
                      content={msg.content}
                      streaming={msg.id === streamingId}
                      deep={reasoning === "medium"}
                      isLast={isLast}
                      canRegenerate={!busy}
                      onRegenerate={!msg.card || msg.card.kind === "herramienta" ? regenerate : undefined}
                      card={renderCard(msg, isLast)}
                      cardReplacesText={
                        msg.card?.kind === "aviso" ||
                        msg.card?.kind === "sueldo" ||
                        msg.card?.kind === "ofertas" ||
                        msg.card?.kind === "evaluacion" ||
                        (msg.card?.kind === "empleos" && msg.content === jobSearchMarkdown(msg.card.data))
                      }
                      thinkingLabel={thinking?.id === msg.id ? thinking.label : undefined}
                    />
                  )
                })}
              </div>
              {toolPanel && <div className="-mx-1 mt-7 sm:mx-0 sm:mt-9">{toolPanel}</div>}
            </div>
          )}
        </div>

        {/* En la plataforma, con conversación, la caja de texto flota sobre el chat en vez de ocupar una franja */}
        <div
          ref={composerRef}
          className={cn(
            "row-start-3",
            floatingComposer &&
              "pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-background from-65% to-transparent pt-14",
          )}
        >
        <div
          className={cn(
            "relative mx-auto w-full max-w-3xl px-3 pt-1.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 lg:pb-[max(1rem,env(safe-area-inset-bottom))]",
            floatingComposer && "pointer-events-auto",
          )}
        >
          {showJump && !empty && (
            <button
              type="button"
              onClick={jumpToBottom}
              aria-label="Ir al último mensaje"
              className="absolute -top-11 left-1/2 z-10 grid size-9 -translate-x-1/2 place-items-center rounded-full border border-black/10 bg-white text-foreground shadow-[0_6px_16px_-8px_rgb(0_0_0/0.35)] transition-colors hover:bg-[#f7f7f6]"
            >
              <ArrowDownIcon className="size-4" aria-hidden="true" />
            </button>
          )}

          {dictation.error && !error && (
            <p role="alert" className="mb-2 flex items-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-sm text-foreground shadow-[inset_0_0_0_1px_rgb(0_0_0/0.1)]">
              <CircleAlertIcon className="size-4 shrink-0 text-foreground/60" aria-hidden="true" />
              <span className="min-w-0 flex-1">{dictation.error}</span>
              <button type="button" onClick={dictation.clearError} aria-label="Cerrar aviso" className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-black/[0.05]">
                <XIcon className="size-4" aria-hidden="true" />
              </button>
            </p>
          )}

          {(error || saveError) && (
            <div
              role="alert"
              className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-black/10 bg-white py-2.5 pr-2 pl-4 text-sm text-foreground"
            >
              <CircleAlertIcon className="size-4 shrink-0 text-foreground/60" aria-hidden="true" />
              <p className="min-w-0 flex-1">{error ?? saveError}</p>
              {!error && saveError && saved && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => void saveCurrent(true)}
                  className="h-9 shrink-0 rounded-full px-4"
                >
                  Guardar una copia
                </Button>
              )}
              <button
                type="button"
                onClick={() => {
                  setError(null)
                  setSaveError(null)
                }}
                aria-label="Cerrar aviso"
                className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-black/[0.05] hover:text-foreground"
              >
                <XIcon className="size-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {interviewCargo && interviewSession && (
            <InterviewDock
              cargo={interviewCargo.name}
              total={interviewSession.setup?.length ?? null}
              asked={interviewStats.asked}
              answered={interviewStats.answered}
              startedAt={interviewSession.startedAt}
              lastQuestion={interviewStats.lastQuestion}
              busy={busy}
              finished={interviewSession.finished}
              onFinish={finishInterview}
            />
          )}

          {dictation.listening && (
            <p aria-live="polite" className="mb-2 flex items-center gap-2 rounded-2xl bg-[#fff1f3] px-4 py-2.5 text-[0.8125rem] text-[#b4233a]">
              <span className="size-2 shrink-0 animate-pulse rounded-full bg-[#d12a43] motion-reduce:animate-none" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate">{dictation.interim ? `«${dictation.interim}»` : "Te escucho… habla con calma."}</span>
            </p>
          )}

          {!signedIn && (
            <p className="mb-2 text-center text-xs text-muted-foreground">
              Escribe lo que quieras: al enviar te pedimos una cuenta gratuita.{" "}
              <button
                type="button"
                onClick={(event) => openAuth(event.currentTarget)}
                className="font-medium text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground"
              >
                Crear cuenta
              </button>
            </p>
          )}

          <form
            onSubmit={(event) => {
              event.preventDefault()
              void send(input)
            }}
            className="rounded-[1.75rem] border border-black/[0.12] bg-white shadow-[0_1px_2px_rgb(0_0_0/0.04),0_14px_36px_-22px_rgb(0_0_0/0.4)] transition-[border-color] focus-within:border-black/30"
          >
            <Label htmlFor={`${id}-msg`} className="sr-only">
              Tu mensaje
            </Label>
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
              placeholder={interviewCargo ? (canDictate ? "Escribe o dicta tu respuesta…" : "Escribe tu respuesta…") : "Pregunta lo que quieras"}
              className="field-sizing-content block max-h-[min(12rem,35dvh)] min-h-[3.25rem] w-full resize-none bg-transparent px-4 pt-3.5 pb-1.5 text-base leading-6 outline-none placeholder:text-muted-foreground focus-visible:outline-none sm:px-5"
            />
            <div className="flex items-center gap-1.5 px-2.5 pb-2.5 sm:px-3">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    disabled={busy}
                    className={cn(chip, "border-black/10 text-foreground/75 hover:border-black/25 hover:text-foreground data-[state=open]:border-foreground data-[state=open]:text-foreground")}
                  >
                    <LayoutGridIcon className="size-4" aria-hidden="true" />
                    Herramientas
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="start"
                  side="top"
                  sideOffset={10}
                  className="w-[min(24rem,calc(100vw-1.5rem))] rounded-[1.5rem] border border-black/[0.08] bg-white p-2 shadow-[0_1px_2px_rgb(16_24_40/0.05),0_28px_60px_-28px_rgb(16_24_40/0.45)] ring-0"
                >
                  {platformRadar && (
                    <DropdownMenuItem
                      onSelect={runBestOffers}
                      className="mb-2 items-center gap-3 rounded-[1.125rem] bg-[#0e1d1b] p-3 text-white focus:bg-[#0e1d1b]/90 focus:text-white data-[highlighted]:bg-[#0e1d1b]/90 data-[highlighted]:text-white"
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white/12 text-[#ff8a9b]">
                        <SparklesIcon className="size-[1.125rem]" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold">{STARTER_META.ofertas.title}</span>
                        <span className="block text-xs leading-snug text-white/65">Las que mejor calzan contigo, con ayuda para postular</span>
                      </span>
                      <ArrowRightIcon className="size-4 shrink-0 text-white/60" aria-hidden="true" />
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuLabel className="px-2 pt-1 pb-1.5 text-[0.6875rem] font-medium tracking-wide text-muted-foreground uppercase">
                    Herramientas
                  </DropdownMenuLabel>
                  <div className="grid grid-cols-2 gap-1.5">
                    {MENU_TOOLS.map((tool) => {
                      const { title, detail, icon: Icon, tint, ink } = STARTER_META[tool]
                      return (
                        <DropdownMenuItem
                          key={tool}
                          onSelect={() => openTool(tool)}
                          className="flex-col items-start gap-0 rounded-[1.125rem] border border-black/[0.06] p-3 focus:bg-[#f6f6f5] data-[highlighted]:bg-[#f6f6f5]"
                        >
                          <span className="grid size-9 place-items-center rounded-full" style={{ background: tint, color: ink }}>
                            <Icon className="size-4" aria-hidden="true" />
                          </span>
                          <span className="mt-2.5 block text-[0.8125rem] leading-tight font-semibold text-foreground">{title}</span>
                          <span className="mt-1 line-clamp-2 block text-[0.6875rem] leading-snug text-muted-foreground">{detail}</span>
                        </DropdownMenuItem>
                      )
                    })}
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>
              <button
                type="button"
                aria-pressed={reasoning === "medium"}
                disabled={busy}
                onClick={() => setReasoning((level) => (level === "medium" ? "low" : "medium"))}
                title="Respuestas más completas. Tarda un poco más."
                className={cn(
                  chip,
                  reasoning === "medium"
                    ? "border-primary text-primary"
                    : "border-black/10 text-foreground/75 hover:border-black/25 hover:text-foreground",
                )}
              >
                <LightbulbIcon className="size-4" aria-hidden="true" />
                A fondo
              </button>
              <div className="ml-auto flex items-center gap-2">
                {input.length > chatMessageMaxChars * 0.8 && (
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {input.length}/{chatMessageMaxChars}
                  </span>
                )}
                {canDictate && !streamingId && (
                  <MicButton
                    listening={dictation.listening}
                    disabled={busy && !dictation.listening}
                    onToggle={() => (dictation.listening ? dictation.stop() : dictation.start())}
                  />
                )}
                {streamingId ? (
                  <button
                    type="button"
                    onClick={stop}
                    aria-label="Detener respuesta"
                    title="Detener"
                    className="grid size-9 place-items-center rounded-full bg-foreground text-background transition-colors hover:bg-foreground/85"
                  >
                    <SquareIcon className="size-3.5 fill-current" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={busy || !input.trim()}
                    aria-label="Enviar mensaje"
                    className="grid size-9 place-items-center rounded-full bg-primary text-primary-foreground transition-colors hover:bg-primary/90 disabled:bg-black/[0.08] disabled:text-black/30"
                  >
                    <ArrowUpIcon className="size-[1.125rem]" strokeWidth={2.25} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </form>
          <p className={cn("mt-2 hidden text-center text-[0.6875rem] leading-relaxed text-muted-foreground sm:block", empty && !activeTool && "lg:hidden")}>
            {embeddedInApp && profile ? (
              <>
                Responde con{" "}
                <Link href="/app/perfil" className="underline underline-offset-2 hover:text-foreground">
                  tu perfil ({completedLevelsCount(profile)}/4)
                </Link>
                .{" "}
              </>
            ) : null}
            Puede equivocarse: revisa cada cifra en la fuente que la acompaña.
            {embeddedInApp && (
              <>
                {" "}
                <button
                  type="button"
                  onClick={() => helpRef.current?.showModal()}
                  className="underline underline-offset-2 hover:text-foreground"
                >
                  Cómo funciona
                </button>
              </>
            )}
          </p>
        </div>
        </div>

        {empty && !activeTool && (
          <div className="row-start-4 hidden px-6 pt-4 lg:block">
            {embeddedInApp ? (
              <WelcomeToolCards
                onTool={startStarter}
                onPrompt={(text) => void send(text)}
                cargoName={preferredCargo?.name}
                withOffers={platformRadar !== null}
                onHelp={() => helpRef.current?.showModal()}
                className="mx-auto max-w-3xl"
              />
            ) : (
              <WelcomeStarters onTool={openTool} onPrompt={(text) => void send(text)} className="mx-auto max-w-3xl" />
            )}
          </div>
        )}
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
