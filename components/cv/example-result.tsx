import { ArrowUpRightIcon, CheckIcon } from "lucide-react"
import Link from "next/link"
import { SampleBadge } from "@/components/site/sample-badge"
import { NoData, SourceNote } from "@/components/site/source-note"
import { getCourse } from "@/data/programbi/cursos"
import { getCargo } from "@/lib/data/official"
import { salaryCells, salarySourceNote } from "@/lib/data/views"
import { formatCLP } from "@/lib/format"
import { programbiUrl } from "@/lib/programbi"

const EXAMPLE_CARGO = "analista-de-datos"

export function ExampleResult() {
  const cargo = getCargo(EXAMPLE_CARGO)
  if (!cargo) return null
  const cells = salaryCells(cargo.dataGroup.code)
  const courses = cargo.courses.slice(0, 3).map(getCourse)

  return (
    <div className="mt-6 overflow-hidden rounded-[1.5rem] border bg-background">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b px-4 py-4 sm:px-6">
        <p className="font-semibold">Postulación de analista de datos</p>
        <SampleBadge label="CV ficticio" />
      </div>
      <div className="grid gap-3 p-4 sm:grid-cols-2 sm:gap-4 sm:p-6">
        <div className="rounded-xl border bg-muted/35 p-4">
          <h3 className="text-xs font-semibold text-muted-foreground">Texto original</h3>
          <blockquote className="mt-3 text-sm leading-relaxed">
            <p className="font-medium">Vendedora, Tienda Ejemplo S.A.</p>
            <p className="text-muted-foreground">Marzo 2021 a 2024</p>
            <p className="mt-2">«Responsable de reportes de ventas».</p>
            <p className="mt-1 text-muted-foreground">Herramientas: Excel y redes sociales.</p>
          </blockquote>
        </div>
        <div className="rounded-xl border border-foreground/20 p-4">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold"><CheckIcon className="size-4" aria-hidden="true" /> Sugerencia de redacción</h3>
          <blockquote className="mt-3 text-sm leading-relaxed font-medium">
            «Preparé reportes de ventas de la tienda [frecuencia] para [equipo]».
          </blockquote>
          <p className="mt-2 text-sm text-muted-foreground">Completa lo que está entre corchetes con tus propios datos.</p>
          <p className="mt-2 text-sm text-muted-foreground">Unifica el formato de las fechas y revisa si el cargo objetivo aparece en tu CV.</p>
        </div>
      </div>
      <div className="grid gap-5 border-t p-4 sm:grid-cols-2 sm:gap-6 sm:p-6">
        <div>
          <h3 className="text-sm font-semibold">Sueldo de referencia del grupo</h3>
          <p className="mt-2 text-xl font-semibold tabular-nums">
            {cells?.p50 != null ? <>{formatCLP(cells.p50)} <span className="text-sm font-normal text-muted-foreground">líquidos al mes</span></> : <NoData />}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">{cargo.dataGroup.name}</p>
          {cells && <SourceNote note={salarySourceNote(cells.estimate)} className="mt-2" />}
          <Link href={`/sueldos/${cargo.slug}`} className="mt-2 inline-flex min-h-10 items-center gap-1.5 text-sm font-medium underline underline-offset-4 hover:no-underline">
            Ver ficha del cargo <ArrowUpRightIcon className="size-4" aria-hidden="true" />
          </Link>
        </div>
        <div>
          <h3 className="text-sm font-semibold">Habilidades que piden los avisos</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Los datos de SENCE SABE están pendientes. <Link href="/metodologia#habilidades" className="underline underline-offset-4">Ver metodología</Link>.
          </p>
          {courses.length > 0 && (
            <>
              <h4 className="mt-4 text-sm font-semibold">Cursos de ProgramBI relacionados con el cargo</h4>
              <ul className="mt-1">
                {courses.map((course) => (
                  <li key={course.id}>
                    <a href={programbiUrl("cv", course.path, cargo.slug)} target="_blank" rel="noopener"
                      data-track="click_programbi" data-section="cv" data-course={course.id}
                      className="inline-flex min-h-10 items-center gap-1 text-sm underline underline-offset-4 hover:no-underline">
                      {course.title} <span className="sr-only">(abre en una pestaña nueva)</span>
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
