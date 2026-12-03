"use client"

// Portada editorial de MiApoyo: video de fondo a pantalla completa (escritorio 16:9 y celular 9:16)
// que se reproduce una vez y queda en el último cuadro, con titular en Instrument Serif y buscador central.
import { MotionConfig, motion } from "motion/react"
import { type ReactNode } from "react"
import { HeroBackgroundVideo } from "@/components/home/hero-video"

export function HomeHero({ search }: { search: ReactNode }) {
  const rise = (delay: number) => ({
    initial: { opacity: 0, y: 18 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.45, delay, ease: "easeOut" as const },
  })

  return (
    <MotionConfig reducedMotion="user">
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

        <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-start px-4 pt-24 pb-44 text-center sm:px-6 sm:pt-30 sm:pb-52 md:pt-28 md:pb-36 lg:pt-32 lg:pb-44">
          <h1
            id="hero-titulo"
            className="display max-w-4xl text-[clamp(2.75rem,8.5vw,5.75rem)] leading-[0.95] tracking-[-0.025em] text-[#111111]"
          >
            Buscar pega es difícil.
            <span className="block">
              Hacerlo sin datos, <em className="italic">peor</em>.
            </span>
          </h1>

          <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#262626] sm:mt-5 sm:text-lg">
            Consulta sueldos oficiales por cargo y región, arma tu currículum con 14 plantillas, crea alertas de empleo y resuelve dudas con el asistente laboral. Gratis.
          </p>

          <motion.div
            {...rise(0.1)}
            id="buscar"
            className="mt-7 w-full max-w-2xl scroll-mt-28 text-left will-change-[transform,opacity] sm:mt-8"
          >
            {search}
          </motion.div>
        </div>
      </section>
    </MotionConfig>
  )
}
