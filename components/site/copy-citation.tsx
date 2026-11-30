"use client"

import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"

/** Botón que copia la cita al portapapeles y avisa con texto visible y anunciado. */
export function CopyCitation({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false)
  const [failed, setFailed] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setFailed(false)
    } catch {
      setFailed(true)
      setCopied(false)
    }
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      setCopied(false)
      setFailed(false)
    }, 2500)
  }

  return (
    <span className="inline-flex items-center gap-3">
      <Button type="button" variant="outline" size="sm" onClick={copy} aria-label={`Copiar cita de ${label}`}>
        Copiar cita
      </Button>
      <span role="status" aria-live="polite" className="text-sm text-muted-foreground">
        {copied ? "Copiada" : failed ? "No se pudo copiar. Selecciona el texto." : ""}
      </span>
    </span>
  )
}
