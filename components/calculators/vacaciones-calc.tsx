"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { ArrowUpRightIcon, CalculatorIcon, RotateCcwIcon } from "lucide-react"
import { CalculatorShareBar } from "@/components/calculators/share-bar"
import { track } from "@/lib/analytics"
import { calcularVacacionesProporcionales, formatClp } from "@/lib/calculators/chile-laboral"
import { programbiUrl } from "@/lib/programbi"

const DEFAULT_SUELDO = 1_100_000
const DEFAULT_DIAS_TRAB = "180"
const DEFAULT_DIAS_TOM = "0"
const DEFAULT_INHAB_EXTRA = "0"

export function VacacionesCalc() {
  const searchParams = useSearchParams()
  const trackedRef = useRef(false)

  const [sueldoInput, setSueldoInput] = useState(() => {
    const p = searchParams.get("sueldo")
    return p && Number(p) > 0 ? p : String(DEFAULT_SUELDO)
  })
  const [diasTrabInput, setDiasTrabInput] = useState(() => {
    const p = searchParams.get("trab")
    return p && Number(p) >= 0 ? p : DEFAULT_DIAS_TRAB
  })
  const [diasTomInput, setDiasTomInput] = useState(() => {
    const p = searchParams.get("tom")
    return p && Number(p) >= 0 ? p : DEFAULT_DIAS_TOM
  })
  const [inhabExtraInput, setInhabExtraInput] = useState(() => {
    const p = searchParams.get("inhab")
    return p && Number(p) >= 0 ? p : DEFAULT_INHAB_EXTRA
  })

  useEffect(() => {
    const params = new URLSearchParams()
    if (sueldoInput !== String(DEFAULT_SUELDO)) params.set("sueldo", sueldoInput)
    if (diasTrabInput !== DEFAULT_DIAS_TRAB) params.set("trab", diasTrabInput)
    if (diasTomInput !== DEFAULT_DIAS_TOM) params.set("tom", diasTomInput)
    if (inhabExtraInput !== DEFAULT_INHAB_EXTRA) params.set("inhab", inhabExtraInput)

    const qs = params.toString()
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname
    window.history.replaceState(null, "", nextUrl)
  }, [sueldoInput, diasTrabInput, diasTomInput, inhabExtraInput])

  function markUsed() {
    if (!trackedRef.current) {
      trackedRef.current = true
      track("calc_use", { calculator: "vacaciones-proporcionales" })
    }
  }

  const result = useMemo(
    () =>
      calcularVacacionesProporcionales({
        sueldoBase: Number(sueldoInput) || 0,
        diasTrabajados: Number(diasTrabInput) || 0,
        diasTomados: Number(diasTomInput) || 0,
        diasInhabilesExtra: Number(inhabExtraInput) || 0,
      }),
    [sueldoInput, diasTrabInput, diasTomInput, inhabExtraInput],
  )

  function handleReset() {
    setSueldoInput(String(DEFAULT_SUELDO))
    setDiasTrabInput(DEFAULT_DIAS_TRAB)
    setDiasTomInput(DEFAULT_DIAS_TOM)
    setInhabExtraInput(DEFAULT_INHAB_EXTRA)
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
      <section aria-labelledby="datos-vacaciones" className="rounded-2xl border border-black/[0.1] bg-background p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] pb-4">
          <div className="flex items-center gap-2">
            <CalculatorIcon className="size-4 text-foreground" aria-hidden="true" />
            <h2 id="datos-vacaciones" className="text-lg font-semibold tracking-tight text-foreground">
              Ingresa días trabajados y sueldo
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
          <div className="sm:col-span-2">
            <label htmlFor="sueldo-vac" className="block text-sm font-medium text-foreground">
              Remuneración íntegra mensual (CLP)
            </label>
            <input
              id="sueldo-vac"
              type="number"
              min={0}
              step={10000}
              inputMode="numeric"
              value={sueldoInput}
              onChange={(e) => {
                markUsed()
                setSueldoInput(e.target.value)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3.5 text-base text-foreground tabular-nums focus:border-foreground focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="dias-trab" className="block text-sm font-medium text-foreground">
              Días corridos trabajados en el período
            </label>
            <input
              id="dias-trab"
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              value={diasTrabInput}
              onChange={(e) => {
                markUsed()
                setDiasTrabInput(e.target.value)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3.5 text-base text-foreground tabular-nums focus:border-foreground focus:outline-none"
            />
            <p className="mt-1 text-xs text-muted-foreground">Ejemplo: 180 días = 6 meses; 365 días = 1 año.</p>
          </div>

          <div>
            <label htmlFor="dias-tom" className="block text-sm font-medium text-foreground">
              Días hábiles ya tomados
            </label>
            <input
              id="dias-tom"
              type="number"
              min={0}
              step={0.5}
              inputMode="decimal"
              value={diasTomInput}
              onChange={(e) => {
                markUsed()
                setDiasTomInput(e.target.value)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3.5 text-base text-foreground tabular-nums focus:border-foreground focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="inhab-extra" className="block text-sm font-medium text-foreground">
              Días inhábiles adicionales (festivos intermedios opcionales)
            </label>
            <input
              id="inhab-extra"
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              value={inhabExtraInput}
              onChange={(e) => {
                markUsed()
                setInhabExtraInput(e.target.value)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3.5 text-base text-foreground tabular-nums focus:border-foreground focus:outline-none"
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Los sábados y domingos (2 por cada 5 días hábiles) se estiman automáticamente.
            </p>
          </div>
        </div>
      </section>

      <div className="space-y-5 lg:sticky lg:top-24">
        <section
          aria-labelledby="resultado-vac"
          className="rounded-2xl border border-neutral-800 bg-[#121210] p-6 text-white shadow-[0_20px_50px_-24px_rgb(0_0_0/0.45)]"
        >
          <p className="text-xs font-semibold tracking-wider text-neutral-300 uppercase">
            Monto estimado feriado proporcional
          </p>
          <p id="resultado-vac" className="display mt-2 text-4xl tracking-tight tabular-nums sm:text-5xl">
            {formatClp(result.montoTotal)}
          </p>
          <p className="mt-2 text-sm text-neutral-300">
            Total días indemnizables:{" "}
            <span className="font-medium text-white tabular-nums">{result.diasTotalesIndemnizables} días</span>
          </p>

          <dl className="mt-6 space-y-2.5 border-t border-white/15 pt-4 text-sm">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-neutral-300">Días hábiles devengados</dt>
              <dd className="text-neutral-100 tabular-nums">{result.diasHabilesDevengados}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-neutral-300">Días hábiles netos pendientes</dt>
              <dd className="font-medium text-white tabular-nums">{result.diasHabilesNetos}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-neutral-300">Días inhábiles (fines de semana + extra)</dt>
              <dd className="text-neutral-100 tabular-nums">{result.diasInhabilesEstimados}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-neutral-300">Valor diario (sueldo / 30)</dt>
              <dd className="text-neutral-100 tabular-nums">{formatClp(result.valorDia)}</dd>
            </div>
          </dl>
        </section>

        <CalculatorShareBar
          slug="vacaciones-proporcionales"
          title="Cálculo de vacaciones proporcionales en MiApoyo"
          summary={`${result.diasHabilesNetos} días hábiles (${result.diasTotalesIndemnizables} totales) = ${formatClp(result.montoTotal)}`}
        />

        <div className="rounded-2xl border border-black/[0.1] bg-[#FAFAFA] p-5">
          <p className="text-sm font-medium text-foreground">
            Controla saldos de vacaciones en Excel con ProgramBI
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Aprende a calcular días hábiles, fechas y provisiones de vacaciones en Excel.
          </p>
          <a
            href={programbiUrl("calculadora-vacaciones", "/cursos/excel", "excel")}
            target="_blank"
            rel="noopener"
            data-track="click_programbi"
            data-section="calculadora-vacaciones"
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
