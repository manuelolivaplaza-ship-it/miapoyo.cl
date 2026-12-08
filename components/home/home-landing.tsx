"use client"

// Portada editorial de MiApoyo: video de fondo a pantalla completa (escritorio 16:9 y celular 9:16)
// que se reproduce una vez y queda en el último cuadro, con titular en Instrument Serif y buscador central.
import { type ReactNode } from "react"
import { HeroBackgroundVideo } from "@/components/home/hero-video"

export function HomeHero({ search }: { search: ReactNode }) {
  return (
    <section
      data-fullbleed-hero
      data-cta-anchor
      aria-labelledby="hero-titulo"
      className="relative isolate flex min-h-[100dvh] flex-col overflow-x-clip bg-[#EAEAE8]"
    >
      <HeroBackgroundVideo />

      {/* Velo editorial claro: asegura contraste AA/AAA arriba y deja ver el montículo de papeles abajo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgb(246_246_244/0.84)_0%,rgb(246_246_244/0.74)_34%,rgb(246_246_244/0.30)_58%,rgb(246_246_244/0.02)_78%,rgb(255_255_255/0.9)_96%,rgb(255_255_255/1)_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 hidden bg-[radial-gradient(ellipse_58%_38%_at_50%_30%,rgb(248_248_246/0.58)_0%,transparent_76%)] md:block"
      />

      <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col items-center px-4 pt-[clamp(7rem,17svh,9.5rem)] pb-[clamp(6rem,19svh,11rem)] text-center sm:px-6 md:pt-[clamp(8rem,19svh,12rem)]">
        <h1
          id="hero-titulo"
          className="display max-w-4xl text-[clamp(2.5rem,8.5vw,5.75rem)] leading-[1.02] tracking-[-0.025em] text-[#111111] max-[360px]:text-[2.125rem]"
        >
          Buscar pega es difícil.
          <span className="block">
            Hacerlo sin datos, <em className="italic">peor</em>.
          </span>
        </h1>

        <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#262626] max-[360px]:text-sm sm:mt-6 sm:text-lg">
          Consulta sueldos oficiales por cargo y región, arma tu currículum con 14 plantillas, crea alertas de empleo y resuelve dudas con el asistente laboral. Gratis.
        </p>

        <div
          id="buscar"
          className="mt-9 w-full max-w-2xl scroll-mt-28 text-left motion-safe:animate-[reveal-up_450ms_ease-out_100ms_both] md:mt-11"
        >
          {search}
        </div>
      </div>
    </section>
  )
}
