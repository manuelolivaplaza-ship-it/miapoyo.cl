"use client"

import {
  BarChart3Icon,
  BookOpenIcon,
  BriefcaseBusinessIcon,
  CompassIcon,
  FileTextIcon,
  RotateCcwIcon,
  TrendingUpIcon,
} from "lucide-react"
import Link from "next/link"

const QUICK_LINKS = [
  {
    href: "/sueldos",
    title: "Sueldos en Chile",
    text: "Medianas líquidas y tramos P10 al P90 por cargo y región.",
    icon: TrendingUpIcon,
  },
  {
    href: "/empleos",
    title: "Buscar empleos",
    text: "Avisos vigentes cruzados con referencias salariales del INE.",
    icon: BriefcaseBusinessIcon,
  },
  {
    href: "/carreras",
    title: "Carreras",
    text: "En qué cargos trabajan los titulados y salidas por región.",
    icon: CompassIcon,
  },
  {
    href: "/curriculum",
    title: "Currículum gratis",
    text: "Crea o analiza tu CV en 14 plantillas sin marcas de agua.",
    icon: FileTextIcon,
  },
  {
    href: "/datos/desempleo",
    title: "Datos de desempleo",
    text: "Cifras oficiales de desocupación, informalidad y empleo.",
    icon: BarChart3Icon,
  },
  {
    href: "/guias",
    title: "Guías laborales",
    text: "Entrevista, finiquito, contrato y derechos explicados claro.",
    icon: BookOpenIcon,
  },
]

export default function Error({
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <div className="bg-[radial-gradient(ellipse_80%_55%_at_25%_0%,#F3F3F0_0%,#FFFFFF_75%)]">
      <div role="alert" className="mx-auto w-full max-w-[90rem] px-4 py-14 sm:px-6 sm:py-20 lg:px-12">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-black/[0.09] bg-background/90 px-3.5 py-1 text-xs font-medium text-muted-foreground shadow-2xs">
            <span className="size-1.5 rounded-full bg-destructive" aria-hidden="true" />
            <span>Inconveniente temporal · Error de carga</span>
          </div>

          <p className="display mt-6 text-[clamp(3.25rem,9vw,5.75rem)] leading-[0.9] tracking-[-0.03em] text-foreground">
            Ups.
          </p>

          <h1 className="display mt-3 text-[clamp(2rem,4.5vw,3.25rem)] leading-[0.98] tracking-[-0.025em] text-foreground">
            Algo falló al <em className="italic">cargar esta vista</em>
          </h1>

          <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground">
            Puede tratarse de un problema momentáneo de conexión o de una actualización en curso. Prueba recargar esta
            sección o sigue explorando otras herramientas de MiApoyo.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={reset}
              className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#121210] px-6 text-sm font-medium text-white transition-colors hover:bg-[#121210]/85"
            >
              <RotateCcwIcon className="size-4" aria-hidden="true" />
              <span>Reintentar</span>
            </button>
            <Link
              href="/"
              className="inline-flex min-h-12 items-center rounded-full border border-black/[0.12] bg-background px-5 text-sm font-medium text-foreground transition-colors hover:border-foreground"
            >
              Ir al inicio
            </Link>
          </div>
        </div>

        <section aria-labelledby="accesos-error" className="mt-14 border-t border-black/[0.08] pt-10">
          <h2 id="accesos-error" className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
            Seguir explorando MiApoyo
          </h2>
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {QUICK_LINKS.map((item) => {
              const Icon = item.icon
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="group flex h-full items-start gap-3.5 rounded-2xl border border-black/[0.09] bg-background p-5 transition-colors hover:border-foreground/35 hover:bg-[#FAFAFA]"
                  >
                    <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-black/[0.08] bg-[#FAFAFA] text-foreground transition-colors group-hover:bg-[#121210] group-hover:text-white">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground">{item.title}</p>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{item.text}</p>
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      </div>
    </div>
  )
}
