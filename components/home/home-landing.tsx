import type { ReactNode } from "react"

export function HomeHero({ search }: { search: ReactNode }) {
  return (
    <section
      data-fullbleed-hero
      data-cta-anchor
      aria-labelledby="hero-titulo"
      className="relative isolate w-full bg-[linear-gradient(#fcfbf7_8%,#f4f3ee_31%,#c6daef_63%,#d9e6f3_81%,white)]"
    >
      <div className="pointer-events-none relative mx-auto flex min-h-[clamp(370px,56svh,520px)] flex-col items-center px-4 pt-[clamp(78px,11svh,104px)] text-center md:min-h-0 md:pt-[clamp(96px,13svh,148px)]">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 -z-10 h-[68%] bg-[url('/media/hero-v2-clouds.webp')] bg-cover bg-position-[center_58%] opacity-90 [mask-image:linear-gradient(transparent,#000_44%,#000_72%,transparent)] md:h-[64%] md:bg-position-[center_45%]"
        />
        <h1
          id="hero-titulo"
          className="display text-[clamp(32px,11.25vw,54px)] leading-[0.97] tracking-[-0.025em] text-[#201f1b] md:text-[clamp(58px,min(7.6vw,10.8svh),112px)]"
        >
          Buscar trabajo es difícil.
          <span className="block">Hacerlo sin datos, <em className="italic">peor</em>.</span>
        </h1>
        <p className="mt-4 max-w-sm text-[clamp(14px,3.7vw,16px)] leading-relaxed text-balance text-[#484843] md:mt-5 md:max-w-2xl md:text-lg">
          Encuentra empleos, compara sueldos y explora carreras en Chile.
        </p>
        <div
          aria-hidden="true"
          className="min-h-44 w-[min(86vw,45svh,400px)] flex-1 bg-[url('/media/hero-v2-desk-clean.webp')] bg-position-[center_0.5rem] bg-no-repeat [background-size:100%_auto] drop-shadow-[0_6px_12px_#492b1320] [mask-image:linear-gradient(#000_74%,transparent)] md:mt-3 md:aspect-[1.52] md:w-[clamp(310px,min(53vw,54svh),620px)] md:flex-none"
        />
      </div>

      {/* Las nubes pasan por delante del escritorio y se funden con el fondo del Radar. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[clamp(180px,28svh,260px)] -scale-x-100 bg-[url('/media/hero-v2-clouds.webp')] bg-cover bg-center [mask-image:linear-gradient(transparent,#000_45%,#000_63%,transparent_98%)] md:h-[clamp(225px,36svh,410px)] md:bg-position-[center_40%]"
      />
      <div id="buscar" className="relative z-10 mx-auto -mt-5 max-w-2xl scroll-mt-28 px-5 pb-[clamp(40px,8svh,80px)] text-left md:-mt-10 md:pb-[clamp(64px,12svh,144px)]">
        {search}
      </div>
    </section>
  )
}
