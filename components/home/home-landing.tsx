import type { CSSProperties, ReactNode } from "react"
import { HeroParallaxLayers } from "@/components/home/hero-parallax"

export function HomeHero({ search }: { search: ReactNode }) {
  return (
    <section
      data-fullbleed-hero
      data-dark-hero
      data-cta-anchor
      aria-labelledby="hero-titulo"
      style={{ "--u": "clamp(13.2px, 1vw, 19.2px)" } as CSSProperties}
      className="relative isolate w-full max-md:bg-[linear-gradient(#fcfbf7_8%,#f4f3ee_31%,#c6daef_63%,#d9e6f3_81%,white)] md:h-[calc(118*var(--u))] md:overflow-x-clip md:bg-[#22201C]"
    >
      <HeroParallaxLayers />

      <div className="pointer-events-none relative mx-auto flex max-w-5xl flex-col items-center px-4 text-center max-md:min-h-[clamp(370px,56svh,520px)] max-md:pt-[clamp(78px,11svh,104px)] md:absolute md:inset-x-0 md:top-[max(5.25rem,calc(11.5*var(--u)))] md:z-20 md:px-6">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 -z-10 h-[68%] bg-[url('/media/hero-v2-clouds.webp')] bg-cover bg-position-[center_58%] opacity-90 [mask-image:linear-gradient(transparent,#000_44%,#000_72%,transparent)] md:hidden"
        />
        <div
          aria-hidden="true"
          className="absolute -inset-x-8 -inset-y-10 -z-10 hidden md:block"
          style={{
            background:
              "radial-gradient(closest-side, rgb(18 17 15 / 0.54) 0%, rgb(18 17 15 / 0.24) 58%, transparent 100%)",
          }}
        />
        <h1
          id="hero-titulo"
          className="display max-w-4xl text-[clamp(32px,11.25vw,54px)] leading-[0.97] tracking-[-0.025em] text-[#201f1b] md:text-[clamp(2.65rem,7.8vw,6.25rem)] md:leading-[0.98] md:tracking-[-0.028em] md:text-[#FAF9F6] md:[text-shadow:0_6px_34px_rgb(0_0_0/0.62),0_2px_10px_rgb(0_0_0/0.5)]"
        >
          Buscar trabajo es difícil.
          <span className="block">Hacerlo sin datos, <em className="italic">peor</em>.</span>
        </h1>
        <p className="mt-4 max-w-sm text-[clamp(14px,3.7vw,16px)] leading-relaxed text-balance text-[#484843] md:hidden">
          Encuentra empleos, compara sueldos y explora carreras en Chile.
        </p>
        <p className="mt-5 hidden max-w-2xl text-lg font-medium leading-relaxed text-[#F5F4F0] [text-shadow:0_2px_16px_rgb(0_0_0/0.78)] md:block">
          Consulta sueldos oficiales por cargo y región, arma tu currículum con 14 plantillas y activa alertas gratis.
        </p>
        <div
          aria-hidden="true"
          className="min-h-44 w-[min(86vw,45svh,400px)] flex-1 [mask-image:linear-gradient(#000_74%,transparent)] bg-[url('/media/hero-v2-desk-clean.webp')] bg-position-[center_0.5rem] bg-no-repeat [background-size:100%_auto] drop-shadow-[0_6px_12px_#492b1320] md:hidden"
        />
      </div>

      {/* Las nubes pasan por delante del escritorio y se funden con el fondo del Radar. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[clamp(180px,28svh,260px)] -scale-x-100 bg-[url('/media/hero-v2-clouds.webp')] bg-cover bg-center [mask-image:linear-gradient(transparent,#000_45%,#000_63%,transparent_98%)] md:hidden"
      />
      <div className="relative z-30 mx-auto max-md:-mt-5 max-md:px-5 max-md:pb-[clamp(40px,8svh,80px)] md:pointer-events-none md:flex md:h-full md:flex-col md:justify-end md:px-6 md:pb-12">
        <div
          id="buscar"
          className="pointer-events-auto mx-auto w-full max-w-2xl scroll-mt-28 text-left md:sticky md:bottom-8 md:drop-shadow-[0_20px_42px_rgb(0_0_0/0.42)]"
        >
          {search}
        </div>
      </div>
    </section>
  )
}
