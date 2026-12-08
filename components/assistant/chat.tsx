"use client"

import {
  ArrowDownIcon, ArrowLeftIcon, ArrowUpIcon, BookmarkCheckIcon, BookmarkIcon, BriefcaseBusinessIcon,
  CircleAlertIcon, CircleHelpIcon, HistoryIcon, LayoutGridIcon, LightbulbIcon, MessagesSquareIcon, SquareIcon,
  SquarePenIcon, XIcon,
} from "lucide-react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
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
import { chatCardSchema, TOOL_IDS, type ChatCard, type OfferAnalysis, type SalaryCheck, type ToolId } from "@/lib/assistant/cards"
import { SAVED_MESSAGE_LIMIT, type ChatMessage, type SavedChat } from "@/lib/assistant/history"
import { formatCLP } from "@/lib/format"
import { clearGuestChats, exportAllGuestChats, type GuestChat } from "@/lib/guest/chats"
import { usePlatformStore } from "@/lib/platform/client-store"
import { cn } from "@/lib/utils"
import { AssistantSidebar } from "./assistant-sidebar"
import { OfferAnalysisCard, SalaryCheckCard, ToolLauncherCard } from "./chat-cards"
import { ChatHistory } from "./chat-history"
import { AssistantMessage, UserMessage } from "./chat-message"
import {
  TOOL_META, ToolPanel, type InterviewFocus, type InterviewLength, type Option, type ToolHandlers, type ToolPrefill,
} from "./chat-tool-panel"
import { ChatWelcome, WelcomeStarters } from "./chat-welcome"

const RegisterDialog = dynamic(() => import("@/components/auth/register-dialog"), { ssr: false })

interface InterviewCargo {
  slug: string
  name: string
}

type ReasoningLevel = "low" | "medium"
type SavedVersion = { id: string; revision: number; count: number }
type ChatProps = { cargos: InterviewCargo[]; regions?: Option[]; children: ReactNode; embeddedInApp?: boolean }
type OfferContext = { title: string; company?: string; skills: string[] }
type SendOpts = { interview?: InterviewCargo; display?: string; base?: ChatMessage[]; keepInput?: boolean; offer?: OfferContext }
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
  const { applications } = usePlatformStore()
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
    setInterviewCargo(cargos.find(({ slug }) => slug === chat.cargo) ?? null)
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
    if (opts.interview) setInterviewCargo(opts.interview)
    else if (!opts.keepInput) setInput("")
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
    tool: "aviso" | "sueldo"
    body: unknown
    userContent: string
    shown: string
    thinkingLabel: string
    restore: () => void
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
      if (saved) await persist(finalThread, interviewCargo, saved, controller)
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
    setToolState(null)
    setOfferOverride(null)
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

  function startInterview(slug: string, focus: InterviewFocus = "mixta", length: InterviewLength = 5, offer?: OfferContext) {
    const cargo = cargos.find((c) => c.slug === slug)
    if (!cargo) return
    const company = (offer ?? offerContext)?.company?.trim()
    const focusText =
      focus === "conductual"
        ? " Enfócate en preguntas conductuales sobre situaciones reales (método STAR)."
        : focus === "tecnica"
          ? " Enfócate en preguntas técnicas del cargo."
          : ""
    const prompt = `Quiero practicar una entrevista de trabajo para el cargo de ${cargo.name}${company ? ` en ${company}` : ""}.${focusText} Serán ${length} preguntas, una a la vez. Al terminar, ponle nota de 1 a 7 a cada respuesta y dime tres cosas a reforzar. Hazme la primera pregunta.`
    void send(prompt, {
      interview: cargo,
      display: `Entrevista · ${cargo.name}${company ? ` (${company})` : ""} · ${length} preguntas`,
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
    if (slug && cargos.some((c) => c.slug === slug)) startInterview(slug, "mixta", 5, offer)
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
    onEntrevista: (slug, focus, length) => startInterview(slug, focus, length),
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
    return <ToolLauncherCard tool={card.tool} disabled={busy || (isLast && activeTool?.tool === card.tool)} onOpen={() => openTool(card.tool)} />
  }

  const empty = messages.length === 0
  const isSaved = saved !== null && saved.count === messages.length
  const iconButton =
    "inline-flex size-10 shrink-0 items-center justify-center rounded-full text-foreground/70 transition-colors hover:bg-black/[0.05] hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
  const chip =
    "inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-[0.8125rem] font-medium transition-colors disabled:opacity-50"

  const toolPanel = activeTool && (
    <ToolPanel
      key={activeTool.tool}
      tool={activeTool.tool}
      prefill={activeTool.prefill}
      cargos={cargos}
      regions={regions}
      defaults={{ cargo: preferredCargo?.slug, region: profile?.region }}
      savedOffers={savedOffers}
      interviewContext={offerContext ? `${offerContext.title}${offerContext.company ? ` · ${offerContext.company}` : ""}` : undefined}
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
          ? "h-[var(--assistant-height,100dvh)] min-h-dvh grid-cols-1 lg:h-full lg:min-h-0 lg:flex-1"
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

      <div
        className={cn(
          "grid min-h-0 min-w-0 grid-rows-[auto_minmax(0,1fr)_auto]",
          empty && !activeTool && "lg:grid-rows-[auto_minmax(0,1fr)_auto_minmax(0,1fr)]",
          !embeddedInApp && "col-start-1 row-start-1 lg:col-start-2",
        )}
      >
        {/* Barra superior mínima: título y acciones en iconos */}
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
            <h1
              className={cn(
                "truncate text-[1.0625rem] font-semibold tracking-tight text-foreground",
                embeddedInApp && "lg:text-sm",
                interviewCargo && "max-sm:sr-only",
              )}
            >
              {embeddedInApp ? "Asistente" : "Asistente laboral"}
            </h1>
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

        <div
          ref={conversationRef}
          onScroll={(event) => {
            const panel = event.currentTarget
            const distance = panel.scrollHeight - panel.scrollTop - panel.clientHeight
            followBottom.current = distance < 75
            setShowJump(distance > 240)
          }}
          className={cn("row-start-2 min-h-0 overflow-y-auto overscroll-y-contain", empty && "flex flex-col")}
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
                onTool={openTool}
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
                      cardReplacesText={msg.card?.kind === "aviso" || msg.card?.kind === "sueldo"}
                      thinkingLabel={thinking?.id === msg.id ? thinking.label : undefined}
                    />
                  )
                })}
              </div>
              {toolPanel && <div className="-mx-1 mt-7 sm:mx-0 sm:mt-9">{toolPanel}</div>}
            </div>
          )}
        </div>

        <div className="relative row-start-3 mx-auto w-full max-w-3xl px-3 pt-1.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 lg:pb-[max(1rem,env(safe-area-inset-bottom))]">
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
              placeholder={interviewCargo ? "Escribe tu respuesta…" : "Pregunta lo que quieras"}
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
                  sideOffset={8}
                  className="w-[min(20rem,calc(100vw-2rem))] rounded-2xl border border-foreground p-1.5 shadow-[0_18px_40px_-20px_rgb(0_0_0/0.4)] ring-0"
                >
                  <DropdownMenuLabel className="px-2.5 pt-1.5 pb-1 text-xs font-medium text-muted-foreground">
                    Herramientas del asistente
                  </DropdownMenuLabel>
                  {TOOL_IDS.map((tool) => {
                    const meta = TOOL_META[tool]
                    const Icon = meta.icon
                    return (
                      <DropdownMenuItem
                        key={tool}
                        onSelect={() => openTool(tool)}
                        className="items-start gap-3 rounded-xl px-2.5 py-2.5"
                      >
                        <span className="tile size-9">
                          <Icon className="size-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold text-foreground">{meta.label}</span>
                          <span className="block text-xs leading-snug text-muted-foreground">{meta.detail}</span>
                        </span>
                      </DropdownMenuItem>
                    )
                  })}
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
          </p>
        </div>

        {empty && !activeTool && (
          <div className="row-start-4 hidden px-6 pt-2 lg:block">
            <WelcomeStarters onTool={openTool} className="mx-auto max-w-3xl" />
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
