"use client"

import { MinusIcon, PlusIcon, ScanIcon } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import type { Resume } from "@/lib/resume/model"
import { cn } from "@/lib/utils"
import { ResumePreview } from "./resume-preview"
import { PAGE, ScaledPaper } from "./scaled-paper"

// 100 % = la hoja A4 a tamaño real en pantalla (595 pt = 793 px a 96 ppp).
const ACTUAL_PX = Math.round((PAGE.width * 96) / 72)
const MIN = 0.25
const MAX = 1.6
const STEP = 0.1

// Mesa de trabajo del editor: la hoja sobre fondo oscuro, con zoom. Por defecto la hoja se ajusta
// al ancho disponible; los botones fijan un zoom propio hasta que se vuelve a «Ajustar».
export function EditorCanvas({ resume, className }: { resume: Resume; className?: string }) {
  const area = useRef<HTMLDivElement>(null)
  const paperArea = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState(0.8)
  const [zoom, setZoom] = useState<number | null>(null)

  useEffect(() => {
    const el = area.current
    const paper = paperArea.current
    if (!el || !paper) return
    const update = () => {
      const { paddingLeft, paddingRight } = getComputedStyle(paper)
      const available = el.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight) - 2
      setFit(Math.min(1.1, Math.max(MIN, Math.floor((available / ACTUAL_PX) * 100) / 100)))
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const current = zoom ?? fit
  const change = (delta: number) => setZoom(Math.min(MAX, Math.max(MIN, Math.round((current + delta) * 10) / 10)))

  return (
    <section aria-label="Vista previa del currículum" className={cn("dark relative flex min-h-0 flex-col bg-background text-foreground", className)}>
      <div ref={area} className="min-h-0 flex-1 overflow-auto bg-muted [scrollbar-gutter:stable]">
        <div ref={paperArea} className="flex min-w-fit justify-center px-4 pt-8 pb-28 sm:px-8">
          <div className="shrink-0 shadow-[0_30px_70px_-30px_rgb(0_0_0/0.75)]" style={{ width: Math.round(ACTUAL_PX * current) }}>
            <ScaledPaper grow>
              <ResumePreview resume={resume} variant="page" allPages />
            </ScaledPaper>
          </div>
        </div>
      </div>

      <div role="toolbar" aria-label="Zoom de la vista previa"
        className="absolute bottom-24 left-1/2 flex lg:bottom-5 -translate-x-1/2 items-center gap-0.5 rounded-full border bg-background/90 p-1 shadow-lg backdrop-blur">
        <Button type="button" variant="ghost" size="icon-sm" className="rounded-full" aria-label="Alejar" disabled={current <= MIN} onClick={() => change(-STEP)}>
          <MinusIcon aria-hidden="true" />
        </Button>
        <output aria-live="polite" className="w-12 text-center text-xs tabular-nums">{Math.round(current * 100)} %</output>
        <Button type="button" variant="ghost" size="icon-sm" className="rounded-full" aria-label="Acercar" disabled={current >= MAX} onClick={() => change(STEP)}>
          <PlusIcon aria-hidden="true" />
        </Button>
        <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
        <Button type="button" variant="ghost" size="sm" className="rounded-full" aria-pressed={zoom === null} onClick={() => setZoom(null)}>
          <ScanIcon aria-hidden="true" /> Ajustar
        </Button>
      </div>
    </section>
  )
}
