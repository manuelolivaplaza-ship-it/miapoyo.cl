"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { ArrowUpRightIcon, CalculatorIcon, RotateCcwIcon } from "lucide-react"
import { CalculatorShareBar } from "@/components/calculators/share-bar"
import { track } from "@/lib/analytics"
import { calcularGratificacion, formatClp } from "@/lib/calculators/chile-laboral"
import { programbiUrl } from "@/lib/programbi"

const DEFAULT_SUELDO = 900_000
const DEFAULT_MESES = "12"
const DEFAULT_MODALIDAD: "art50" | "art47" = "art50"
const DEFAULT_UTILIDAD = "50000000"
const DEFAULT_TOTAL_REM = "180000000"

export function GratificacionCalc() {
  const searchParams = useSearchParams()
  const trackedRef = useRef(false)

  const [modalidad, setModalidad] = useState<"art50" | "art47">(() =>
    searchParams.get("mod") === "art47" ? "art47" : DEFAULT_MODALIDAD,
  )
  const [sueldoInput, setSueldoInput] = useState(() => {
    const p = searchParams.get("sueldo")
    return p && Number(p) > 0 ? p : String(DEFAULT_SUELDO)
  })
  const [mesesInput, setMesesInput] = useState(() => {
    const p = searchParams.get("meses")
    return p && Number(p) >= 0 ? p : DEFAULT_MESES
  })
  const [utilidadInput, setUtilidadInput] = useState(() => {
    const p = searchParams.get("util")
    return p && Number(p) >= 0 ? p : DEFAULT_UTILIDAD
  })
  const [totalRemInput, setTotalRemInput] = useState(() => {
    const p = searchParams.get("rememp")
    return p && Number(p) > 0 ? p : DEFAULT_TOTAL_REM
  })

  useEffect(() => {
    const params = new URLSearchParams()
    if (modalidad !== DEFAULT_MODALIDAD) params.set("mod", modalidad)
    if (sueldoInput !== String(DEFAULT_SUELDO)) params.set("sueldo", sueldoInput)
    if (mesesInput !== DEFAULT_MESES) params.set("meses", mesesInput)
    if (modalidad === "art47" && utilidadInput !== DEFAULT_UTILIDAD) params.set("util", utilidadInput)
    if (modalidad === "art47" && totalRemInput !== DEFAULT_TOTAL_REM) params.set("rememp", totalRemInput)

    const qs = params.toString()
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname
    window.history.replaceState(null, "", nextUrl)
  }, [modalidad, sueldoInput, mesesInput, utilidadInput, totalRemInput])

  function markUsed() {
    if (!trackedRef.current) {
      trackedRef.current = true
      track("calc_use", { calculator: "gratificacion", modalidad })
    }
  }

  const result = useMemo(
    () =>
      calcularGratificacion({
        sueldoBaseMensual: Number(sueldoInput) || 0,
        mesesTrabajados: Number(mesesInput) || 0,
        modalidad,
        utilidadLiquidaEstimada: Number(utilidadInput) || 0,
        totalRemuneracionesAnualesEmpresa: Number(totalRemInput) || 0,
      }),
    [sueldoInput, mesesInput, modalidad, utilidadInput, totalRemInput],
  )

  function handleReset() {
    setModalidad(DEFAULT_MODALIDAD)
    setSueldoInput(String(DEFAULT_SUELDO))
    setMesesInput(DEFAULT_MESES)
    setUtilidadInput(DEFAULT_UTILIDAD)
    setTotalRemInput(DEFAULT_TOTAL_REM)
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
      <section aria-labelledby="datos-grat" className="rounded-2xl border border-black/[0.1] bg-background p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] pb-4">
          <div className="flex items-center gap-2">
            <CalculatorIcon className="size-4 text-foreground" aria-hidden="true" />
            <h2 id="datos-grat" className="text-lg font-semibold tracking-tight text-foreground">
              Modalidad y remuneración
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

        <div className="mt-5 grid grid-cols-2 gap-2 rounded-xl border border-black/[0.1] bg-[#FAFAFA] p-1" role="tablist" aria-label="Modalidad de gratificación">
          <button
            type="button"
            role="tab"
            aria-selected={modalidad === "art50"}
            onClick={() => {
              markUsed()
              setModalidad("art50")
            }}
            className={`min-h-10 rounded-lg px-3 text-xs font-medium transition-colors sm:text-sm ${
              modalidad === "art50" ? "bg-foreground text-background" : "text-foreground hover:bg-black/[0.04]"
            }`}
          >
            Art. 50 (25% topada)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={modalidad === "art47"}
            onClick={() => {
              markUsed()
              setModalidad("art47")
            }}
            className={`min-h-10 rounded-lg px-3 text-xs font-medium transition-colors sm:text-sm ${
              modalidad === "art47" ? "bg-foreground text-background" : "text-foreground hover:bg-black/[0.04]"
            }`}
          >
            Art. 47 (30% utilidades)
          </button>
        </div>

        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="sueldo-grat" className="block text-sm font-medium text-foreground">
              Sueldo base mensual (CLP)
            </label>
            <input
              id="sueldo-grat"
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
            <label htmlFor="meses-grat" className="block text-sm font-medium text-foreground">
              Meses trabajados en el año (0 a 12)
            </label>
            <input
              id="meses-grat"
              type="number"
              min={0}
              max={12}
              step={0.5}
              inputMode="decimal"
              value={mesesInput}
              onChange={(e) => {
                markUsed()
                setMesesInput(e.target.value)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3.5 text-base text-foreground tabular-nums focus:border-foreground focus:outline-none"
            />
          </div>

          {modalidad === "art47" && (
            <>
              <div>
                <label htmlFor="utilidad-grat" className="block text-sm font-medium text-foreground">
                  Utilidad líquida anual empresa (CLP)
                </label>
                <input
                  id="utilidad-grat"
                  type="number"
                  min={0}
                  step={1000000}
                  inputMode="numeric"
                  value={utilidadInput}
                  onChange={(e) => {
                    markUsed()
                    setUtilidadInput(e.target.value)
                  }}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3.5 text-base text-foreground tabular-nums focus:border-foreground focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="rem-emp-grat" className="block text-sm font-medium text-foreground">
                  Remuneraciones anuales totales empresa (CLP)
                </label>
                <input
                  id="rem-emp-grat"
                  type="number"
                  min={1}
                  step={1000000}
                  inputMode="numeric"
                  value={totalRemInput}
                  onChange={(e) => {
                    markUsed()
                    setTotalRemInput(e.target.value)
                  }}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3.5 text-base text-foreground tabular-nums focus:border-foreground focus:outline-none"
                />
              </div>
            </>
          )}
        </div>

        <p className="mt-4 text-xs text-muted-foreground">
          Tope Art. 50 vigente 2026 (IMM {formatClp(result.immReferencia)} x 4,75):{" "}
          {formatClp(result.topeAnualArt50)} al año ({formatClp(result.topeMensualArt50)}/mes).
        </p>
      </section>

      <div className="space-y-5 lg:sticky lg:top-24">
        <section
          aria-labelledby="resultado-grat"
          className="rounded-2xl border border-neutral-800 bg-[#121210] p-6 text-white shadow-[0_20px_50px_-24px_rgb(0_0_0/0.45)]"
        >
          <p className="text-xs font-semibold tracking-wider text-neutral-300 uppercase">
            Gratificación total del período
          </p>
          <p id="resultado-grat" className="display mt-2 text-4xl tracking-tight tabular-nums sm:text-5xl">
            {formatClp(result.totalPeriodo)}
          </p>
          <p className="mt-2 text-sm text-neutral-300">
            Equivalente mensual:{" "}
            <span className="font-medium text-white tabular-nums">{formatClp(result.montoMensual)}</span>
          </p>

          <dl className="mt-6 space-y-2.5 border-t border-white/15 pt-4 text-sm">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-neutral-300">Modalidad</dt>
              <dd className="text-neutral-100">
                {modalidad === "art50" ? "Art. 50 (25% topado)" : "Art. 47 (30% utilidades)"}
              </dd>
            </div>
            {modalidad === "art50" ? (
              <>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-neutral-300">Tope mensual (4,75 IMM / 12)</dt>
                  <dd className="text-neutral-100 tabular-nums">{formatClp(result.topeMensualArt50)}</dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-neutral-300">Tope aplicado</dt>
                  <dd className="text-neutral-100">{result.topeAplicado ? "Sí (topado)" : "No (25% íntegro)"}</dd>
                </div>
              </>
            ) : (
              <div className="flex items-center justify-between gap-4">
                <dt className="text-neutral-300">Bolsa 30% de utilidades</dt>
                <dd className="text-neutral-100 tabular-nums">{formatClp(result.bolsa30PctUtilidades)}</dd>
              </div>
            )}
          </dl>
        </section>

        <CalculatorShareBar
          slug="gratificacion"
          title="Cálculo de gratificación legal en MiApoyo"
          summary={`Gratificación ${modalidad === "art50" ? "Art. 50" : "Art. 47"}: ${formatClp(result.montoMensual)}/mes (${formatClp(result.totalPeriodo)} total)`}
        />

        <div className="rounded-2xl border border-black/[0.1] bg-[#FAFAFA] p-5">
          <p className="text-sm font-medium text-foreground">
            Modela remuneraciones y bonos en Excel con ProgramBI
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Aprende fórmulas condicionales y topes legales en Excel y Power BI.
          </p>
          <a
            href={programbiUrl("calculadora-gratificacion", "/cursos/excel", "excel")}
            target="_blank"
            rel="noopener"
            data-track="click_programbi"
            data-section="calculadora-gratificacion"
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
