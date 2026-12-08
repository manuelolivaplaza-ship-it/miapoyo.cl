"use client"

import { ArrowDownLeftIcon, BriefcaseBusinessIcon, Building2Icon, HistoryIcon, SearchIcon, WrenchIcon, XIcon } from "lucide-react"
import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"

export type SuggestionKind = "cargo" | "habilidad" | "empresa" | "reciente"

export interface Suggestion {
  kind: SuggestionKind
  label: string
  count?: number
}

const RECENT_KEY = "miapoyo:busquedas-recientes:v1"
const RECENT_MAX = 5

export function readRecentSearches(): string[] {
  try {
    const raw = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? "[]")
    return Array.isArray(raw) ? raw.filter((v): v is string => typeof v === "string").slice(0, RECENT_MAX) : []
  } catch {
    return []
  }
}

export function rememberSearch(term: string) {
  const clean = term.trim()
  if (clean.length < 2) return
  try {
    const next = [clean, ...readRecentSearches().filter((v) => v.toLowerCase() !== clean.toLowerCase())].slice(0, RECENT_MAX)
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next))
  } catch {
    /* Almacenamiento opcional. */
  }
}

export function forgetSearch(term: string) {
  try {
    const next = readRecentSearches().filter((v) => v !== term)
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next))
  } catch {
    /* Almacenamiento opcional. */
  }
}

const cache = new Map<string, Suggestion[]>()

/** Pide sugerencias al escribir, con una pausa corta y caché por texto; cancela la consulta anterior. */
export function useSearchSuggestions(query: string, enabled: boolean) {
  const key = query.trim().toLowerCase()
  const [result, setResult] = useState<{ key: string; items: Suggestion[] } | null>(null)

  useEffect(() => {
    if (!enabled) return
    const hit = cache.get(key)
    if (hit) {
      const frame = requestAnimationFrame(() => setResult({ key, items: hit }))
      return () => cancelAnimationFrame(frame)
    }
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      fetch(`/api/empleos/sugerencias?q=${encodeURIComponent(key)}`, { signal: controller.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((body: { suggestions?: Suggestion[] } | null) => {
          const items = Array.isArray(body?.suggestions) ? body.suggestions : []
          cache.set(key, items)
          setResult({ key, items })
        })
        .catch(() => undefined)
    }, key ? 110 : 0)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [key, enabled])

  // Mientras llega la respuesta nueva se mantiene la anterior: la lista no parpadea al escribir.
  return { items: result?.items ?? [], fresh: result?.key === key }
}

/** Quita tildes letra por letra, sin cambiar el largo, para comparar comienzos. */
function fold(text: string) {
  return Array.from(text, (ch) => ch.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()).join("")
}

/** Si la sugerencia empieza con lo escrito, devuelve lo que falta para completarla. */
export function completionFor(typed: string, label: string): string {
  if (!typed.trim() || label.length <= typed.length) return ""
  return fold(label.slice(0, typed.length)) === fold(typed) ? label.slice(typed.length) : ""
}

/** Marca en negrita lo que la sugerencia agrega a lo escrito, como los buscadores grandes. */
function Highlight({ label, typed }: { label: string; typed: string }) {
  const tokens = fold(typed).split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return <span className="font-medium">{label}</span>
  const folded = fold(label)
  const parts: Array<{ text: string; match: boolean }> = []
  let i = 0
  const re = /\S+/g
  let m: RegExpExecArray | null
  while ((m = re.exec(folded))) {
    const token = tokens.find((t) => m![0].startsWith(t))
    if (m.index > i) parts.push({ text: label.slice(i, m.index), match: false })
    if (token) {
      parts.push({ text: label.slice(m.index, m.index + token.length), match: true })
      parts.push({ text: label.slice(m.index + token.length, m.index + m[0].length), match: false })
    } else {
      parts.push({ text: label.slice(m.index, m.index + m[0].length), match: false })
    }
    i = m.index + m[0].length
  }
  if (i < label.length) parts.push({ text: label.slice(i), match: false })
  return (
    <span>
      {parts.map((p, idx) =>
        p.match ? (
          <span key={idx} className="font-normal text-foreground/70">
            {p.text}
          </span>
        ) : (
          <span key={idx} className="font-semibold">
            {p.text}
          </span>
        ),
      )}
    </span>
  )
}

const KIND_UI: Record<SuggestionKind, { icon: typeof SearchIcon; label: string }> = {
  cargo: { icon: BriefcaseBusinessIcon, label: "Cargo" },
  habilidad: { icon: WrenchIcon, label: "Habilidad" },
  empresa: { icon: Building2Icon, label: "Empresa" },
  reciente: { icon: HistoryIcon, label: "Reciente" },
}

/** Panel que se abre sobre la barra con las búsquedas para completar. */
export function SuggestionPanel({
  id,
  items,
  typed,
  activeIndex,
  heading,
  onPick,
  onFill,
  onForget,
  onHover,
}: {
  id: string
  items: Suggestion[]
  typed: string
  activeIndex: number
  heading: string
  onPick: (item: Suggestion) => void
  onFill: (item: Suggestion) => void
  onForget: (item: Suggestion) => void
  onHover: (index: number) => void
}) {
  return (
    <div className="glass absolute inset-x-0 bottom-full mb-2 overflow-hidden rounded-[1.5rem] p-1.5 [--glass-bg:rgb(255_255_255/0.9)] text-left motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1">
      <p className="px-3 pt-1.5 pb-1 text-[0.6875rem] font-medium text-muted-foreground">{heading}</p>
      <ul id={id} role="listbox" aria-label={heading} className="max-h-[min(22rem,50dvh)] overflow-y-auto">
        {items.map((item, index) => {
          const ui = KIND_UI[item.kind]
          const Icon = ui.icon
          const active = index === activeIndex
          return (
            <li
              key={`${item.kind}:${item.label}`}
              id={`${id}-op-${index}`}
              role="option"
              aria-selected={active}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => onHover(index)}
              onClick={() => onPick(item)}
              className={cn(
                "group flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl px-3 py-1.5 text-sm text-foreground transition-colors",
                active ? "bg-black/[0.06]" : "hover:bg-black/[0.04]",
              )}
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-black/[0.05] text-foreground/70">
                <Icon className="size-3.5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1 truncate">
                <Highlight label={item.label} typed={item.kind === "reciente" ? "" : typed} />
                <span className="sr-only">, {ui.label}</span>
              </span>
              {item.kind !== "reciente" && item.count ? (
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums max-sm:hidden">
                  {item.count} {item.count === 1 ? "aviso" : "avisos"}
                </span>
              ) : item.kind !== "reciente" ? (
                <span className="shrink-0 text-xs text-muted-foreground max-sm:hidden">{ui.label}</span>
              ) : null}
              {item.kind === "reciente" ? (
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label={`Quitar «${item.label}» de tus búsquedas recientes`}
                  onClick={(e) => {
                    e.stopPropagation()
                    onForget(item)
                  }}
                  className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-black/[0.06] hover:text-foreground"
                >
                  <XIcon className="size-3.5" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label={`Completar con «${item.label}» sin buscar todavía`}
                  title="Completar"
                  onClick={(e) => {
                    e.stopPropagation()
                    onFill(item)
                  }}
                  className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-black/[0.06] hover:text-foreground"
                >
                  <ArrowDownLeftIcon className="size-3.5" aria-hidden="true" />
                </button>
              )}
            </li>
          )
        })}
      </ul>
      <p className="hidden px-3 pt-1 pb-1.5 text-[0.6875rem] text-muted-foreground sm:block">
        <kbd className="font-sans font-medium text-foreground/70">↑ ↓</kbd> para moverte ·{" "}
        <kbd className="font-sans font-medium text-foreground/70">Tab</kbd> completa ·{" "}
        <kbd className="font-sans font-medium text-foreground/70">Enter</kbd> busca
      </p>
    </div>
  )
}
