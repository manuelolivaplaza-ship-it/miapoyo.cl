"use client"

import {
  AwardIcon, CheckIcon, ChevronDownIcon, FlagIcon, LightbulbIcon, MessagesSquareIcon, MicIcon, RotateCcwIcon, SquareIcon,
  TrendingUpIcon, Volume2Icon,
} from "lucide-react"
import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import type { InterviewReport } from "@/lib/assistant/cards"
import { cn } from "@/lib/utils"

// ---------------------------------------------------------------------------------------------
// Dictado por voz (Web Speech API). Solo se ofrece donde el navegador lo soporta.

type SpeechRecognitionLike = {
  lang: string
  continuous: boolean
  interimResults: boolean
  start: () => void
  stop: () => void
  abort: () => void
  onresult: ((event: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null
  onend: (() => void) | null
  onerror: ((event: { error: string }) => void) | null
}

function recognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null
  const w = window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

const subscribeNoop = () => () => {}

/** Si el navegador permite dictar. Falso en el servidor para que la primera pintura coincida. */
export function useCanDictate() {
  return useSyncExternalStore(subscribeNoop, () => recognitionCtor() !== null, () => false)
}

/**
 * Dicta texto con el micrófono. `onText` recibe el texto final de cada frase reconocida;
 * `interim` es lo que se está reconociendo ahora, para mostrarlo en vivo.
 */
export function useDictation(onText: (text: string) => void) {
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState("")
  const [error, setError] = useState<string | null>(null)
  const recRef = useRef<SpeechRecognitionLike | null>(null)
  const onTextRef = useRef(onText)
  useEffect(() => {
    onTextRef.current = onText
  })

  useEffect(() => () => recRef.current?.abort(), [])

  function start() {
    const Ctor = recognitionCtor()
    if (!Ctor || recRef.current) return
    const rec = new Ctor()
    rec.lang = "es-CL"
    rec.continuous = true
    rec.interimResults = true
    rec.onresult = (event) => {
      let partial = ""
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i]
        if (result.isFinal) onTextRef.current(result[0].transcript.trim())
        else partial += result[0].transcript
      }
      setInterim(partial.trim())
    }
    rec.onerror = (event) => {
      setError(
        event.error === "not-allowed" || event.error === "service-not-allowed"
          ? "Permite el uso del micrófono en tu navegador para dictar."
          : event.error === "no-speech"
            ? null
            : "No pude escucharte. Intenta de nuevo.",
      )
    }
    rec.onend = () => {
      recRef.current = null
      setListening(false)
      setInterim("")
    }
    recRef.current = rec
    setError(null)
    setListening(true)
    try {
      rec.start()
    } catch {
      recRef.current = null
      setListening(false)
    }
  }

  function stop() {
    recRef.current?.stop()
  }

  return { listening, interim, error, start, stop, clearError: () => setError(null) }
}

/** Botón de micrófono para el campo de texto. Pulsa para dictar y otra vez para terminar. */
export function MicButton({
  listening,
  disabled,
  onToggle,
  className,
}: {
  listening: boolean
  disabled?: boolean
  onToggle: () => void
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      aria-pressed={listening}
      aria-label={listening ? "Dejar de dictar" : "Dictar con el micrófono"}
      title={listening ? "Dejar de dictar" : "Responder hablando"}
      className={cn(
        "relative grid size-9 shrink-0 place-items-center rounded-full transition-colors disabled:opacity-40",
        listening ? "bg-[#d12a43] text-white" : "text-foreground/70 hover:bg-black/[0.05] hover:text-foreground",
        className,
      )}
    >
      {listening && <span aria-hidden="true" className="absolute inset-0 animate-ping rounded-full bg-[#d12a43]/40 motion-reduce:animate-none" />}
      {listening ? <SquareIcon className="relative size-3 fill-current" aria-hidden="true" /> : <MicIcon className="size-[1.125rem]" aria-hidden="true" />}
    </button>
  )
}

// ---------------------------------------------------------------------------------------------
// Lectura en voz alta de la pregunta

/** La pregunta del entrevistador: el último párrafo en negrita o, si no hay, el último párrafo. */
export function questionFrom(markdown: string) {
  const bold = [...markdown.matchAll(/\*\*([^*]{8,400}?)\*\*/g)].map((m) => m[1].trim())
  const lastBold = bold.findLast((b) => b.includes("?"))
  if (lastBold) return lastBold
  const paragraphs = markdown
    .split(/\n{2,}/)
    .map((p) => p.replace(/[*_#>`[\]]/g, "").replace(/\(\/[^)]*\)/g, "").trim())
    .filter(Boolean)
  return paragraphs.findLast((p) => p.includes("?")) ?? paragraphs.at(-1) ?? ""
}

function useSpeech() {
  const [speaking, setSpeaking] = useState(false)
  const supported = useSyncExternalStore(subscribeNoop, () => typeof window !== "undefined" && "speechSynthesis" in window, () => false)
  useEffect(() => () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel()
  }, [])
  function speak(text: string) {
    if (!supported || !text) return
    const synth = window.speechSynthesis
    synth.cancel()
    const utter = new SpeechSynthesisUtterance(text)
    const voices = synth.getVoices()
    utter.voice = voices.find((v) => v.lang === "es-CL") ?? voices.find((v) => v.lang.startsWith("es")) ?? null
    utter.lang = utter.voice?.lang ?? "es-CL"
    utter.rate = 1
    utter.onend = () => setSpeaking(false)
    utter.onerror = () => setSpeaking(false)
    setSpeaking(true)
    synth.speak(utter)
  }
  function stop() {
    window.speechSynthesis?.cancel()
    setSpeaking(false)
  }
  return { supported, speaking, speak, stop }
}

// ---------------------------------------------------------------------------------------------
// Barra de la entrevista en curso

function useElapsed(since: number | null) {
  // Parte en el mismo instante de inicio (sin leer el reloj al dibujar) y avanza cada segundo.
  const [now, setNow] = useState(since ?? 0)
  useEffect(() => {
    if (since === null) return
    const tick = () => setNow(Date.now())
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [since])
  if (since === null) return "0:00"
  const s = Math.max(0, Math.floor((now - since) / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
}

const STAR = [
  { letter: "S", title: "Situación", body: "Dónde y cuándo pasó. Una o dos frases." },
  { letter: "T", title: "Tarea", body: "Qué te tocaba resolver a ti." },
  { letter: "A", title: "Acción", body: "Qué hiciste tú, paso a paso. Es lo más importante." },
  { letter: "R", title: "Resultado", body: "Qué se logró, ojalá con una cifra, y qué aprendiste." },
]

/**
 * Barra sobre el campo de texto mientras se practica: avance por pregunta, tiempo, guía STAR,
 * escuchar la pregunta y terminar para recibir la evaluación.
 */
export function InterviewDock({
  cargo,
  total,
  asked,
  answered,
  startedAt,
  lastQuestion,
  busy,
  finished,
  onFinish,
}: {
  cargo: string
  total: number | null
  asked: number
  answered: number
  startedAt: number | null
  lastQuestion: string
  busy: boolean
  finished: boolean
  onFinish: () => void
}) {
  const [starOpen, setStarOpen] = useState(false)
  const elapsed = useElapsed(finished ? null : startedAt)
  const speech = useSpeech()
  const steps = total ?? Math.max(asked, 1)
  const current = Math.min(asked, steps)
  const done = total !== null && answered >= total

  const progress = (
    <div className="flex items-center gap-2">
      <ol aria-label={`Pregunta ${current} de ${steps}`} className="flex flex-1 gap-1">
        {Array.from({ length: steps }, (_, i) => (
          <li
            key={i}
            className={cn(
              "h-1.5 flex-1 rounded-full transition-colors duration-300",
              i < answered ? "bg-[#7a22d4]" : i < current ? "bg-[#7a22d4]/40" : "bg-black/[0.08]",
            )}
          />
        ))}
      </ol>
      <span className="shrink-0 text-[0.6875rem] font-medium text-muted-foreground tabular-nums">
        {total !== null ? `${current}/${total}` : `${current}`} · {elapsed}
      </span>
    </div>
  )

  return (
    <div className="mb-2 overflow-hidden rounded-[1.25rem] bg-white shadow-[inset_0_0_0_1px_rgb(122_34_212/0.18),0_10px_30px_-22px_rgb(91_26_156/0.6)]">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-3 py-2.5 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:px-4">
        <span className="hidden size-8 shrink-0 place-items-center rounded-full bg-[#f2e9fc] text-[#7a22d4] sm:grid">
          <MessagesSquareIcon className="size-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-[0.8125rem] font-semibold text-foreground">
            <span className="max-sm:sr-only">Entrevista · </span>
            {cargo}
          </p>
          <div className="mt-1 hidden sm:block">{progress}</div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {speech.supported && lastQuestion && (
            <button
              type="button"
              onClick={() => (speech.speaking ? speech.stop() : speech.speak(lastQuestion))}
              aria-pressed={speech.speaking}
              aria-label={speech.speaking ? "Detener lectura" : "Escuchar la pregunta"}
              title={speech.speaking ? "Detener lectura" : "Escuchar la pregunta"}
              className={cn(
                "grid size-9 place-items-center rounded-full transition-colors",
                speech.speaking ? "bg-[#f2e9fc] text-[#7a22d4]" : "text-foreground/70 hover:bg-black/[0.05] hover:text-foreground",
              )}
            >
              <Volume2Icon className="size-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setStarOpen((o) => !o)}
            aria-expanded={starOpen}
            className={cn(
              "inline-flex h-9 items-center gap-1 rounded-full px-2.5 text-xs font-medium transition-colors sm:px-3",
              starOpen ? "bg-[#fef1e1] text-[#a35700]" : "text-foreground/75 hover:bg-black/[0.05] hover:text-foreground",
            )}
          >
            <LightbulbIcon className="size-4 sm:size-3.5" aria-hidden="true" />
            <span className="max-sm:sr-only">Guía STAR</span>
            <ChevronDownIcon className={cn("size-3 transition-transform max-sm:hidden", starOpen && "rotate-180")} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onFinish}
            disabled={busy || answered < 1 || finished}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors disabled:opacity-40",
              done ? "bg-[#7a22d4] text-white hover:bg-[#6a1cc0]" : "bg-[#0e1d1b] text-white hover:opacity-90",
            )}
          >
            <FlagIcon className="size-3.5" aria-hidden="true" />
            {finished ? "Evaluada" : <>Terminar<span className="max-sm:sr-only"> y evaluar</span></>}
          </button>
        </div>
      </div>
      <div className="px-3 pb-2.5 sm:hidden">{progress}</div>
      {starOpen && (
        <ol className="grid grid-cols-2 gap-px border-t border-black/[0.06] bg-black/[0.06] sm:grid-cols-4">
          {STAR.map((s) => (
            <li key={s.letter} className="bg-[#fffaf3] px-3 py-2.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <span className="grid size-5 place-items-center rounded-md bg-[#c46a00] text-[0.6875rem] text-white">{s.letter}</span>
                {s.title}
              </p>
              <p className="mt-1 text-[0.6875rem] leading-snug text-muted-foreground">{s.body}</p>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// Tarjeta con la evaluación final

const fmt = (n: number) => n.toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 })

function gradeTone(n: number) {
  if (n >= 6) return { ring: "#0c8f68", soft: "#e3f8f1", text: "#0a6b4e" }
  if (n >= 5) return { ring: "#1e9bf0", soft: "#e6f4fe", text: "#0b6fb5" }
  if (n >= 4) return { ring: "#e08a00", soft: "#fef1e1", text: "#a35700" }
  return { ring: "#d12a43", soft: "#ffe9ec", text: "#b4233a" }
}

function GradeRing({ value }: { value: number }) {
  const tone = gradeTone(value)
  const pct = (value - 1) / 6
  const r = 34
  const c = 2 * Math.PI * r
  return (
    <div className="relative grid size-[5.5rem] shrink-0 place-items-center">
      <svg viewBox="0 0 80 80" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="40" cy="40" r={r} fill="none" stroke="rgb(0 0 0 / 0.07)" strokeWidth="7" />
        <circle
          cx="40"
          cy="40"
          r={r}
          fill="none"
          stroke={tone.ring}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={`${c * pct} ${c}`}
        />
      </svg>
      <span className="text-center">
        <span className="block text-2xl leading-none font-semibold tracking-tight tabular-nums text-foreground">{fmt(value)}</span>
        <span className="mt-0.5 block text-[0.625rem] text-muted-foreground">de 7,0</span>
      </span>
    </div>
  )
}

export function InterviewReportCard({
  data,
  busy,
  onRetry,
  onAnother,
}: {
  data: InterviewReport
  busy: boolean
  onRetry: () => void
  onAnother: () => void
}) {
  const [open, setOpen] = useState<number | null>(null)
  return (
    <article
      aria-label="Evaluación de tu entrevista"
      className="overflow-hidden rounded-[1.5rem] bg-white text-foreground shadow-[inset_0_0_0_1px_rgb(0_0_0/0.08),0_18px_40px_-28px_rgb(16_24_40/0.35)]"
    >
      <header className="relative overflow-hidden bg-[#160c24] px-5 py-5 text-white sm:px-6">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-16 size-64 rounded-full bg-[radial-gradient(circle,rgb(150_80_240/0.45),transparent_65%)]"
        />
        <div className="relative flex items-center gap-4">
          <div className="rounded-full bg-white p-1">
            <GradeRing value={data.nota} />
          </div>
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-xs text-white/60">
              <AwardIcon className="size-3.5" aria-hidden="true" />
              Evaluación · {data.cargo}
            </p>
            <h3 className="mt-1 text-lg leading-snug font-semibold text-balance">{data.veredicto}</h3>
            {data.resumen && <p className="mt-1 text-[0.8125rem] leading-relaxed text-white/70">{data.resumen}</p>}
          </div>
        </div>
      </header>

      <div className="space-y-5 px-4 py-5 sm:px-6">
        <section>
          <h4 className="mb-2 text-[0.8125rem] font-semibold">Respuesta por respuesta</h4>
          <ol className="space-y-2">
            {data.respuestas.map((r, i) => {
              const tone = gradeTone(r.nota)
              const expanded = open === i
              return (
                <li key={i} className="overflow-hidden rounded-2xl shadow-[inset_0_0_0_1px_rgb(0_0_0/0.07)]">
                  <button
                    type="button"
                    onClick={() => setOpen(expanded ? null : i)}
                    aria-expanded={expanded}
                    className="flex w-full items-center gap-3 px-3.5 py-3 text-left"
                  >
                    <span
                      className="grid h-8 min-w-11 shrink-0 place-items-center rounded-full text-[0.8125rem] font-semibold tabular-nums"
                      style={{ background: tone.soft, color: tone.text }}
                    >
                      {fmt(r.nota)}
                    </span>
                    <span className="min-w-0 flex-1 text-[0.8125rem] leading-snug text-foreground">{r.pregunta}</span>
                    <ChevronDownIcon className={cn("size-4 shrink-0 text-muted-foreground transition-transform", expanded && "rotate-180")} aria-hidden="true" />
                  </button>
                  {expanded && (
                    <div className="grid gap-2 px-3.5 pb-3.5 sm:grid-cols-2">
                      {r.bien && (
                        <p className="rounded-xl bg-[#f2fbf7] p-3 text-[0.8125rem] leading-relaxed text-foreground">
                          <span className="mb-1 flex items-center gap-1 text-xs font-semibold text-[#0a6b4e]">
                            <CheckIcon className="size-3.5" aria-hidden="true" />
                            Lo que funcionó
                          </span>
                          {r.bien}
                        </p>
                      )}
                      {r.mejorar && (
                        <p className="rounded-xl bg-[#fffaf3] p-3 text-[0.8125rem] leading-relaxed text-foreground">
                          <span className="mb-1 flex items-center gap-1 text-xs font-semibold text-[#a35700]">
                            <TrendingUpIcon className="size-3.5" aria-hidden="true" />
                            Cómo mejorarla
                          </span>
                          {r.mejorar}
                        </p>
                      )}
                    </div>
                  )}
                </li>
              )
            })}
          </ol>
        </section>

        {(data.fortalezas.length > 0 || data.reforzar.length > 0) && (
          <div className="grid gap-4 sm:grid-cols-2">
            {data.fortalezas.length > 0 && (
              <section>
                <h4 className="mb-2 text-[0.8125rem] font-semibold">Tus fortalezas</h4>
                <ul className="space-y-1.5 text-[0.8125rem] leading-relaxed">
                  {data.fortalezas.map((f) => (
                    <li key={f} className="flex gap-2">
                      <CheckIcon className="mt-0.5 size-3.5 shrink-0 text-[#0c8f68]" aria-hidden="true" />
                      {f}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {data.reforzar.length > 0 && (
              <section>
                <h4 className="mb-2 text-[0.8125rem] font-semibold">A reforzar</h4>
                <ul className="space-y-1.5 text-[0.8125rem] leading-relaxed">
                  {data.reforzar.map((f) => (
                    <li key={f} className="flex gap-2">
                      <TrendingUpIcon className="mt-0.5 size-3.5 shrink-0 text-[#c46a00]" aria-hidden="true" />
                      {f}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}

        {data.siguientePaso && (
          <p className="rounded-2xl bg-[#f7f2fe] p-3.5 text-[0.8125rem] leading-relaxed text-foreground">
            <span className="font-semibold text-[#5b1a9c]">Siguiente paso: </span>
            {data.siguientePaso}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onRetry}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#7a22d4] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#6a1cc0] disabled:opacity-50"
          >
            <RotateCcwIcon className="size-4" aria-hidden="true" />
            Practicar de nuevo
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onAnother}
            className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-medium text-foreground shadow-[inset_0_0_0_1px_rgb(0_0_0/0.14)] transition-colors hover:bg-[#f6f6f5] disabled:opacity-50"
          >
            Otro tipo de entrevista
          </button>
        </div>
      </div>
    </article>
  )
}
