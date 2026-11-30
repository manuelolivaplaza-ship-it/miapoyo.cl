"use client"

import Link from "next/link"
import { Fragment } from "react"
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

function Inline({ text }: { text: string }) {
  const parts = text.split(INLINE)
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
          return <strong key={i}>{part.slice(2, -2)}</strong>
        }
        const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part)
        if (link) {
          const safe = checkUrl(link[2])
          if (!safe) return <Fragment key={i}>{link[1]}</Fragment>
          const cls = "underline underline-offset-4 hover:no-underline"
          if (safe.kind === "internal") {
            return (
              <Link key={i} href={safe.href} className={cls}>
                {link[1]}
              </Link>
            )
          }
          const isProgrambi = safe.host === "programbi.com" || safe.host.endsWith(".programbi.com")
          const content = new URL(safe.href).searchParams.get("utm_content") ?? undefined
          return (
            <a
              key={i}
              href={safe.href}
              target="_blank"
              rel="noopener noreferrer"
              className={cls}
              onClick={isProgrambi ? () => track("click_programbi", { section: "asistente", course: content }) : undefined}
            >
              {link[1]}
              <span className="sr-only"> (abre en una pestaña nueva)</span>
            </a>
          )
        }
        return <Fragment key={i}>{part}</Fragment>
      })}
    </>
  )
}

export function SafeText({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/).filter((b) => b.trim())
  return (
    <div className="space-y-3">
      {blocks.map((block, i) => {
        const lines = block.split("\n").filter((l) => l.trim())
        const bullets = lines.every((l) => /^\s*[-*]\s+/.test(l))
        const numbered = lines.every((l) => /^\s*\d+[.)]\s+/.test(l))
        if (bullets || numbered) {
          const Tag = numbered ? "ol" : "ul"
          return (
            <Tag key={i} className={numbered ? "list-decimal space-y-1 pl-5" : "list-disc space-y-1 pl-5"}>
              {lines.map((l, j) => (
                <li key={j}>
                  <Inline text={l.replace(/^\s*(?:[-*]|\d+[.)])\s+/, "")} />
                </li>
              ))}
            </Tag>
          )
        }
        return (
          <p key={i}>
            {lines.map((l, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                <Inline text={l} />
              </Fragment>
            ))}
          </p>
        )
      })}
    </div>
  )
}
