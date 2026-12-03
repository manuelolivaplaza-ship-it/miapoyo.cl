"use client"

import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

type VideoMode = "desktop" | "mobile"

interface NetworkInformationLike {
  saveData?: boolean
  effectiveType?: string
}

function isSlowOrSaveDataConnection(): boolean {
  if (typeof navigator === "undefined") return false
  const conn = (navigator as Navigator & { connection?: NetworkInformationLike }).connection
  if (!conn) return false
  if (conn.saveData) return true
  return conn.effectiveType === "slow-2g" || conn.effectiveType === "2g" || conn.effectiveType === "3g"
}

const DESKTOP_VIDEO = "/media/hero-home.mp4"
const MOBILE_VIDEO = "/media/hero-home-mobile.mp4"
const DESKTOP_POSTER = "/media/hero-home-poster.webp"
const DESKTOP_END = "/media/hero-home-end.webp"
const MOBILE_POSTER = "/media/hero-home-mobile-poster.webp"
const MOBILE_END = "/media/hero-home-mobile-end.webp"

/**
 * Video de fondo para el hero de la portada.
 * Carga una sola fuente según el ancho de pantalla (escritorio 16:9 o celular 9:16),
 * se reproduce una sola vez y queda congelado en el último cuadro al terminar.
 */
export function HeroBackgroundVideo() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [mode, setMode] = useState<VideoMode | null>(null)
  const [reducedMotion, setReducedMotion] = useState(false)
  const [skipVideo, setSkipVideo] = useState(false)

  useEffect(() => {
    const mqDesktop = window.matchMedia("(min-width: 768px)")
    const mqMotion = window.matchMedia("(prefers-reduced-motion: reduce)")

    const syncMode = () => setMode(mqDesktop.matches ? "desktop" : "mobile")
    const syncMotion = () => setReducedMotion(mqMotion.matches)
    const frame = requestAnimationFrame(() => {
      setSkipVideo(isSlowOrSaveDataConnection())
      syncMode()
      syncMotion()
    })

    mqDesktop.addEventListener("change", syncMode)
    mqMotion.addEventListener("change", syncMotion)
    return () => {
      cancelAnimationFrame(frame)
      mqDesktop.removeEventListener("change", syncMode)
      mqMotion.removeEventListener("change", syncMotion)
    }
  }, [])

  useEffect(() => {
    const video = videoRef.current
    if (!video || !mode) return

    if (reducedMotion) {
      video.pause()
      return
    }

    video.play().catch(() => {})
  }, [mode, reducedMotion])

  const desktopStill = reducedMotion ? DESKTOP_END : DESKTOP_POSTER
  const mobileStill = reducedMotion ? MOBILE_END : MOBILE_POSTER

  return (
    <div className="pointer-events-none absolute inset-0 -z-20 overflow-hidden bg-[#E9E9E7]">
      {/* Imagen SSR prioritaria (LCP) que coincide con la orientación del viewport */}
      <picture className="absolute inset-0 block size-full">
        <source media="(min-width: 768px)" srcSet={desktopStill} />
        <img
          src={mobileStill}
          alt=""
          width={1920}
          height={1080}
          fetchPriority="high"
          decoding="sync"
          className="size-full object-cover object-bottom md:object-center"
        />
      </picture>

      {/* Se monta una sola fuente de video según el viewport; sin loop para congelar el último cuadro */}
      {mode && !skipVideo && (
        <video
          ref={videoRef}
          key={mode}
          src={mode === "desktop" ? DESKTOP_VIDEO : MOBILE_VIDEO}
          poster={mode === "desktop" ? desktopStill : mobileStill}
          width={mode === "desktop" ? 1920 : 1080}
          height={mode === "desktop" ? 1080 : 1920}
          muted
          playsInline
          preload={reducedMotion ? "none" : "auto"}
          aria-hidden="true"
          className={cn(
            "absolute inset-0 size-full object-cover transition-opacity duration-300",
            mode === "mobile" ? "object-bottom" : "object-center",
            reducedMotion ? "opacity-0" : "opacity-100",
          )}
        />
      )}
    </div>
  )
}
