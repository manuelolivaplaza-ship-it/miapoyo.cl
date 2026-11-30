"use client"

import { ArrowUpRightIcon } from "lucide-react"
import { Progress } from "@/components/ui/progress"
import { getCourse } from "@/data/programbi/cursos"
import { track } from "@/lib/analytics"
import { programbiUrl } from "@/lib/programbi"
import type { Resume } from "@/lib/resume/model"
import { offerMatch, scoreResume } from "@/lib/resume/score"
import { OfferField } from "./resume-assistant"

export function ResumeReview({ resume, offer, onOffer }: { resume: Resume; offer: string; onOffer: (offer: string) => void }) {
  const { value, improvements } = scoreResume(resume)
  const compare = offer.trim() ? offerMatch(resume, offer) : null
  return (
    <div className="space-y-5 p-4">
      <section aria-label="Puntaje de CV" className="rounded-xl border bg-muted/50 p-3">
        <p className="text-xs font-medium">Puntaje de CV MiApoyo</p>
        <p className="mt-1 flex items-baseline gap-1"><strong className="text-3xl font-semibold tabular-nums">{value}</strong><span className="text-sm text-muted-foreground">/ 100</span></p>
        <Progress value={value} aria-label="Puntaje de CV MiApoyo" className="mt-2 h-1.5" />
        <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">Revisión editorial de contenido y estructura. Cada empresa aplica sus propios criterios.</p>
      </section>
      <section aria-label="Mejoras del currículum">
        <h3 className="text-sm font-semibold">{improvements.length ? "Qué puedes mejorar" : "Revisión completa"}</h3>
        {improvements.length ? (
          <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-muted-foreground">
            {improvements.map((fix) => <li key={fix}>{fix}</li>)}
          </ul>
        ) : <p className="mt-2 text-xs text-muted-foreground">Tu CV cumple los criterios revisados. Antes de enviarlo, comprueba que cada dato sea correcto.</p>}
      </section>
      <OfferField offer={offer} onChange={onOffer} />
      {compare && (
        <section aria-label="Calce con la oferta" className="space-y-2.5 border-t pt-4">
          <h3 className="text-sm font-semibold">{compare.percent === null ? "Faltan términos para comparar" : compare.percent + " % de calce textual"}</h3>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {compare.percent === null ? "Pega las funciones y los requisitos completos." : "Proporción de términos detectados en el aviso que aparecen en tu CV."}
          </p>
          {compare.present.length > 0 && <p className="text-xs"><strong>En tu CV</strong> {compare.present.join(", ")}.</p>}
          {compare.missing.length > 0 && (
            <>
              <p className="text-xs font-semibold">Palabras clave faltantes</p>
              <ul className="flex flex-wrap gap-1.5">
                {compare.missing.map((term) => <li key={term} className="rounded-full border px-2 py-1 text-xs">{term}</li>)}
              </ul>
              <p className="text-xs text-muted-foreground">Agrégalas únicamente si las puedes respaldar.</p>
            </>
          )}
          {compare.courses.length > 0 && (
            <div className="border-t pt-2">
              <p className="text-xs text-muted-foreground">Cursos de ProgramBI sobre herramientas que aparecen en este aviso.</p>
              <ul className="mt-1">
                {compare.courses.map(({ id, term }) => {
                  const course = getCourse(id)
                  return (
                    <li key={id}>
                      <a href={programbiUrl("cv_creador", course.path, id)}
                        onClick={() => track("cv_course_click", { course: id })}
                        target="_blank" rel="noopener noreferrer"
                        className="inline-flex min-h-10 items-center gap-1.5 text-xs font-medium underline underline-offset-3">
                        Curso de {term} <ArrowUpRightIcon className="size-3" aria-hidden="true" /><span className="sr-only"> (abre en una pestaña nueva)</span>
                      </a>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
