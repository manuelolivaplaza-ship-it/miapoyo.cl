"use client"

/**
 * Portada teatral de 2 actos de MiApoyo:
 * - Acto 1: estudio oscuro + montaña monumental de papeles con titular blanco sobre la escena.
 * - Acto 2: transición física hacia la sala luminosa con óvalo al cielo y cuña blanca hacia #herramientas.
 * - Buscador central flotante (sticky) que acompaña ambos actos y se suelta al entrar a la segunda sección.
 */
import { type CSSProperties, type ReactNode } from "react"
import { HeroParallaxLayers } from "@/components/home/hero-parallax"

export function HomeHero({ search }: { search: ReactNode }) {
  const stageStyle = {
    "--u": "clamp(13.2px, 1vw, 19.2px)",
    height: "calc(118 * var(--u))",
  } as CSSProperties

  return (
    <section
      data-fullbleed-hero
      data-dark-hero
      data-cta-anchor
      aria-labelledby="hero-titulo"
      style={stageStyle}
      className="relative isolate w-full overflow-x-clip bg-[#22201C]"
    >
      <HeroParallaxLayers />

      {/* Titular del Acto 1: ubicado más arriba para dejar despejado el escritorio debajo */}
      <div
        className="pointer-events-none absolute inset-x-0 z-20 mx-auto flex max-w-5xl flex-col items-center px-4 text-center sm:px-6"
        style={{ top: "max(5.25rem, calc(11.5 * var(--u)))" }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-8 -inset-y-10 -z-10"
          style={{
            background:
              "radial-gradient(closest-side, rgb(18 17 15 / 0.54) 0%, rgb(18 17 15 / 0.24) 58%, transparent 100%)",
          }}
        />
        <h1
          id="hero-titulo"
          className="display max-w-4xl text-[clamp(2.65rem,7.8vw,6.25rem)] leading-[0.98] tracking-[-0.028em] text-[#FAF9F6] [text-shadow:0_6px_34px_rgb(0_0_0/0.62),0_2px_10px_rgb(0_0_0/0.5)] max-[360px]:text-[2.25rem]"
        >
          Buscar trabajo es difícil.
          <span className="block">
            Hacerlo sin datos, <em className="italic">peor</em>.
          </span>
        </h1>

        <p className="mt-4 max-w-2xl text-sm font-medium leading-relaxed text-[#F5F4F0] [text-shadow:0_2px_16px_rgb(0_0_0/0.78)] sm:mt-5 sm:text-lg">
          Consulta sueldos oficiales por cargo y región, arma tu currículum con 14 plantillas y activa alertas gratis.
        </p>
      </div>

      {/* Buscador flotante (sticky): acompaña todo el recorrido Acto 1 -> Acto 2 y libera al llegar a la Sección 2 */}
      <div className="pointer-events-none relative z-30 flex h-full flex-col justify-end px-4 pb-8 sm:px-6 md:pb-12">
        <div
          id="buscar"
          className="pointer-events-auto sticky bottom-[5.25rem] mx-auto w-full max-w-2xl scroll-mt-28 text-left drop-shadow-[0_20px_42px_rgb(0_0_0/0.42)] md:bottom-8"
        >
          {search}
        </div>
      </div>
    </section>
  )
}
