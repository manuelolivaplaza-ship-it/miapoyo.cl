"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import type { Resume } from "@/lib/resume/model"
import type { PDFDocumentLoadingTask, RenderTask } from "pdfjs-dist"
import { cn } from "@/lib/utils"

export function ReactivePreview({
  resume, allPages, fallback,
}: { resume: Resume; allPages: boolean; fallback: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  const preview = useRef<HTMLDivElement>(null)
  const [activated, setActivated] = useState(false)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (activated || !root.current) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setActivated(true)
    }, { rootMargin: "180px" })
    observer.observe(root.current)
    return () => observer.disconnect()
  }, [activated])

  useEffect(() => {
    if (!activated) return
    let cancelled = false
    let loading: PDFDocumentLoadingTask | undefined
    let rendering: RenderTask | undefined

    async function draw() {
      try {
        const [{ renderReactivePdf }, { getDocument, GlobalWorkerOptions }] = await Promise.all([
          import("@/lib/resume/export"), import("pdfjs-dist"),
        ])
        // Mismo pdf.js y worker que el editor (vendor/reactive-resume/web/src/components/resume/pdf-canvas.tsx).
        GlobalWorkerOptions.workerSrc = "/vendor/pdfjs/pdf.worker.min.mjs"
        if (cancelled) return
        const bytes = await (await renderReactivePdf(resume)).arrayBuffer()
        if (cancelled) return
        loading = getDocument({ data: new Uint8Array(bytes), useSystemFonts: true })
        const document = await loading.promise
        if (cancelled) return
        const canvases = []
        const pageCount = allPages ? document.numPages : 1
        for (let index = 1; index <= pageCount; index++) {
          const page = await document.getPage(index)
          if (cancelled) return
          const viewport = page.getViewport({ scale: allPages ? 1.8 : 1 })
          const canvas = window.document.createElement("canvas")
          canvas.width = Math.ceil(viewport.width)
          canvas.height = Math.ceil(viewport.height)
          canvas.className = "block h-auto w-full bg-white"
          rendering = page.render({ canvas, viewport })
          await rendering.promise
          if (cancelled) return
          rendering = undefined
          canvases.push(canvas)
        }
        preview.current?.replaceChildren(...canvases)
        setReady(true)
        setFailed(false)
      } catch {
        if (!cancelled) {
          setReady(false)
          setFailed(true)
        }
      } finally {
        await loading?.destroy().catch(() => undefined)
      }
    }

    const timer = window.setTimeout(() => void draw(), allPages ? 160 : 0)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
      rendering?.cancel()
    }
  }, [activated, allPages, resume])

  return (
    <div ref={root} className="relative w-full" data-reactive-preview={ready ? "ready" : failed ? "fallback" : "pending"}>
      <div ref={preview} aria-hidden="true" className={cn(ready ? "block" : "hidden", allPages && "space-y-3 bg-neutral-300")} />
      <div className={ready ? "sr-only" : undefined}>{fallback}</div>
      {failed && allPages && <p className="bg-white px-4 pb-4 text-xs text-neutral-600">Vista previa de texto. Descarga el PDF para revisar el diseño.</p>}
    </div>
  )
}
