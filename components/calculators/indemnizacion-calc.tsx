"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { CalculatorIcon, RotateCcwIcon } from "lucide-react"
import { CalculatorShareBar } from "@/components/calculators/share-bar"
import { track } from "@/lib/analytics"
import {
  calcularIndemnizacionAnosServicio,
  FINIQUITO_CAUSALES,
  type FiniquitoCausal,
  formatClp,
  LABOR_PARAMS,
} from "@/lib/calculators/chile-laboral"

const DEFAULT_SUELDO = 1_300_000
const DEFAULT_ANIOS = "4"
const DEFAULT_MESES = "8"
const DEFAULT_CAUSAL: FiniquitoCausal = "art_161_necesidades"
const DEFAULT_RECARGO = "0"

export function IndemnizacionCalc() {
  const searchParams = useSearchParams()
  const trackedRef = useRef(false)

  const [sueldoInput, setSueldoInput] = useState(() => searchParams.get("sueldo") ?? String(DEFAULT_SUELDO))
  const [aniosInput, setAniosInput] = useState(() => searchParams.get("anios") ?? DEFAULT_ANIOS)
  const [mesesInput, setMesesInput] = useState(() => searchParams.get("meses") ?? DEFAULT_MESES)
  const [causal, setCausal] = useState<FiniquitoCausal>(
    () => (searchParams.get("causal") as FiniquitoCausal) ?? DEFAULT_CAUSAL,
  )
  const [avisoPrevioDado, setAvisoPrevioDado] = useState(() => searchParams.get("aviso") === "si")
  const [recargoInput, setRecargoInput] = useState(() => searchParams.get("recargo") ?? DEFAULT_RECARGO)

  useEffect(() => {
    const params = new URLSearchParams()
    if (sueldoInput !== String(DEFAULT_SUELDO)) params.set("sueldo", sueldoInput)
    if (aniosInput !== DEFAULT_ANIOS) params.set("anios", aniosInput)
    if (mesesInput !== DEFAULT_MESES) params.set("meses", mesesInput)
    if (causal !== DEFAULT_CAUSAL) params.set("causal", causal)
    if (avisoPrevioDado) params.set("aviso", "si")
    if (recargoInput !== DEFAULT_RECARGO) params.set("recargo", recargoInput)

    const qs = params.toString()
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname
    window.history.replaceState(null, "", nextUrl)
  }, [sueldoInput, aniosInput, mesesInput, causal, avisoPrevioDado, recargoInput])

  function markUsed() {
    if (!trackedRef.current) {
      trackedRef.current = true
      track("calc_use", { calculator: "indemnizacion-anos-de-servicio" })
    }
  }

  const result = useMemo(
    () =>
      calcularIndemnizacionAnosServicio({
        sueldoBase: Number(sueldoInput) || 0,
        aniosServicio: Number(aniosInput) || 0,
        mesesAdicionales: Number(mesesInput) || 0,
        causal,
        avisoPrevioDado,
        recargoArt168Pct: (Number(recargoInput) as 0 | 30 | 50 | 80) || 0,
      }),
    [sueldoInput, aniosInput, mesesInput, causal, avisoPrevioDado, recargoInput],
  )

  function handleReset() {
    setSueldoInput(String(DEFAULT_SUELDO))
    setAniosInput(DEFAULT_ANIOS)
    setMesesInput(DEFAULT_MESES)
    setCausal(DEFAULT_CAUSAL)
    setAvisoPrevioDado(false)
    setRecargoInput(DEFAULT_RECARGO)
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
      <section aria-labelledby="datos-indemnizacion" className="rounded-2xl border border-black/[0.1] bg-background p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] pb-4">
          <div className="flex items-center gap-2">
            <CalculatorIcon className="size-4 text-foreground" aria-hidden="true" />
            <h2 id="datos-indemnizacion" className="text-lg font-semibold tracking-tight text-foreground">
              Antigüedad, sueldo y causal de término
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
            <label htmlFor="sueldo-indem" className="block text-sm font-medium text-foreground">
              Última remuneración mensual Art. 172 (CLP)
            </label>
            <input
              id="sueldo-indem"
              type="number"
              min={0}
              step={10000}
              value={sueldoInput}
              onChange={(e) => {
                markUsed()
                setSueldoInput(e.target.value)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm tabular-nums text-foreground focus:border-foreground focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="anios-indem" className="block text-sm font-medium text-foreground">
              Años completos trabajados
            </label>
            <input
              id="anios-indem"
              type="number"
              min={0}
              max={45}
              value={aniosInput}
              onChange={(e) => {
                markUsed()
                setAniosInput(e.target.value)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm tabular-nums text-foreground focus:border-foreground focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="meses-indem" className="block text-sm font-medium text-foreground">
              Meses adicionales (0 a 11)
            </label>
            <input
              id="meses-indem"
              type="number"
              min={0}
              max={11}
              value={mesesInput}
              onChange={(e) => {
                markUsed()
                setMesesInput(e.target.value)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm tabular-nums text-foreground focus:border-foreground focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="causal-indem" className="block text-sm font-medium text-foreground">
              Causal de término
            </label>
            <select
              id="causal-indem"
              value={causal}
              onChange={(e) => {
                markUsed()
                setCausal(e.target.value as FiniquitoCausal)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm text-foreground focus:border-foreground focus:outline-none"
            >
              {FINIQUITO_CAUSALES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="recargo-indem" className="block text-sm font-medium text-foreground">
              Escenario recargo judicial Art. 168 (informativo)
            </label>
            <select
              id="recargo-indem"
              value={recargoInput}
              onChange={(e) => {
                markUsed()
                setRecargoInput(e.target.value)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm text-foreground focus:border-foreground focus:outline-none"
            >
              <option value="0">Sin recargo (0%)</option>
              <option value="30">30% (aplicación improcedente Art. 161)</option>
              <option value="50">50% (causal Art. 159 o sin causal)</option>
              <option value="80">80% (despido carente de motivo Art. 160)</option>
            </select>
          </div>

          <div className="flex items-end">
            <label className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl border border-black/[0.14] px-3.5 text-sm text-foreground">
              <input
                type="checkbox"
                checked={avisoPrevioDado}
                onChange={(e) => {
                  markUsed()
                  setAvisoPrevioDado(e.target.checked)
                }}
                className="size-4 accent-foreground"
              />
              <span>Hubo aviso previo de 30 días</span>
            </label>
          </div>
        </div>
      </section>

      <aside className="rounded-2xl border border-black/[0.1] bg-[#FAFAFA] p-5 sm:p-6">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Indemnización estimada</p>
        <p className="mt-1 font-serif text-4xl tracking-tight text-foreground tabular-nums">
          {formatClp(result.totalSinRecargo)}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {result.indemnizable
            ? `${result.aniosComputables} años computables (tope ${LABOR_PARAMS.topeAniosServicio} años y ${LABOR_PARAMS.topeIndemnizacionUf} UF)`
            : "Esta causal no contempla indemnización legal por años de servicio"}
        </p>

        <dl className="mt-5 space-y-2.5 border-t border-black/[0.08] pt-4 text-sm tabular-nums">
          <div className="flex items-center justify-between">
            <dt className="text-muted-foreground">Base mensual (tope {formatClp(result.topeSueldoClp)})</dt>
            <dd className="font-medium text-foreground">{formatClp(result.sueldoBaseCalculo)}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-muted-foreground">Años de servicio ({result.aniosComputables} años)</dt>
            <dd className="font-medium text-foreground">{formatClp(result.montoAnosServicio)}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-muted-foreground">Sustitutiva de aviso previo</dt>
            <dd className="font-medium text-foreground">{formatClp(result.montoAvisoPrevio)}</dd>
          </div>
          {result.recargoArt168Pct > 0 && (
            <>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Recargo Art. 168 ({result.recargoArt168Pct}%)</dt>
                <dd className="font-medium text-foreground">+{formatClp(result.montoRecargoArt168)}</dd>
              </div>
              <div className="flex items-center justify-between border-t border-black/[0.08] pt-2.5">
                <dt className="font-semibold text-foreground">Total con recargo judicial</dt>
                <dd className="font-semibold text-foreground">{formatClp(result.totalConRecargo)}</dd>
              </div>
            </>
          )}
        </dl>

        <div className="mt-5 border-t border-black/[0.08] pt-4">
          <CalculatorShareBar
            slug="indemnizacion-anos-de-servicio"
            title="Indemnización por años de servicio en Chile"
            summary={`Total estimado ${formatClp(result.totalSinRecargo)} (${result.aniosComputables} años)`}
          />
        </div>
      </aside>
    </div>
  )
}
