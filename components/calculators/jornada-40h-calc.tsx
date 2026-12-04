"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { ArrowUpRightIcon, CalculatorIcon, RotateCcwIcon } from "lucide-react"
import { CalculatorShareBar } from "@/components/calculators/share-bar"
import { track } from "@/lib/analytics"
import { calcularJornada40Horas } from "@/lib/calculators/chile-laboral"
import { programbiUrl } from "@/lib/programbi"

const DEFAULT_FECHA = "2026-12-03"
const DEFAULT_JORNADA = "44"

export function Jornada40hCalc() {
  const searchParams = useSearchParams()
  const trackedRef = useRef(false)

  const [fechaInput, setFechaInput] = useState(() => {
    const p = searchParams.get("fecha")
    return p && /^\d{4}-\d{2}-\d{2}$/.test(p) ? p : DEFAULT_FECHA
  })
  const [jornadaInput, setJornadaInput] = useState(() => {
    const p = searchParams.get("actual")
    return p && Number(p) > 0 ? p : DEFAULT_JORNADA
  })

  useEffect(() => {
    const params = new URLSearchParams()
    if (fechaInput !== DEFAULT_FECHA) params.set("fecha", fechaInput)
    if (jornadaInput !== DEFAULT_JORNADA) params.set("actual", jornadaInput)

    const qs = params.toString()
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname
    window.history.replaceState(null, "", nextUrl)
  }, [fechaInput, jornadaInput])

  function markUsed() {
    if (!trackedRef.current) {
      trackedRef.current = true
      track("calc_use", { calculator: "jornada-ley-40-horas" })
    }
  }

  const result = useMemo(
    () =>
      calcularJornada40Horas({
        fechaReferencia: fechaInput,
        jornadaActual: Number(jornadaInput) || 44,
      }),
    [fechaInput, jornadaInput],
  )

  function handleReset() {
    setFechaInput(DEFAULT_FECHA)
    setJornadaInput(DEFAULT_JORNADA)
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
      <section aria-labelledby="datos-40h" className="rounded-2xl border border-black/[0.1] bg-background p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] pb-4">
          <div className="flex items-center gap-2">
            <CalculatorIcon className="size-4 text-foreground" aria-hidden="true" />
            <h2 id="datos-40h" className="text-lg font-semibold tracking-tight text-foreground">
              Consulta tu jornada y fecha
            </h2>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-black/[0.1] px-3 text-xs font-medium text-foreground transition-colors hover:bg-[#FAFAFA]"
          >
            <RotateCcwIcon className="size-3.5" aria-hidden="true" />
            <span>Restablecer</span>
          </button>
        </div>

        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="fecha-40h" className="block text-sm font-medium text-foreground">
              Fecha de referencia
            </label>
            <input
              id="fecha-40h"
              type="date"
              value={fechaInput}
              onChange={(e) => {
                markUsed()
                setFechaInput(e.target.value)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3.5 text-sm text-foreground focus:border-foreground focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="jornada-actual" className="block text-sm font-medium text-foreground">
              Tu jornada semanal actual (horas)
            </label>
            <input
              id="jornada-actual"
              type="number"
              min={1}
              max={60}
              step={0.5}
              inputMode="decimal"
              value={jornadaInput}
              onChange={(e) => {
                markUsed()
                setJornadaInput(e.target.value)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3.5 text-base text-foreground tabular-nums focus:border-foreground focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-6 rounded-xl border border-black/[0.08] bg-[#FAFAFA] p-4">
          <p className="text-xs font-semibold tracking-wide text-foreground uppercase">
            Calendario oficial Ley 21.561
          </p>
          <ul className="mt-2.5 space-y-1.5 text-xs text-muted-foreground">
            {result.calendario.map((etapa) => (
              <li key={etapa.desde} className="flex items-center justify-between gap-2">
                <span>
                  Desde {etapa.desde}
                  {etapa.hasta ? ` hasta ${etapa.hasta}` : " en adelante"}
                </span>
                <span className="font-semibold text-foreground">{etapa.horasSemanales} horas/sem</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div className="space-y-5 lg:sticky lg:top-24">
        <section
          aria-labelledby="resultado-40h"
          className="rounded-2xl border border-neutral-800 bg-[#121210] p-6 text-white shadow-[0_20px_50px_-24px_rgb(0_0_0/0.45)]"
        >
          <p className="text-xs font-semibold tracking-wider text-neutral-300 uppercase">
            Jornada máxima legal a la fecha
          </p>
          <p id="resultado-40h" className="display mt-2 text-4xl tracking-tight tabular-nums sm:text-5xl">
            {result.jornadaLegalVigente} horas
          </p>
          <p className="mt-2 text-sm text-neutral-300">
            Estado de tu jornada ({result.jornadaActual}h):{" "}
            <span className="font-medium text-white">
              {result.cumpleLey
                ? "Cumple con el máximo legal"
                : `Debes reducir ${result.horasAReducir} horas semanales`}
            </span>
          </p>

          <dl className="mt-6 space-y-2.5 border-t border-white/15 pt-4 text-sm">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-neutral-300">Horas a reducir por semana</dt>
              <dd className="font-medium text-white tabular-nums">{result.horasAReducir} h</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-neutral-300">Equivalente diario (5 días)</dt>
              <dd className="text-neutral-100 tabular-nums">{result.reduccionDiariaMinutos} min/día</dd>
            </div>
            {result.proximaEtapa && (
              <div className="flex items-center justify-between gap-4 border-t border-white/15 pt-2.5">
                <dt className="text-neutral-300">Próxima reducción ({result.proximaEtapa.desde})</dt>
                <dd className="font-medium text-white tabular-nums">
                  {result.proximaEtapa.horasSemanales} horas/sem
                </dd>
              </div>
            )}
          </dl>
        </section>

        <CalculatorShareBar
          slug="jornada-ley-40-horas"
          title="Cálculo Ley 40 Horas en MiApoyo"
          summary={`Al ${result.fechaReferencia}: máximo legal ${result.jornadaLegalVigente}h (tu jornada ${result.jornadaActual}h)`}
        />

        <div className="rounded-2xl border border-black/[0.1] bg-[#FAFAFA] p-5">
          <p className="text-sm font-medium text-foreground">
            Planifica turnos y dotación en Excel con ProgramBI
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Aprende a modelar mallas de turnos y horas semanales en Excel y Power BI.
          </p>
          <a
            href={programbiUrl("calculadora-40h", "/cursos/excel", "excel")}
            target="_blank"
            rel="noopener"
            data-track="click_programbi"
            data-section="calculadora-40h"
            data-course="excel"
            className="mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-full border border-foreground bg-foreground px-4 text-xs font-semibold text-background transition-colors hover:bg-foreground/90"
          >
            <span>Ver curso de Excel en ProgramBI</span>
            <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
            <span className="sr-only"> (abre en una pestaña nueva)</span>
          </a>
        </div>
      </div>
    </div>
  )
}
