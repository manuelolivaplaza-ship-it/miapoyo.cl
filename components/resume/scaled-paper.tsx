"use client"

import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

// Hoja A4 (595 × 842 pt, la misma medida del PDF en lib/resume/export.ts) dibujada a su medida real
// y escalada al ancho del contenedor. Así la vista previa conserva las proporciones del archivo
// que se descarga en cualquier pantalla.
export const PAGE = { width: 595, height: 842 }

export function ScaledPaper({
  children,
  className,
  crop,
  grow = false,
}: {
  children: React.ReactNode
  className?: string
  /** Fracción de la altura de la hoja que se muestra (1 = hoja completa). Se ignora con `grow`. */
  crop?: number
  /** La hoja crece con el contenido en vez de cortarse en una página (editor). */
  grow?: boolean
}) {
  const frame = useRef<HTMLDivElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0)
  const [contentHeight, setContentHeight] = useState<number>(PAGE.height)

  useEffect(() => {
    const outer = frame.current
    const inner = sheet.current
    if (!outer || !inner) return
    const update = () => {
      setScale(outer.clientWidth / PAGE.width)
      if (grow) setContentHeight(Math.max(PAGE.height, inner.offsetHeight))
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(outer)
    if (grow) observer.observe(inner)
    return () => observer.disconnect()
  }, [grow])

  const visible = grow ? contentHeight : PAGE.height * (crop ?? 1)
  return (
    <div
      ref={frame}
      className={cn("relative w-full overflow-hidden bg-white", className)}
      style={grow && scale ? { height: contentHeight * scale } : { aspectRatio: `${PAGE.width} / ${visible}` }}
    >
      <div
        ref={sheet}
        className="absolute top-0 left-0 origin-top-left"
        style={{
          width: PAGE.width,
          height: grow ? undefined : PAGE.height,
          minHeight: PAGE.height,
          transform: `scale(${scale || 1})`,
          // Hasta medir el contenedor la hoja queda oculta, para no mostrarla a tamaño real un instante.
          visibility: scale ? "visible" : "hidden",
        }}
      >
        {children}
      </div>
    </div>
  )
}
