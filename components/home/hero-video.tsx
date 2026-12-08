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
const MOBILE_VIDEO = "/media/hero-home-mobile.mp4"
const DESKTOP_POSTER = "/media/hero-home-poster.webp"
const DESKTOP_END = "/media/hero-home-end.webp"
const MOBILE_POSTER = "/media/hero-home-mobile-poster.webp"
const MOBILE_END = "/media/hero-home-mobile-end.webp"

/**
 * Fondo para el hero de la portada.
 * Carga el video correspondiente al viewport y lo reproduce una vez.
 */
export function HeroBackgroundVideo() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [mode, setMode] = useState<"desktop" | "mobile" | null>(null)
  const [reducedMotion, setReducedMotion] = useState(false)

  useEffect(() => {
    const mqDesktop = window.matchMedia("(min-width: 768px)")
    const mqMotion = window.matchMedia("(prefers-reduced-motion: reduce)")

    const syncVideo = () => {
      const reduceMotion = mqMotion.matches
      const skipVideo = reduceMotion || isSlowOrSaveDataConnection()
      setReducedMotion(reduceMotion)
      setMode(skipVideo ? null : mqDesktop.matches ? "desktop" : "mobile")
    }
    const frame = requestAnimationFrame(syncVideo)
    mqDesktop.addEventListener("change", syncVideo)
    mqMotion.addEventListener("change", syncVideo)

    return () => {
      cancelAnimationFrame(frame)
      mqDesktop.removeEventListener("change", syncVideo)
      mqMotion.removeEventListener("change", syncVideo)
    }
  }, [])

  useEffect(() => {
    const video = videoRef.current
    if (video) video.play().catch(() => {})
  }, [mode])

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

      {mode && (
        <video
          key={mode}
          ref={videoRef}
          src={mode === "desktop" ? DESKTOP_VIDEO : MOBILE_VIDEO}
          poster={mode === "desktop" ? desktopStill : mobileStill}
          width={mode === "desktop" ? 1920 : 1080}
          height={mode === "desktop" ? 1080 : 1920}
          autoPlay
          muted
          playsInline
          preload="metadata"
          aria-hidden="true"
          className={cn(
            "absolute inset-0 size-full object-cover",
            mode === "desktop" ? "object-center" : "object-bottom",
          )}
        />
      )}
    </div>
  )
}
