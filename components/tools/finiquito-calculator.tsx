"use client"

import { useMemo, useState } from "react"
import { ArrowUpRightIcon, CalculatorIcon, RotateCcwIcon } from "lucide-react"
import {
  calculateFiniquito,
  FINIQUITO_CAUSALES,
  type FiniquitoCausal,
  formatClp,
  LABOR_PARAMS,
} from "@/lib/calculators/chile-laboral"
import { programbiUrl } from "@/lib/programbi"

const DEFAULT_START = "2023-03-01"
const DEFAULT_END = "2026-11-30"
const DEFAULT_SALARY = 1_100_000

export function FiniquitoCalculator() {
  const [startDate, setStartDate] = useState(DEFAULT_START)
  const [endDate, setEndDate] = useState(DEFAULT_END)
  const [causal, setCausal] = useState<FiniquitoCausal>("art-161")
  const [salaryInput, setSalaryInput] = useState(String(DEFAULT_SALARY))
  const [avisoPrevioDado, setAvisoPrevioDado] = useState(false)
  const [pendingDaysInput, setPendingDaysInput] = useState("0")
  const [takenDaysInput, setTakenDaysInput] = useState("0")
  const [ufInput, setUfInput] = useState(String(LABOR_PARAMS.defaultUf))

  const result = useMemo(() => {
    return calculateFiniquito({
      startDate,
      endDate,
      causal,
      baseSalary: Number(salaryInput) || 0,
      avisoPrevioDado,
      pendingVacationDays: Number(pendingDaysInput) || 0,
      takenVacationDays: Number(takenDaysInput) || 0,
      ufValue: Number(ufInput) || LABOR_PARAMS.defaultUf,
    })
  }, [startDate, endDate, causal, salaryInput, avisoPrevioDado, pendingDaysInput, takenDaysInput, ufInput])

  const selectedCausal = FINIQUITO_CAUSALES.find((c) => c.id === causal) ?? FINIQUITO_CAUSALES[0]

  function handleReset() {
    setStartDate(DEFAULT_START)
    setEndDate(DEFAULT_END)
    setCausal("art-161")
    setSalaryInput(String(DEFAULT_SALARY))
    setAvisoPrevioDado(false)
    setPendingDaysInput("0")
    setTakenDaysInput("0")
    setUfInput(String(LABOR_PARAMS.defaultUf))
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
      {/* Formulario */}
      <section aria-labelledby="datos-finiquito" className="rounded-2xl border border-black/[0.1] bg-background p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3 border-b border-black/[0.08] pb-4">
          <div className="flex items-center gap-2">
            <CalculatorIcon className="size-4 text-foreground" aria-hidden="true" />
            <h2 id="datos-finiquito" className="text-lg font-semibold tracking-tight text-foreground">
              Datos del término de contrato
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
            <label htmlFor="fecha-inicio" className="block text-sm font-medium text-foreground">
              Fecha de inicio de contrato
            </label>
            <input
              id="fecha-inicio"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3.5 text-sm text-foreground focus:border-foreground focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="fecha-termino" className="block text-sm font-medium text-foreground">
              Fecha de término de contrato
            </label>
            <input
              id="fecha-termino"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3.5 text-sm text-foreground focus:border-foreground focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="causal" className="block text-sm font-medium text-foreground">
              Causal de término (Código del Trabajo)
            </label>
            <select
              id="causal"
              value={causal}
              onChange={(e) => setCausal(e.target.value as FiniquitoCausal)}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3 text-sm text-foreground focus:border-foreground focus:outline-none"
            >
              {FINIQUITO_CAUSALES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-xs text-muted-foreground">{selectedCausal.detail}</p>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="sueldo-base-finiquito" className="block text-sm font-medium text-foreground">
              Última remuneración mensual (art. 172, CLP)
            </label>
            <input
              id="sueldo-base-finiquito"
              type="number"
              min={0}
              step={10000}
              inputMode="numeric"
              value={salaryInput}
              onChange={(e) => setSalaryInput(e.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3.5 text-base text-foreground tabular-nums focus:border-foreground focus:outline-none"
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Tope legal para indemnizaciones: {LABOR_PARAMS.topeIndemnizacionUf} UF ({formatClp(result.topeSueldoClp)}).
            </p>
          </div>

          {causal === "art-161" && (
            <div className="sm:col-span-2">
              <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-black/[0.1] bg-[#FAFAFA] px-4 py-2.5 text-sm text-foreground">
                <input
                  type="checkbox"
                  checked={avisoPrevioDado}
                  onChange={(e) => setAvisoPrevioDado(e.target.checked)}
                  className="size-4 accent-foreground"
                />
                <span>El empleador entregó aviso escrito con al menos 30 días de anticipación</span>
              </label>
            </div>
          )}

          <div>
            <label htmlFor="vacaciones-pendientes" className="block text-sm font-medium text-foreground">
              Días hábiles pendientes (años anteriores)
            </label>
            <input
              id="vacaciones-pendientes"
              type="number"
              min={0}
              step={0.5}
              inputMode="decimal"
              value={pendingDaysInput}
              onChange={(e) => setPendingDaysInput(e.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3.5 text-base text-foreground tabular-nums focus:border-foreground focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="vacaciones-tomadas" className="block text-sm font-medium text-foreground">
              Días hábiles tomados en el último período
            </label>
            <input
              id="vacaciones-tomadas"
              type="number"
              min={0}
              step={0.5}
              inputMode="decimal"
              value={takenDaysInput}
              onChange={(e) => setTakenDaysInput(e.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3.5 text-base text-foreground tabular-nums focus:border-foreground focus:outline-none"
            />
          </div>
        </div>

        <details className="mt-6 rounded-xl border border-black/[0.08] bg-[#FAFAFA] p-4">
          <summary className="cursor-pointer text-sm font-medium text-foreground">
            Valor de referencia UF (ajustable)
          </summary>
          <div className="mt-4 max-w-xs">
            <label htmlFor="uf-finiquito" className="block text-xs font-medium text-foreground">
              UF de referencia (CLP)
            </label>
            <input
              id="uf-finiquito"
              type="number"
              min={1}
              step={100}
              inputMode="numeric"
              value={ufInput}
              onChange={(e) => setUfInput(e.target.value)}
              className="mt-1 min-h-10 w-full rounded-lg border border-black/[0.15] bg-background px-3 text-sm text-foreground tabular-nums focus:border-foreground focus:outline-none"
            />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            La UF determina el tope de {LABOR_PARAMS.topeIndemnizacionUf} UF por mes para años de servicio y aviso previo.
          </p>
        </details>
      </section>

      {/* Resultado */}
      <div className="space-y-5 lg:sticky lg:top-24">
        <section
          aria-labelledby="resultado-finiquito"
          className="rounded-2xl border border-neutral-800 bg-[#121210] p-6 text-white shadow-[0_20px_50px_-24px_rgb(0_0_0/0.45)]"
        >
          <p className="text-xs font-semibold tracking-wider text-neutral-300 uppercase">
            Total estimado de finiquito
          </p>
          {result.validDates ? (
            <>
              <p id="resultado-finiquito" className="display mt-2 text-4xl tracking-tight tabular-nums sm:text-5xl">
                {formatClp(result.totalFiniquito)}
              </p>
              <p className="mt-2 text-sm text-neutral-300">
                Antigüedad:{" "}
                <span className="font-medium text-white">
                  {result.totalYears} años, {result.remainingMonths} meses y {result.remainingDays} días
                </span>
              </p>

              <dl className="mt-6 space-y-2.5 border-t border-white/15 pt-4 text-sm">
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-neutral-300">
                    Años de servicio ({result.indemnizacionYears} {result.indemnizacionYears === 1 ? "año" : "años"})
                  </dt>
                  <dd className="font-medium text-white tabular-nums">
                    {formatClp(result.indemnizacionAniosServicio)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-neutral-300">Indemnización aviso previo</dt>
                  <dd className="font-medium text-white tabular-nums">{formatClp(result.avisoPrevio)}</dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-neutral-300">
                    Feriado ({result.feriadoHabilesTotal} háb. + {result.feriadoInhabiles} inháb.)
                  </dt>
                  <dd className="font-medium text-white tabular-nums">{formatClp(result.feriadoMonto)}</dd>
                </div>
              </dl>
              <p className="mt-4 border-t border-white/15 pt-3 text-xs text-neutral-400">
                No incluye días trabajados pendientes del último mes ni feriados legales intermedios en el conteo de días inhábiles.
              </p>
            </>
          ) : (
            <p id="resultado-finiquito" className="mt-3 text-sm text-neutral-300">
              Ingresa una fecha de término igual o posterior a la fecha de inicio para calcular tu finiquito.
            </p>
          )}
        </section>

        {/* Bloque contextual ProgramBI */}
        <div className="rounded-2xl border border-black/[0.1] bg-[#FAFAFA] p-5">
          <p className="text-sm font-medium text-foreground">
            ¿Prefieres armar tu planilla? Hazlo en Excel en ProgramBI
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Aprende a construir plantillas de cálculo laboral y control financiero en Excel.
          </p>
          <a
            href={programbiUrl("calculadora-finiquito", "/cursos/excel", "excel")}
            target="_blank"
            rel="noopener"
            data-track="click_programbi"
            data-section="calculadora-finiquito"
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
