import { ArrowRightIcon, BellIcon, CalculatorIcon, FileTextIcon } from "lucide-react"
import Link from "next/link"
import type { CSSProperties, ReactNode } from "react"
import { HeroParallaxLayers } from "@/components/home/hero-parallax"

const shortcuts = [
  { href: "/alertas", icon: BellIcon, title: "Alertas de empleo", text: "Recibe ofertas según tu perfil." },
  { href: "/curriculum", icon: FileTextIcon, title: "Crea tu currículum", text: "Elige entre 14 plantillas gratis." },
  { href: "/herramientas/calculadora-sueldo-liquido", icon: CalculatorIcon, title: "Calcula tu sueldo líquido", text: "Estima cuánto recibirás al mes." },
]

export function HomeHero({ search }: { search: ReactNode }) {
  return (
    <section
      data-fullbleed-hero
      data-dark-hero
      data-cta-anchor
      aria-labelledby="hero-titulo"
      style={{ "--u": "clamp(13.2px, 1vw, 19.2px)" } as CSSProperties}
      className="relative isolate w-full max-md:min-h-[min(100svh,56rem)] md:h-[calc(118*var(--u))] md:overflow-x-clip md:bg-[#22201C]"
    >
      <HeroParallaxLayers />

      <div className="pointer-events-none relative mx-auto flex max-w-5xl flex-col items-center px-4 text-center max-md:isolate max-md:min-h-[clamp(280px,43svh,385px)] max-md:overflow-hidden max-md:bg-[linear-gradient(#fcfbf7_8%,#f4f3ee_40%,#c7d8eb)] max-md:pt-[clamp(70px,9.5svh,92px)] md:absolute md:inset-x-0 md:top-[max(5.25rem,calc(11.5*var(--u)))] md:z-20 md:px-6">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 -z-10 h-[73%] bg-[url('/media/hero-v2-clouds.webp')] bg-cover bg-position-[center_58%] opacity-[0.78] [mask-image:linear-gradient(transparent_4%,#000)] md:hidden"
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
          className="display max-w-4xl text-[clamp(40px,11.8vw,52px)] leading-[0.97] tracking-[-0.025em] text-[#201f1b] md:text-[clamp(2.65rem,7.8vw,6.25rem)] md:leading-[0.98] md:tracking-[-0.028em] md:text-[#FAF9F6] md:[text-shadow:0_6px_34px_rgb(0_0_0/0.62),0_2px_10px_rgb(0_0_0/0.5)]"
        >
          <span className="md:hidden">¿Cuánto se gana<br />en <em>tu cargo</em>?</span>
          <span className="hidden md:block">
            Buscar trabajo es difícil.
            <span className="block">Hacerlo sin datos, <em className="italic">peor</em>.</span>
          </span>
        </h1>
        <p className="mt-3 text-[clamp(13px,3.5vw,15px)] text-balance text-[#484843] md:hidden">
          Consulta sueldos por región con datos del INE.
        </p>
        <p className="mt-5 hidden max-w-2xl text-lg font-medium leading-relaxed text-[#F5F4F0] [text-shadow:0_2px_16px_rgb(0_0_0/0.78)] md:block">
          Consulta sueldos oficiales por cargo y región, arma tu currículum con 14 plantillas y activa alertas gratis.
        </p>
        <div
          aria-hidden="true"
          className="min-h-24 w-[min(75vw,36svh)] flex-1 bg-[url('/media/hero-v2-desk-clean.webp')] bg-position-[center_clamp(-10px,calc(10svh_-_74px),10px)] bg-no-repeat [background-size:100%_auto] drop-shadow-[0_6px_12px_#492b1320] md:hidden"
        />
      </div>

      {/* Un solo formulario conserva el cargo y la región al girar el teléfono. */}
      <div className="relative z-30 mx-auto max-md:-mt-[18px] max-md:rounded-t-3xl max-md:bg-background max-md:px-5 max-md:pt-5 md:pointer-events-none md:flex md:h-full md:flex-col md:justify-end md:px-6 md:pb-12">
        <div
          id="buscar"
          className="pointer-events-auto mx-auto w-full max-w-2xl scroll-mt-28 text-left md:sticky md:bottom-8 md:drop-shadow-[0_20px_42px_rgb(0_0_0/0.42)]"
        >
          {search}
        </div>
        <nav aria-label="Herramientas destacadas" className="mx-auto mt-[22px] max-w-2xl divide-y border-t pb-4 md:hidden">
          {shortcuts.map(({ href, icon: Icon, title, text }) => (
            <Link key={href} href={href} className="flex items-center gap-3.5 py-4 active:bg-muted">
              <Icon className="size-[22px] shrink-0 text-[#404549]" strokeWidth={1.6} aria-hidden="true" />
              <span>
                <span className="block font-semibold">{title}</span>
                <span className="mt-0.5 block text-[13px] text-muted-foreground">{text}</span>
              </span>
              <ArrowRightIcon className="ml-auto size-[18px] shrink-0" aria-hidden="true" />
            </Link>
          ))}
        </nav>
      </div>
    </section>
  )
}
