"use client"

import { ArrowUpRightIcon, CheckIcon, CopyIcon, RefreshCwIcon } from "lucide-react"
import Link from "next/link"
import { useEffect, useState, type ReactNode } from "react"
import { cn } from "@/lib/utils"
import { extractSources, SafeText, toPlainText, type Source } from "./safe-text"

const iconButton =
  "inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-black/[0.05] hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-foreground disabled:pointer-events-none disabled:opacity-40"

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 1600)
    return () => window.clearTimeout(timer)
  }, [copied])

  return (
    <button
      type="button"
      className={iconButton}
      aria-label={copied ? "Copiado" : label}
      title={copied ? "Copiado" : label}
      onClick={() => {
        void navigator.clipboard?.writeText(toPlainText(text, window.location.origin)).then(() => setCopied(true))
      }}
    >
      {copied ? <CheckIcon className="size-4" aria-hidden="true" /> : <CopyIcon className="size-4" aria-hidden="true" />}
    </button>
  )
}

export function UserMessage({ text }: { text: string }) {
  return (
    <div className="group flex flex-col items-end">
      <p className="sr-only">Tú dijiste:</p>
      <div className="w-fit max-w-[min(85%,36rem)] rounded-[1.375rem] bg-[#f1f1ef] px-4 py-2.5 text-[0.9375rem] leading-relaxed wrap-anywhere text-foreground sm:text-base">
        <p className="whitespace-pre-wrap">{text}</p>
      </div>
      <div className="mt-1 hidden h-8 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 lg:flex">
        <CopyButton text={text} label="Copiar mensaje" />
      </div>
    </div>
  )
}

/** Estado mientras llega la respuesta: un punto que late y una línea que dice qué está haciendo. */
export function ThinkingIndicator({ deep, label }: { deep: boolean; label?: string }) {
  return (
    <div role="status" className="flex h-7 items-center gap-2.5">
      <span aria-hidden="true" className="thinking-dot" />
      <span className="shimmer-text text-[0.9375rem]">
        {label ?? (deep ? "Analizando a fondo con datos oficiales…" : "Buscando en los datos de MiApoyo…")}
      </span>
    </div>
  )
}

function SourcePill({ source }: { source: Source }) {
  const content = (
    <>
      <span
        aria-hidden="true"
        className={cn(
          "grid size-4 shrink-0 place-items-center rounded-full text-[0.5625rem] font-bold uppercase",
          source.kind === "internal" ? "bg-foreground text-white" : "border border-black/15 bg-white text-foreground",
        )}
      >
        {source.kind === "internal" ? "M" : source.host.charAt(0)}
      </span>
      <span className="max-w-[12rem] truncate">{source.kind === "internal" ? source.label : source.host}</span>
      {source.kind === "external" && <ArrowUpRightIcon className="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />}
    </>
  )
  const cls =
    "inline-flex h-7 items-center gap-1.5 rounded-full border border-black/10 bg-white pr-2.5 pl-1.5 text-xs font-medium text-foreground transition-colors hover:border-black/25 hover:bg-[#f7f7f6]"
  if (source.kind === "internal") {
    return (
      <Link href={source.href} className={cls}>
        {content}
      </Link>
    )
  }
  return (
    <a href={source.href} target="_blank" rel="noopener noreferrer" className={cls} title={source.label}>
      {content}
      <span className="sr-only"> (abre en una pestaña nueva)</span>
    </a>
  )
}

export function AssistantMessage({
  content,
  streaming,
  deep,
  isLast,
  canRegenerate,
  onRegenerate,
  card,
  cardReplacesText = false,
  thinkingLabel,
}: {
  content: string
  streaming: boolean
  deep: boolean
  isLast: boolean
  canRegenerate: boolean
  /** Sin esta función no se ofrece volver a generar (por ejemplo, en las tarjetas). */
  onRegenerate?: () => void
  /** Tarjeta interactiva del mensaje. Si reemplaza al texto, el markdown queda solo como contexto. */
  card?: ReactNode
  cardReplacesText?: boolean
  thinkingLabel?: string
}) {
  const showCardOnly = Boolean(card && cardReplacesText && content)
  const sources = streaming || showCardOnly ? [] : extractSources(content)
  return (
    <div className="group text-[0.9375rem] leading-7 wrap-anywhere text-foreground sm:text-base">
      <p className="sr-only">El asistente dijo:</p>
      {showCardOnly ? (
        <div className="tool-enter">{card}</div>
      ) : content ? (
        <>
          <SafeText text={content} streaming={streaming} />
          {!streaming && card}
        </>
      ) : (
        <ThinkingIndicator deep={deep} label={thinkingLabel} />
      )}

      {!streaming && content && (
        <>
          {sources.length > 0 && (
            <div className="mt-4">
              <p className="sr-only">Fuentes</p>
              <ul className="flex flex-wrap gap-1.5">
                {sources.map((source) => (
                  <li key={source.href}>
                    <SourcePill source={source} />
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div
            className={cn(
              "-ml-1.5 mt-2 flex items-center gap-0.5 transition-opacity",
              !isLast && "lg:opacity-0 lg:group-focus-within:opacity-100 lg:group-hover:opacity-100",
            )}
          >
            <CopyButton text={content} label="Copiar respuesta" />
            {isLast && onRegenerate && (
              <button
                type="button"
                className={iconButton}
                onClick={onRegenerate}
                disabled={!canRegenerate}
                aria-label="Volver a generar la respuesta"
                title="Volver a generar"
              >
                <RefreshCwIcon className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </>
      )}
    </div>
  )
}
