"use client"

import { ArrowUpRightIcon } from "lucide-react"
import Link from "next/link"
import { Fragment, type ReactNode } from "react"
import { track } from "@/lib/analytics"

// Muestra la respuesta del modelo como texto seguro: nada de HTML. Solo párrafos, listas,
// **negrita** y enlaces markdown a páginas de MiApoyo o a dominios oficiales de la lista.

const ALLOWED_DOMAINS = ["gob.cl", "bcn.cl", "bcentral.cl", "mifuturo.cl", "sence.cl", "miapoyo.cl", "programbi.com"]

type Safe = { kind: "internal"; href: string } | { kind: "external"; href: string; host: string }

export function checkUrl(raw: string): Safe | null {
  const url = raw.trim()
  if (url.startsWith("/")) {
    if (url.startsWith("//") || url.includes("\\") || /[\u0000-\u001f]/.test(url)) return null
    return { kind: "internal", href: url }
  }
  try {
    const u = new URL(url)
    if (u.protocol !== "https:" || u.username || u.password) return null
    const host = u.hostname.toLowerCase()
    if (!ALLOWED_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`))) return null
    return { kind: "external", href: u.toString(), host }
  } catch {
    return null
  }
}

const INLINE = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g
const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g

const linkClass =
  "font-medium text-foreground underline decoration-black/25 decoration-1 underline-offset-[3px] transition-colors hover:decoration-foreground"

function Inline({ text }: { text: string }) {
  const parts = text.split(INLINE)
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
          return (
            <strong key={i} className="font-semibold text-foreground">
              {part.slice(2, -2)}
            </strong>
          )
        }
        const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part)
        if (link) {
          const safe = checkUrl(link[2])
          if (!safe) return <Fragment key={i}>{link[1]}</Fragment>
          if (safe.kind === "internal") {
            return (
              <Link key={i} href={safe.href} className={linkClass}>
                {link[1]}
              </Link>
            )
          }
          return (
            <a
              key={i}
              href={safe.href}
              target="_blank"
              rel="noopener noreferrer"
              className={linkClass}
              onClick={trackExternal(safe)}
            >
              {link[1]}
              <ArrowUpRightIcon className="ml-0.5 inline size-3.5 -translate-y-px align-middle text-muted-foreground" aria-hidden="true" />
              <span className="sr-only"> (abre en una pestaña nueva)</span>
            </a>
          )
        }
        return <Fragment key={i}>{part}</Fragment>
      })}
    </>
  )
}

function trackExternal(safe: Extract<Safe, { kind: "external" }>) {
  const isProgrambi = safe.host === "programbi.com" || safe.host.endsWith(".programbi.com")
  if (!isProgrambi) return undefined
  const content = new URL(safe.href).searchParams.get("utm_content") ?? undefined
  return () => track("click_programbi", { section: "asistente", course: content })
}

type Block = { kind: "p"; lines: string[] } | { kind: "ul" | "ol"; items: string[]; start: number }

/** Agrupa por líneas, así un párrafo seguido de una lista sin línea en blanco se lee bien. */
function parseBlocks(text: string): Block[] {
  const blocks: Block[] = []
  let current: Block | null = null
  for (const raw of text.split("\n")) {
    const line = raw.trimEnd()
    if (!line.trim()) {
      current = null
      continue
    }
    const bullet = /^\s*[-*•]\s+(.*)$/.exec(line)
    const numbered = /^\s*(\d+)[.)]\s+(.*)$/.exec(line)
    if (bullet || numbered) {
      const kind = bullet ? "ul" : "ol"
      const item = bullet ? bullet[1] : numbered![2]
      const last = blocks.at(-1)
      // Una lista separada por líneas en blanco sigue siendo la misma lista.
      if (last && last.kind === kind) {
        last.items.push(item)
        current = last
      } else {
        current = { kind, items: [item], start: numbered ? Number(numbered[1]) || 1 : 1 }
        blocks.push(current)
      }
      continue
    }
    if (current && current.kind !== "p" && /^\s{2,}/.test(raw)) {
      current.items[current.items.length - 1] += ` ${line.trim()}`
      continue
    }
    // Los encabezados no están permitidos; si llegan, se leen como una línea destacada.
    const heading = /^#{1,6}\s+(.*)$/.exec(line.trim())
    const clean = heading ? `**${heading[1].replace(/\*\*/g, "")}**` : line.trim()
    if (!current || current.kind !== "p") {
      current = { kind: "p", lines: [] }
      blocks.push(current)
    }
    current.lines.push(clean)
  }
  return blocks
}

/** Punto que late al final del texto mientras la respuesta sigue llegando. */
const StreamDot = () => <span aria-hidden="true" className="stream-dot" />

export function SafeText({ text, streaming = false }: { text: string; streaming?: boolean }) {
  // Mientras llega, un enlace a medio escribir se muestra solo con su texto, sin la dirección cruda.
  const visible = streaming ? text.replace(/\[([^\]\n]*)(?:\]\([^)\s]*)?$/, "$1").replace(/\*\*([^*\n]*)$/, "$1") : text
  const blocks = parseBlocks(visible)
  return (
    <div className="space-y-4">
      {blocks.map((block, i) => {
        const tail: ReactNode = streaming && i === blocks.length - 1 ? <StreamDot /> : null
        if (block.kind !== "p") {
          const numbered = block.kind === "ol"
          const Tag = numbered ? "ol" : "ul"
          return (
            <Tag
              key={i}
              start={numbered && block.start !== 1 ? block.start : undefined}
              className={
                numbered
                  ? "list-decimal space-y-2 pl-6 marker:font-medium marker:text-muted-foreground"
                  : "space-y-2"
              }
            >
              {block.items.map((item, j) => (
                <li
                  key={j}
                  className={
                    numbered
                      ? "pl-1"
                      : "relative pl-5 before:absolute before:top-[0.72em] before:left-1.5 before:size-[0.3125rem] before:rounded-full before:bg-foreground/60"
                  }
                >
                  <Inline text={item} />
                  {j === block.items.length - 1 && tail}
                </li>
              ))}
            </Tag>
          )
        }
        return (
          <p key={i}>
            {block.lines.map((l, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                <Inline text={l} />
              </Fragment>
            ))}
            {tail}
          </p>
        )
      })}
      {streaming && blocks.length === 0 && <StreamDot />}
    </div>
  )
}

export interface Source {
  href: string
  label: string
  kind: "internal" | "external"
  host: string
}

/** Las fuentes enlazadas en la respuesta, sin repetir, para mostrarlas al pie del mensaje. */
export function extractSources(text: string): Source[] {
  const seen = new Set<string>()
  const sources: Source[] = []
  for (const match of text.matchAll(LINK)) {
    const safe = checkUrl(match[2])
    if (!safe || seen.has(safe.href)) continue
    seen.add(safe.href)
    sources.push({
      href: safe.href,
      label: match[1].replace(/\*\*/g, ""),
      kind: safe.kind,
      host: safe.kind === "external" ? safe.host.replace(/^www\./, "") : "miapoyo.cl",
    })
  }
  return sources
}

/** Texto limpio para copiar: sin asteriscos y con la dirección completa de cada enlace. */
export function toPlainText(text: string, origin = ""): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(LINK, (_, label: string, href: string) => {
      const safe = checkUrl(href)
      if (!safe) return label
      return `${label} (${safe.kind === "internal" ? `${origin}${safe.href}` : safe.href})`
    })
    .trim()
}
