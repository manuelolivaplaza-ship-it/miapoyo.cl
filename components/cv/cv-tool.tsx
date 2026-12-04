"use client"

import { ArrowUpRightIcon, ScanTextIcon, UploadIcon } from "lucide-react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useEffect, useId, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"
import iaConfig from "@/data/config/ia.json"
import { track } from "@/lib/analytics"
import type { ApiError, CvAnalysisResult } from "@/lib/ai/cv-types"
import { getTurnstileToken } from "@/lib/ai/turnstile-client"
import { cn } from "@/lib/utils"
import { CvResult } from "./cv-result"

export interface CargoOption {
  slug: string
  name: string
  synonyms: string[]
}
export interface RegionOption {
  slug: string
  name: string
}

const UNAVAILABLE = "El análisis con IA no está disponible en este momento"
const MAX_BYTES = iaConfig.limits.cvMaxMb * 1024 * 1024
const ALLOWED = ["pdf", "docx", "txt"]

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")

type Status = "idle" | "analyzing" | "done"

function validateFile(file: File): string | null {
  const ext = file.name.slice(file.name.lastIndexOf(".") + 1).toLowerCase()
  if (!ALLOWED.includes(ext)) return "El archivo debe ser PDF, Word (.docx) o texto (.txt)."
  if (file.size === 0) return "El archivo está vacío."
  if (file.size > MAX_BYTES) return `El archivo pesa más de ${iaConfig.limits.cvMaxMb} MB. Expórtalo de nuevo o comprímelo.`
  return null
}

export function CvTool({ cargos, regions }: { cargos: CargoOption[]; regions: RegionOption[] }) {
  const id = useId()
  const searchParams = useSearchParams()
  const fileRef = useRef<HTMLInputElement>(null)
  const botRef = useRef<HTMLDivElement>(null)
  const resultRef = useRef<HTMLDivElement>(null)

  const preselected = cargos.find((c) => c.slug === searchParams.get("cargo")) ?? null
  const [cargo, setCargo] = useState<CargoOption | null>(preselected)
  const [query, setQuery] = useState(preselected?.name ?? "")
  const [showList, setShowList] = useState(false)
  const [active, setActive] = useState(-1)
  const [region, setRegion] = useState("")
  const [inputMode, setInputMode] = useState<"file" | "text">("file")
  const [file, setFile] = useState<File | null>(null)
  const [text, setText] = useState("")
  const [consent, setConsent] = useState(false)
  const [marketing, setMarketing] = useState(false)
  const [status, setStatus] = useState<Status>("idle")
  const [error, setError] = useState<string | null>(null)
  const [budgetExhausted, setBudgetExhausted] = useState(false)
  const [available, setAvailable] = useState<boolean | null>(null)
  const [result, setResult] = useState<CvAnalysisResult | null>(null)

  useEffect(() => {
    let alive = true
    fetch("/api/cv/analyze", { cache: "no-store" })
      .then((r) => r.json())
      .then((j: { available?: boolean }) => alive && setAvailable(j.available === true))
      .catch(() => alive && setAvailable(false))
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (status === "done") resultRef.current?.focus()
  }, [status])

  const matches = norm(query.trim()).length >= 2
    ? cargos.filter((c) => [c.name, ...c.synonyms].some((t) => norm(t).includes(norm(query.trim())))).slice(0, 6)
    : []
  const listOpen = showList && !cargo && matches.length > 0

  function selectCargo(option: CargoOption) {
    setCargo(option)
    setQuery(option.name)
    setShowList(false)
    setActive(-1)
  }

  function pickFile(f: File | undefined | null) {
    if (!f) return
    const problem = validateFile(f)
    setError(problem)
    setFile(problem ? null : f)
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (available !== true || status !== "idle") return
    setError(null)
    setBudgetExhausted(false)
    if (!cargo) return setError("Elige el cargo al que postulas.")
    if (inputMode === "file" && !file) return setError("Sube tu CV o pega su texto.")
    if (inputMode === "text" && text.trim().length < iaConfig.limits.cvMinChars) {
      return setError("Pega el texto completo de tu CV.")
    }
    if (!consent) return setError("Marca la casilla de consentimiento para que podamos analizar tu CV.")

    setStatus("analyzing")
    track("cv_upload", { file_type: inputMode === "file" ? file!.name.split(".").pop()?.toLowerCase() : "texto" })
    try {
      const form = new FormData()
      form.set("cargo", cargo.slug)
      if (region) form.set("region", region)
      form.set("consent", "true")
      form.set("marketing", marketing ? "true" : "false")
      if (inputMode === "file" && file) form.set("file", file)
      else form.set("text", text)
      if (botRef.current) {
        const token = await getTurnstileToken(botRef.current).catch(() => {
          throw new Error("bot")
        })
        if (token) form.set("turnstileToken", token)
      }
      const res = await fetch("/api/cv/analyze", { method: "POST", body: form })
      const json = (await res.json()) as CvAnalysisResult | ApiError
      if (!res.ok) {
        const e = json as ApiError
        if (res.status === 429) {
          track("rate_limit_hit", { kind: "analysis" })
          setBudgetExhausted(true)
        }
        if (res.status === 503 && (e.error === "ai_unavailable" || e.error === "turnstile_unavailable")) {
          setAvailable(false)
        }
        setError(e.message)
        setStatus("idle")
        return
      }
      setResult(json as CvAnalysisResult)
      setStatus("done")
      track("cv_analysis_complete", { cargo: cargo.slug })
    } catch (err) {
      setError(
        err instanceof Error && err.message === "bot"
          ? "No pudimos verificar que eres una persona. Recarga la página e inténtalo de nuevo."
          : "No pudimos completar el análisis. Revisa tu conexión e inténtalo de nuevo.",
      )
      setStatus("idle")
    }
  }

  function reset() {
    setResult(null)
    setFile(null)
    setText("")
    setConsent(false)
    setMarketing(false)
    setError(null)
    setBudgetExhausted(false)
    setStatus("idle")
    if (fileRef.current) fileRef.current.value = ""
  }

  if (status === "done" && result) {
    return (
      <div ref={resultRef} tabIndex={-1} role="region" aria-label="Resultado del análisis" className="scroll-mt-4 outline-none">
        <CvResult result={result} onReset={reset} />
      </div>
    )
  }

  if (status === "analyzing") {
    return (
      <div role="status" aria-live="polite" className="mx-auto max-w-xl rounded-2xl border bg-muted/40 p-8 text-center">
        <p className="font-medium">Leyendo tu CV y comparándolo con {cargo?.name.toLowerCase()}…</p>
        <p className="mt-3 text-sm text-muted-foreground">Esto puede tomar hasta un minuto. No cierres la página.</p>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] sm:gap-4">
        <div className="min-w-0 space-y-2">
          <Label htmlFor={`${id}-cargo`}>Cargo al que postulas</Label>
          <div className="relative">
            <Input
              id={`${id}-cargo`}
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={listOpen}
              aria-controls={listOpen ? `${id}-cargos` : undefined}
              aria-activedescendant={listOpen && active >= 0 ? `${id}-cargo-${active}` : undefined}
              value={query}
              autoComplete="off"
              placeholder="Ej. Analista de datos"
              className="h-12 rounded-xl bg-background px-3 text-base"
              onChange={(event) => {
                setQuery(event.target.value)
                setCargo(null)
                setActive(-1)
                setShowList(true)
              }}
              onFocus={() => setShowList(true)}
              onBlur={() => { setShowList(false); setActive(-1) }}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return
                if ((event.key === "ArrowDown" || event.key === "ArrowUp") && !cargo && matches.length > 0) {
                  event.preventDefault()
                  setShowList(true)
                  setActive((index) => event.key === "ArrowDown" ? Math.min(index + 1, matches.length - 1) : index <= 0 ? matches.length - 1 : index - 1)
                } else if (event.key === "Enter" && listOpen) {
                  event.preventDefault()
                  selectCargo(matches[active] ?? matches[0])
                } else if (event.key === "Escape") {
                  setShowList(false)
                  setActive(-1)
                }
              }}
            />
            {listOpen && (
              <ul id={`${id}-cargos`} role="listbox" aria-label="Cargos sugeridos" className="absolute inset-x-0 z-10 mt-1 w-full rounded-xl border bg-background p-1 shadow-lg">
                {matches.map((option, index) => (
                  <li key={option.slug} id={`${id}-cargo-${index}`} role="option" aria-selected={index === active}
                    className={cn("flex min-h-10 cursor-pointer items-center rounded-lg px-3 py-1.5 text-sm hover:bg-muted", index === active && "bg-muted")}
                    onPointerDown={(event) => event.preventDefault()}
                    onClick={() => selectCargo(option)}
                  >
                    {option.name}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <div className="min-w-0 space-y-2">
          <Label htmlFor={`${id}-region`}>Región (opcional)</Label>
          <NativeSelect id={`${id}-region`} value={region} onChange={(e) => setRegion(e.target.value)} className="w-full [&>select]:h-12 [&>select]:rounded-xl [&>select]:bg-background">
            <NativeSelectOption value="">Todo Chile</NativeSelectOption>
            {regions.map((r) => <NativeSelectOption key={r.slug} value={r.slug}>{r.name}</NativeSelectOption>)}
          </NativeSelect>
        </div>
      </div>

      <fieldset className="space-y-3">
        <legend className="mb-2 text-sm font-medium">Tu CV</legend>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
          {(["file", "text"] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={inputMode === m}
              onClick={() => setInputMode(m)}
              className={cn(
                "h-10 rounded-lg px-2 text-sm font-medium transition-colors",
                inputMode === m ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {m === "file" ? "Subir archivo" : "Pegar texto"}
            </button>
          ))}
        </div>
        {inputMode === "file" ? (
          <div>
            <Label htmlFor={`${id}-file`} className="sr-only">
              Archivo del CV
            </Label>
            <label
              htmlFor={`${id}-file`}
              className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-muted/30 px-4 py-5 text-center text-sm hover:bg-muted/60 has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50"
            >
              <UploadIcon className="size-5" aria-hidden="true" />
              <span className="font-medium wrap-anywhere">{file ? file.name : "Elige un archivo"}</span>
              <span className="text-xs text-muted-foreground">PDF, Word o TXT, hasta {iaConfig.limits.cvMaxMb} MB</span>
            </label>
            <input
              ref={fileRef}
              id={`${id}-file`}
              type="file"
              accept=".pdf,.docx,.txt"
              className="sr-only"
              onChange={(e) => pickFile(e.target.files?.[0])}
            />
          </div>
        ) : (
          <div>
            <Label htmlFor={`${id}-text`} className="sr-only">
              Texto del CV
            </Label>
            <Textarea
              id={`${id}-text`}
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={6}
              placeholder="Pega aquí el texto completo de tu CV"
              className="field-sizing-fixed min-h-32 rounded-xl bg-background p-3 text-base"
            />
          </div>
        )}
      </fieldset>

      <div className="space-y-3 rounded-xl border bg-muted/25 p-3.5">
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5 size-5 shrink-0 accent-foreground"
          />
          <span>
            Autorizo el análisis de mi CV con el servicio de asistencia de MiApoyo. Enmascaramos RUT, correos y teléfonos y descartamos el archivo al terminar. Revisa la{" "}
            <Link href="/privacidad" className="underline underline-offset-4 hover:no-underline">
              política de privacidad
            </Link>
            .
          </span>
        </label>
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            checked={marketing}
            onChange={(e) => setMarketing(e.target.checked)}
            className="mt-0.5 size-5 shrink-0 accent-foreground"
          />
          <span>Quiero recibir comunicaciones de ProgramBI (opcional). No afecta el análisis.</span>
        </label>
      </div>

      <div ref={botRef} aria-hidden="true" className="empty:hidden" />

      {error && available !== false && (
        <div role="alert" className="rounded-lg border border-destructive/40 px-4 py-3 text-sm text-destructive">
          <p>{error}</p>
          {budgetExhausted && (
            <Link
              href="/cuenta?seguir=/cv"
              className="mt-2 inline-flex min-h-9 items-center font-medium text-foreground underline underline-offset-4 hover:no-underline"
            >
              Crear cuenta gratis
            </Link>
          )}
        </div>
      )}

      {available === false && (
        <div role="status" className="rounded-xl border bg-muted/45 p-3 text-sm">
          <p className="font-medium">{UNAVAILABLE}.</p>
          <Link href="/app/cv/editor?modo=manual" prefetch={false} className="mt-1 inline-flex min-h-10 items-center gap-1.5 underline underline-offset-4">
            Abrir el editor de CV <ArrowUpRightIcon className="size-4" aria-hidden="true" />
          </Link>
        </div>
      )}
      <Button type="submit" size="lg" disabled={available !== true} className="h-12 w-full rounded-xl">
        <ScanTextIcon aria-hidden="true" /> Analizar mi CV
      </Button>
    </form>
  )
}
