/* eslint-disable @next/next/no-img-element */
"use client"

/**
 * Escenario teatral de 2 actos para la portada de MiApoyo (arquitectura multicapa
 * proporcional en unidades --u):
 * - Acto 1 (caos oscuro): pared carbón con grano, cascada infinita de hojas sin bordes
 *   cortados, montaña trasera monumental, escritorio de roble saturado que baja y se
 *   hunde detrás de la pila frontal al scrollear, y hojas laterales desenfocadas.
 * - Acto 2 (claridad luminosa): cielo azul + nubes espejadas sin costuras detrás del óvalo
 *   arquitectónico transparente, titular y el mismo escritorio de roble (ya ordenado)
 *   descendiendo suavemente sobre la alfombra, y cuña blanca curva hacia #herramientas.
 */
import { useEffect, useRef } from "react"

const FILM_GRAIN_SVG =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='4' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")"

const NEAR_MASK_STYLE = {
  WebkitMaskImage: "linear-gradient(180deg, #000 0%, #000 72%, transparent 98%)",
  maskImage: "linear-gradient(180deg, #000 0%, #000 72%, transparent 98%)",
}

export function HeroParallaxLayers() {
  const rootRef = useRef<HTMLDivElement>(null)
  const buriedDeskRef = useRef<HTMLDivElement>(null)
  const nearLeftRef = useRef<HTMLDivElement>(null)
  const nearRightRef = useRef<HTMLDivElement>(null)
  const act2GroupRef = useRef<HTMLDivElement>(null)
  const act2DeskRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = rootRef.current
    if (!root) return

    const mqReduce = window.matchMedia("(prefers-reduced-motion: reduce)")
    let rafId = 0

    const update = () => {
      rafId = 0
      const reduced = mqReduce.matches
      const rect = root.getBoundingClientRect()
      const totalH = Math.max(rect.height, 1300)
      const scrolled = Math.max(0, -rect.top)
      // Progreso 0..1 del descenso del escritorio saturado del Acto 1
      const act1P = Math.max(0, Math.min(1, scrolled / (totalH * 0.45)))
      // Progreso 0..1 de entrada del titular del Acto 2
      const act2P = Math.max(0, Math.min(1, (scrolled - totalH * 0.16) / (totalH * 0.34)))
      const act2Ease = 1 - Math.pow(1 - act2P, 3)
      // Progreso 0..1 del aterrizaje del escritorio limpio en el Acto 2 (continúa el descenso del Acto 1)
      const deskLandP = Math.max(0, Math.min(1, (scrolled - totalH * 0.22) / (totalH * 0.3)))
      const deskLandEase = 1 - Math.pow(1 - deskLandP, 3)

      if (reduced) {
        if (buriedDeskRef.current) buriedDeskRef.current.style.transform = "translate3d(-50%, 0, 0)"
        if (nearLeftRef.current) nearLeftRef.current.style.transform = "translate3d(-50%, 0, 0)"
        if (nearRightRef.current) nearRightRef.current.style.transform = "translate3d(-50%, 0, 0)"
        if (act2GroupRef.current) {
          act2GroupRef.current.style.transform = "translate3d(0, 0, 0)"
          act2GroupRef.current.style.opacity = "1"
        }
        if (act2DeskRef.current) {
          act2DeskRef.current.style.transform = "translate3d(-50%, 0, 0)"
          act2DeskRef.current.style.opacity = "1"
        }
        return
      }

      // Acto 1: el escritorio de roble saturado baja en línea recta y se hunde tras la pila frontal
      if (buriedDeskRef.current) {
        const sinkY = act1P * (totalH * 0.24)
        buriedDeskRef.current.style.transform = `translate3d(-50%, ${sinkY.toFixed(1)}px, 0)`
      }

      // Hojas laterales desenfocadas (z-8) con velocidades asimétricas
      const overallP = Math.max(0, Math.min(1, scrolled / (totalH * 0.72)))
      if (nearLeftRef.current) {
        const ly = overallP * (totalH * 0.09)
        const lx = -overallP * 22
        nearLeftRef.current.style.transform = `translate3d(calc(-50% + ${lx.toFixed(1)}px), ${ly.toFixed(1)}px, 0)`
      }
      if (nearRightRef.current) {
        const ry = overallP * (totalH * 0.07)
        const rx = overallP * 22
        nearRightRef.current.style.transform = `translate3d(calc(-50% + ${rx.toFixed(1)}px), ${ry.toFixed(1)}px, 0)`
      }

      // Acto 2: titular sobre el cielo entra suavemente desde arriba dentro del óvalo
      if (act2GroupRef.current) {
        const dropY = (1 - act2Ease) * -72
        const op = Math.max(0, Math.min(1, act2P * 1.5))
        act2GroupRef.current.style.transform = `translate3d(0, ${dropY.toFixed(1)}px, 0)`
        act2GroupRef.current.style.opacity = op.toFixed(3)
      }

      // Acto 2: el mismo escritorio de roble (ya limpio) continúa bajando hasta posarse en la alfombra
      if (act2DeskRef.current) {
        const deskDropY = (1 - deskLandEase) * -(totalH * 0.11)
        const deskOp = Math.max(0, Math.min(1, deskLandP * 2.2))
        act2DeskRef.current.style.transform = `translate3d(-50%, ${deskDropY.toFixed(1)}px, 0)`
        act2DeskRef.current.style.opacity = deskOp.toFixed(3)
      }
    }

    const schedule = () => {
      if (!rafId) rafId = window.requestAnimationFrame(update)
    }

    const desktop = window.matchMedia("(min-width: 48rem)")
    const stop = () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", schedule)
      mqReduce.removeEventListener("change", schedule)
      rafId = 0
    }
    const sync = () => {
      if (!desktop.matches) return stop()
      update()
      window.addEventListener("scroll", schedule, { passive: true })
      window.addEventListener("resize", schedule, { passive: true })
      mqReduce.addEventListener("change", schedule)
    }
    sync()
    desktop.addEventListener("change", sync)
    return () => {
      desktop.removeEventListener("change", sync)
      stop()
    }
  }, [])

  return (
    <div
      ref={rootRef}
      className="pointer-events-none absolute inset-0 hidden overflow-hidden bg-[#22201C] md:block"
    >
      {/* ===================== ACTO 1: FONDO DE ESTUDIO OSCURO + GRANO ===================== */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 isolate overflow-hidden"
        style={{ height: "calc(63.5 * var(--u))" }}
      >
        <div
          className="absolute inset-x-0 top-0"
          style={{
            height: "76%",
            background:
              "radial-gradient(ellipse 68% 60% at 50% 42%, #5A5854 0%, #3F3E3B 54%, #282724 100%)",
          }}
        />
        <div
          className="absolute inset-x-0 bottom-0"
          style={{
            height: "28%",
            background:
              "linear-gradient(180deg, #1E1D1A 0%, #26231E 55%, #383228 100%)",
          }}
        />
        <div
          className="absolute inset-0 z-[1] opacity-40 mix-blend-multiply"
          style={{ backgroundImage: FILM_GRAIN_SVG, backgroundRepeat: "repeat" }}
        />
      </div>

      {/* ===================== Z-1: CASCADA ORGÁNICA DE HOJAS (SIN BORDES CORTADOS) ===================== */}
      <div
        aria-hidden="true"
        className="absolute left-1/2 z-[1] -translate-x-1/2 overflow-hidden"
        style={{
          top: 0,
          width: "calc(30 * var(--u))",
          height: "calc(55 * var(--u))",
        }}
      >
        <div className="hero-papers-cascade-a absolute inset-x-0 top-0 will-change-transform">
          <img
            src="/media/hero-v2-papers-falling.webp"
            loading="lazy"
            alt=""
            width={720}
            height={1130}
            fetchPriority="high"
            decoding="sync"
            className="block h-auto w-full"
          />
        </div>
        <div className="hero-papers-cascade-b absolute inset-x-0 top-0 will-change-transform">
          <img
            src="/media/hero-v2-papers-falling.webp"
            loading="lazy"
            alt=""
            width={720}
            height={1130}
            decoding="async"
            className="block h-auto w-full -scale-x-100"
          />
        </div>
      </div>

      {/* ===================== Z-3 (ACTO 1): ESCRITORIO DE ROBLE SATURADO QUE DESCIENDE ===================== */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 z-[3] overflow-hidden"
        style={{ height: "calc(63 * var(--u))" }}
      >
        <div
          ref={buriedDeskRef}
          className="absolute top-[calc(28*var(--u))] left-1/2 w-[min(88vw,calc(34*var(--u)))] will-change-transform md:top-[calc(29*var(--u))]"
          style={{
            transform: "translate3d(-50%, 0, 0)",
          }}
        >
          <img
            src="/media/hero-v2-desk-buried.webp"
            loading="lazy"
            alt=""
            width={960}
            height={729}
            decoding="async"
            className="block h-auto w-full"
          />
        </div>
      </div>

      {/* ===================== Z-3 (ACTO 2): CIELO AZUL + NUBES SIN COSTURA DETRÁS DEL ÓVALO ===================== */}
      <div
        aria-hidden="true"
        className="absolute left-1/2 z-[2] -translate-x-1/2 bg-[#ECEAE4]"
        style={{
          top: "calc(63 * var(--u))",
          width: "calc(100 * var(--u))",
          height: "calc(55 * var(--u))",
        }}
      />
      <div
        aria-hidden="true"
        className="absolute left-1/2 z-[3] -translate-x-1/2 overflow-hidden"
        style={{
          top: "calc(68 * var(--u))",
          width: "calc(74 * var(--u))",
          height: "calc(30 * var(--u))",
          background:
            "linear-gradient(180deg, #102B5C 0%, #194589 55%, #3774BE 100%)",
        }}
      >
        {/* Segunda copia espejada (-scale-x-100) + object-cover + máscara superior suave: 0 costuras */}
        <div
          className="hero-clouds-drift absolute inset-x-0 flex w-[200%] opacity-90 will-change-transform"
          style={{
            bottom: "-10%",
            height: "100%",
            WebkitMaskImage: "linear-gradient(180deg, transparent 0%, transparent 26%, #000 56%)",
            maskImage: "linear-gradient(180deg, transparent 0%, transparent 26%, #000 56%)",
          }}
        >
          <img
            src="/media/hero-v2-clouds.webp"
            alt=""
            width={1920}
            height={1080}
            loading="lazy"
            decoding="async"
            fetchPriority="low"
            className="block h-full w-1/2 object-cover object-bottom"
          />
          <img
            src="/media/hero-v2-clouds.webp"
            alt=""
            width={1920}
            height={1080}
            loading="lazy"
            decoding="async"
            fetchPriority="low"
            className="block h-full w-1/2 -scale-x-100 object-cover object-bottom"
          />
        </div>
        {/* Velo sutil azul arriba para contraste alto del titular blanco */}
        <div
          className="absolute inset-x-0 top-0 h-[62%]"
          style={{
            background:
              "linear-gradient(180deg, rgb(14 38 82 / 0.72) 0%, rgb(18 48 98 / 0.42) 58%, transparent 100%)",
          }}
        />
      </div>

      {/* ===================== Z-5 (ACTO 2): SALA ARQUITECTÓNICA CON ÓVALO TRANSPARENTE ===================== */}
      <div
        aria-hidden="true"
        className="absolute left-1/2 z-[5] -translate-x-1/2"
        style={{
          top: "calc(62 * var(--u))",
          width: "calc(100 * var(--u))",
        }}
      >
        <img
          src="/media/hero-v2-room.webp"
          alt=""
          width={1920}
          height={1080}
          loading="lazy"
          decoding="async"
          fetchPriority="low"
          className="block h-auto w-full"
        />
      </div>

      {/* ===================== Z-6: PILA DELANTERA (MÁS COMPACTA EN CELULAR PARA NO TAPAR EL ESCRITORIO) ===================== */}
      <div
        aria-hidden="true"
        className="absolute top-[calc(23*var(--u))] left-1/2 z-[6] w-[calc(94*var(--u))] origin-bottom -translate-x-1/2 scale-y-[0.74] md:top-[calc(14.5*var(--u))] md:w-[calc(104*var(--u))] md:scale-y-100"
      >
        <img
          src="/media/hero-v2-pile-front.webp"
          loading="lazy"
          alt=""
          width={1920}
          height={1080}
          decoding="async"
          fetchPriority="low"
          className="block h-auto w-full"
        />
      </div>

      {/* ===================== Z-7 (ACTO 2): TITULAR EN EL CIELO + MISMO ESCRITORIO YA LIMPIO ===================== */}
      <div
        className="absolute inset-x-0 z-[7] overflow-hidden"
        style={{
          top: "calc(65 * var(--u))",
          height: "calc(53 * var(--u))",
        }}
      >
        <div
          ref={act2GroupRef}
          className="absolute inset-x-0 top-0 mx-auto flex flex-col items-center px-4 text-center will-change-transform"
          style={{
            paddingTop: "calc(8.5 * var(--u))",
          }}
        >
          <p className="display max-w-3xl text-[clamp(2.35rem,6vw,5.25rem)] leading-[0.98] tracking-[-0.025em] text-[#FAF9F6] [text-shadow:0_4px_26px_rgb(8_20_48/0.62)]">
            Sin ruido.
            <span className="block">
              Solo datos <em className="italic">reales</em>.
            </span>
          </p>
          <p className="mt-3 max-w-xl text-sm font-medium leading-relaxed text-[#F2F5FA] [text-shadow:0_2px_16px_rgb(8_20_48/0.72)] sm:mt-4 sm:text-lg">
            Compara sueldos líquidos del INE y deja que tu Radar filtre solo los avisos que sí calzan contigo.
          </p>
        </div>

        <div
          ref={act2DeskRef}
          aria-hidden="true"
          className="absolute top-[calc(27.5*var(--u))] left-1/2 w-[min(88vw,calc(34*var(--u)))] will-change-transform md:top-[calc(26.5*var(--u))]"
          style={{
            transform: "translate3d(-50%, 0, 0)",
          }}
        >
          <img
            src="/media/hero-v2-desk-clean.webp"
            alt=""
            width={960}
            height={729}
            loading="lazy"
            decoding="async"
            fetchPriority="low"
            className="block h-auto w-full"
          />
        </div>
      </div>

      {/* ===================== Z-8: HOJAS DESENFOCADAS EN BORDES CON MÁSCARA SUAVE (SOLO ESCRITORIO) ===================== */}
      <div
        ref={nearLeftRef}
        aria-hidden="true"
        className="absolute left-1/2 z-[8] hidden will-change-transform md:block"
        style={{
          top: 0,
          width: "calc(108 * var(--u))",
          transform: "translate3d(-50%, 0, 0)",
          ...NEAR_MASK_STYLE,
        }}
      >
        <picture>
          <source media="(min-width: 768px)" srcSet="/media/hero-v2-near-left.webp" />
          <img
            src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"
            alt=""
            width={1920}
            height={1080}
            loading="lazy"
            decoding="async"
            fetchPriority="low"
            className="block h-auto w-full"
          />
        </picture>
      </div>
      <div
        ref={nearRightRef}
        aria-hidden="true"
        className="absolute left-1/2 z-[8] hidden will-change-transform md:block"
        style={{
          top: 0,
          width: "calc(108 * var(--u))",
          transform: "translate3d(-50%, 0, 0)",
          ...NEAR_MASK_STYLE,
        }}
      >
        <picture>
          <source media="(min-width: 768px)" srcSet="/media/hero-v2-near-right.webp" />
          <img
            src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"
            alt=""
            width={1920}
            height={1080}
            loading="lazy"
            decoding="async"
            fetchPriority="low"
            className="block h-auto w-full"
          />
        </picture>
      </div>

      {/* ===================== Z-9: CUÑA CURVA BLANCA HACIA LA SEGUNDA SECCIÓN ===================== */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 110"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 -bottom-px z-[9] block h-[clamp(48px,7vw,108px)] w-full text-background"
      >
        <path
          d="M0,0 Q360,72 720,104 Q1080,72 1440,0 L1440,110 L0,110 Z"
          fill="currentColor"
        />
      </svg>
    </div>
  )
}
