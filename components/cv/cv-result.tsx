"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { track } from "@/lib/analytics"
import type { CheckStatus, CvAnalysisResult, SalaryBlock } from "@/lib/ai/cv-types"
import { formatCLP } from "@/lib/format"
import { SourceLine } from "./source-line"

const STATUS_LABEL: Record<CheckStatus, string> = { ok: "Bien", revisar: "Revisar", info: "Dato" }

function Salary({ block }: { block: SalaryBlock }) {
  return (
    <div className="rounded-lg border p-4">
      <h4 className="text-sm font-medium">{block.scopeLabel}</h4>
      {block.p50 !== null ? (
        <p className="mt-1 text-2xl font-semibold tabular-nums">{formatCLP(block.p50)}</p>
      ) : (
        <p className="mt-1 text-muted-foreground">Sin dato suficiente</p>
      )}
      <p className="text-sm text-muted-foreground">
        {block.hasRange && block.p25 !== null && block.p75 !== null
          ? `Mediana del sueldo líquido mensual. Rango habitual: ${formatCLP(block.p25)} a ${formatCLP(block.p75)}.`
          : "Mediana del sueldo líquido mensual."}
      </p>
      <div className="mt-3">
        <SourceLine note={block.source} />
      </div>
    </div>
  )
}

export function CvResult({ result, onReset }: { result: CvAnalysisResult; onReset: () => void }) {
  const { cargo, ats, salary } = result
  return (
    <div className="space-y-7">
      <div className="border-b pb-5">
        <h3 className="text-xl font-semibold sm:text-2xl">Resultado para {cargo.name.toLowerCase()}</h3>
        <p className="mt-2 text-sm text-muted-foreground">Si quieres conservar las sugerencias, cópialas antes de cerrar esta página.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button asChild variant="outline"><Link href="/cv/crear/editor?modo=importar" prefetch={false}>Editar mi CV</Link></Button>
          <Button type="button" variant="ghost" onClick={onReset}>Analizar otro CV</Button>
        </div>
      </div>

      {result.flags.hiddenInstructions && (
        <p role="note" className="rounded-lg border border-dashed border-foreground/40 px-4 py-3 text-sm">
          Encontramos en el archivo texto que parece dirigido a una IA o a un evaluador automático. Lo ignoramos: no
          cambia este análisis. Considera borrarlo, porque algunos programas de selección lo penalizan.
        </p>
      )}

      <section aria-labelledby="r-legibilidad" className="space-y-4">
        <h3 id="r-legibilidad" className="text-xl font-semibold">
          Legibilidad del CV
        </h3>
        <p className="text-sm text-muted-foreground">
          Son revisiones de texto hechas por MiApoyo, una por una. No hay puntaje: ningún número representa lo que hace un
          sistema real de selección.
        </p>
        <ul className="divide-y rounded-lg border">
          {ats.checks.map((c) => (
            <li key={c.id} className="flex gap-3 p-4">
              <span
                className={
                  c.status === "ok"
                    ? "mt-0.5 h-6 shrink-0 rounded-md border border-foreground/60 px-2 text-xs font-medium leading-6"
                    : "mt-0.5 h-6 shrink-0 rounded-md border border-dashed border-foreground/60 px-2 text-xs font-medium leading-6"
                }
              >
                {STATUS_LABEL[c.status]}
              </span>
              <div>
                <p className="font-medium">{c.label}</p>
                <p className="text-sm text-muted-foreground">{c.detail}</p>
              </div>
            </li>
          ))}
        </ul>
        <div className="rounded-lg border p-4">
          <p className="font-medium">Términos del cargo en tu CV</p>
          <p className="mt-2 text-sm">
            <span className="font-medium">Aparecen:</span> {ats.keywords.present.length ? ats.keywords.present.join(", ") : "ninguno"}.
          </p>
          <p className="mt-1 text-sm">
            <span className="font-medium">No aparecen:</span> {ats.keywords.absent.length ? ats.keywords.absent.join(", ") : "ninguno"}.
          </p>
          <p className="mt-3 text-xs text-muted-foreground">{ats.keywords.method}</p>
        </div>
      </section>

      <section aria-labelledby="r-logros" className="space-y-4">
        <h3 id="r-logros" className="text-xl font-semibold">
          Logros mejor redactados
        </h3>
        {result.achievements.length === 0 ? (
          <p className="text-muted-foreground">
            No pudimos proponer reescrituras seguras con lo que dice tu CV. Describe cada cargo con verbo de acción, qué hiciste y
            qué resultado tuvo.
          </p>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              Usamos solo lo que dice tu CV. Lo que está entre corchetes es un dato que debes completar tú.
            </p>
            <ul className="space-y-4">
              {result.achievements.map((a, i) => (
                <li key={i} className="rounded-lg border p-4">
                  <p className="text-sm text-muted-foreground">Tu texto</p>
                  <p>{a.original}</p>
                  <p className="mt-3 text-sm text-muted-foreground">Sugerencia</p>
                  <p className="font-medium">{a.rewritten}</p>
                  {a.missing && <p className="mt-2 text-sm text-muted-foreground">Falta: {a.missing}</p>}
                </li>
              ))}
            </ul>
          </>
        )}
        {result.improvements.length > 0 && (
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {result.improvements.map((m, i) => (
              <li key={i}>{m.suggestion}</li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="r-sueldo" className="space-y-4">
        <h3 id="r-sueldo" className="text-xl font-semibold">
          Sueldo de referencia
        </h3>
        <p className="text-sm text-muted-foreground">
          Dato del grupo ocupacional «{salary.groupName}», no solo de {cargo.name.toLowerCase()}. Sueldo líquido, no bruto.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {salary.national ? (
            <Salary block={salary.national} />
          ) : (
            <p className="rounded-lg border p-4 text-muted-foreground">Sin dato nacional para este grupo.</p>
          )}
          {result.regionName &&
            (salary.region ? (
              <Salary block={salary.region} />
            ) : (
              <p className="rounded-lg border p-4 text-muted-foreground">Sin dato para {result.regionName}.</p>
            ))}
        </div>
        <Link href={result.links.sueldoHref} className="text-sm underline underline-offset-4 hover:no-underline">
          Ver la ficha de sueldo de {cargo.name.toLowerCase()}
        </Link>
      </section>

      <section aria-labelledby="r-habilidades" className="space-y-2">
        <h3 id="r-habilidades" className="text-xl font-semibold">
          Habilidades que piden los avisos
        </h3>
        <p>{result.skills.message}.</p>
        <Link href={result.skills.href} className="text-sm underline underline-offset-4 hover:no-underline">
          Por qué todavía no lo tenemos
        </Link>
      </section>

      {result.learn.courses.length > 0 && (
        <section aria-labelledby="r-aprender" className="space-y-3">
          <h3 id="r-aprender" className="text-xl font-semibold">
            Qué aprender
          </h3>
          <p className="text-sm text-muted-foreground">{result.learn.label}</p>
          <ul className="grid gap-3 sm:grid-cols-2">
            {result.learn.courses.map((c) => (
              <li key={c.id} className="rounded-lg border p-4">
                <p className="font-medium">{c.skill}</p>
                <p className="mt-1 text-sm text-muted-foreground">{c.useCase}</p>
                <a
                  href={c.href}
                  target="_blank"
                  rel="noopener"
                  onClick={() => track("click_programbi", { section: "cv", course: c.id, cargo: cargo.slug })}
                  className="mt-2 inline-block text-sm underline underline-offset-4 hover:no-underline"
                >
                  {c.title} en ProgramBI
                  <span className="sr-only"> (abre en una pestaña nueva)</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="text-sm text-muted-foreground">
        Para armar tu CV desde cero, lee la guía{" "}
        <Link href={result.links.guideHref} className="text-foreground underline underline-offset-4 hover:no-underline">
          {result.links.guideLabel}
        </Link>
        .
      </p>
    </div>
  )
}
