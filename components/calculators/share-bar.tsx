"use client"

import { useState } from "react"
import { CheckIcon, CopyIcon, MessageCircleIcon, PrinterIcon } from "lucide-react"
import { track } from "@/lib/analytics"

interface CalculatorShareBarProps {
  /** Slug de la calculadora para analytics (ej. "sueldo-liquido"). */
  slug: string
  /** Titulo corto del calculo para compartir por WhatsApp. */
  title: string
  /** Resumen breve opcional del resultado calculado. */
  summary?: string
}

export function CalculatorShareBar({ slug, title, summary }: CalculatorShareBarProps) {
  const [copied, setCopied] = useState(false)

  function getCurrentUrl(): string {
    if (typeof window === "undefined") return ""
    return window.location.href
  }

  async function handleCopy() {
    const url = getCurrentUrl()
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      track("calc_use", { calculator: slug, action: "copy_url" })
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // Fallback si clipboard no esta disponible
    }
  }

  function handlePrint() {
    track("calc_use", { calculator: slug, action: "print_pdf" })
    window.print()
  }

  function handleWhatsApp() {
    track("calc_use", { calculator: slug, action: "share_whatsapp" })
    const url = getCurrentUrl()
    const text = summary ? `${title}: ${summary} (${url})` : `${title} (${url})`
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer")
  }

  return (
    <div
      className="flex flex-wrap items-center gap-2 print:hidden"
      role="group"
      aria-label="Compartir o imprimir resultado"
    >
      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-black/[0.14] bg-background px-3.5 text-xs font-medium text-foreground transition-colors hover:bg-[#FAFAFA]"
      >
        {copied ? (
          <>
            <CheckIcon className="size-3.5 text-foreground" aria-hidden="true" />
            <span>Enlace copiado</span>
          </>
        ) : (
          <>
            <CopyIcon className="size-3.5 text-foreground" aria-hidden="true" />
            <span>Copiar enlace</span>
          </>
        )}
      </button>

      <button
        type="button"
        onClick={handlePrint}
        className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-black/[0.14] bg-background px-3.5 text-xs font-medium text-foreground transition-colors hover:bg-[#FAFAFA]"
      >
        <PrinterIcon className="size-3.5 text-foreground" aria-hidden="true" />
        <span>Imprimir / PDF</span>
      </button>

      <button
        type="button"
        onClick={handleWhatsApp}
        className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-black/[0.14] bg-background px-3.5 text-xs font-medium text-foreground transition-colors hover:bg-[#FAFAFA]"
      >
        <MessageCircleIcon className="size-3.5 text-foreground" aria-hidden="true" />
        <span>WhatsApp</span>
      </button>
    </div>
  )
}
