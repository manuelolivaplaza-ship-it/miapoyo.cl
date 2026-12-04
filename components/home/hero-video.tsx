"use client"

import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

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
const DESKTOP_POSTER = "/media/hero-home-poster.webp"
const DESKTOP_END = "/media/hero-home-end.webp"
const MOBILE_POSTER = "/media/hero-home-mobile-poster.webp"
const MOBILE_END = "/media/hero-home-mobile-end.webp"

/**
 * Fondo para el hero de la portada.
 * En celular muestra siempre el poster estático prioritario (cero descarga/decodificación de video).
 * En escritorio carga el video en idle si no hay prefers-reduced-motion ni ahorro de datos.
 */
export function HeroBackgroundVideo() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [loadDesktopVideo, setLoadDesktopVideo] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(false)

  useEffect(() => {
    const mqDesktop = window.matchMedia("(min-width: 768px)")
    const mqMotion = window.matchMedia("(prefers-reduced-motion: reduce)")

    const onMotionChange = () => setReducedMotion(mqMotion.matches)
    mqMotion.addEventListener("change", onMotionChange)

    if (!mqDesktop.matches || mqMotion.matches || isSlowOrSaveDataConnection()) {
      return () => mqMotion.removeEventListener("change", onMotionChange)
    }

    const scheduleLoad = () => {
      setReducedMotion(mqMotion.matches)
      setLoadDesktopVideo(true)
    }
    const idleId =
      typeof window.requestIdleCallback === "function"
        ? window.requestIdleCallback(scheduleLoad, { timeout: 1500 })
        : window.setTimeout(scheduleLoad, 900)

    return () => {
      mqMotion.removeEventListener("change", onMotionChange)
      if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idleId)
      else window.clearTimeout(idleId)
    }
  }, [])

  useEffect(() => {
    const video = videoRef.current
    if (!video || !loadDesktopVideo) return

    if (reducedMotion) {
      video.pause()
      return
    }

    video.play().catch(() => {})
  }, [loadDesktopVideo, reducedMotion])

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

      {/* Video diferido solo en escritorio tras idle; sin loop para congelar el último cuadro */}
      {loadDesktopVideo && !reducedMotion && (
        <video
          ref={videoRef}
          src={DESKTOP_VIDEO}
          poster={desktopStill}
          width={1920}
          height={1080}
          muted
          playsInline
          preload="metadata"
          aria-hidden="true"
          className={cn(
            "absolute inset-0 hidden size-full object-cover object-center transition-opacity duration-300 md:block",
            reducedMotion ? "opacity-0" : "opacity-100",
          )}
        />
      )}
    </div>
  )
}
