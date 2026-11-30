"use client"

import { PauseIcon, PlayIcon } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

interface BackgroundVideoProps {
  src: string
  srcWebm?: string | null
  poster?: string | null
  className?: string
  /** Muestra el botón de pausa (obligatorio si el video dura más de 5 s; WCAG 2.2.2). */
  controlsLabel?: string
}

// Video de fondo: sin audio, en loop, no se reproduce si la persona pidió menos movimiento
// y siempre tiene un botón para pausarlo.
export function BackgroundVideo({ src, srcWebm, poster, className, controlsLabel = "el video de fondo" }: BackgroundVideoProps) {
  const ref = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    const video = ref.current
    if (!video) return
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (reduce) return
    video.play().then(() => setPlaying(true)).catch(() => setPlaying(false))
  }, [])

  function toggle() {
    const video = ref.current
    if (!video) return
    if (video.paused) {
      video.play().then(() => setPlaying(true)).catch(() => {})
    } else {
      video.pause()
      setPlaying(false)
    }
  }

  return (
    <>
      <video
        ref={ref}
        className={cn("absolute inset-0 size-full object-cover", className)}
        poster={poster ?? undefined}
        muted
        loop
        playsInline
        preload="metadata"
        aria-hidden="true"
      >
        {srcWebm && <source src={srcWebm} type="video/webm" />}
        <source src={src} type="video/mp4" />
      </video>
      <button
        type="button"
        onClick={toggle}
        className="glass absolute right-4 bottom-4 z-10 inline-flex size-10 items-center justify-center rounded-full text-foreground"
        aria-label={playing ? `Pausar ${controlsLabel}` : `Reproducir ${controlsLabel}`}
      >
        {playing ? <PauseIcon className="size-4" aria-hidden="true" /> : <PlayIcon className="size-4" aria-hidden="true" />}
      </button>
    </>
  )
}
