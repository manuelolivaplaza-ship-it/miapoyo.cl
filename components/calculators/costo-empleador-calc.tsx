"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { CalculatorIcon, RotateCcwIcon } from "lucide-react"
import { CalculatorShareBar } from "@/components/calculators/share-bar"
import { track } from "@/lib/analytics"
import { calcularCostoEmpleador, type ContractType, formatClp, LABOR_PARAMS } from "@/lib/calculators/chile-laboral"

const DEFAULT_SUELDO = 1_200_000
const DEFAULT_CONTRATO: ContractType = "indefinido"
const DEFAULT_MUTUAL_ADICIONAL = "0"
const DEFAULT_NO_IMP = "0"

export function CostoEmpleadorCalc() {
  const searchParams = useSearchParams()
  const trackedRef = useRef(false)

  const [sueldoInput, setSueldoInput] = useState(() => searchParams.get("sueldo") ?? String(DEFAULT_SUELDO))
  const [incluirGrat, setIncluirGrat] = useState(() => searchParams.get("grat") !== "no")
  const [contractType, setContractType] = useState<ContractType>(() =>
    searchParams.get("contrato") === "plazo-fijo" ? "plazo-fijo" : DEFAULT_CONTRATO,
  )
  const [mutualAdicionalInput, setMutualAdicionalInput] = useState(
    () => searchParams.get("mutual") ?? DEFAULT_MUTUAL_ADICIONAL,
  )
  const [noImpInput, setNoImpInput] = useState(() => searchParams.get("noimp") ?? DEFAULT_NO_IMP)

  useEffect(() => {
    const params = new URLSearchParams()
    if (sueldoInput !== String(DEFAULT_SUELDO)) params.set("sueldo", sueldoInput)
    if (!incluirGrat) params.set("grat", "no")
    if (contractType !== DEFAULT_CONTRATO) params.set("contrato", contractType)
    if (mutualAdicionalInput !== DEFAULT_MUTUAL_ADICIONAL) params.set("mutual", mutualAdicionalInput)
    if (noImpInput !== DEFAULT_NO_IMP) params.set("noimp", noImpInput)

    const qs = params.toString()
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname
    window.history.replaceState(null, "", nextUrl)
  }, [sueldoInput, incluirGrat, contractType, mutualAdicionalInput, noImpInput])

  function markUsed() {
    if (!trackedRef.current) {
      trackedRef.current = true
      track("calc_use", { calculator: "costo-empleador" })
    }
  }

  const result = useMemo(
    () =>
      calcularCostoEmpleador({
        sueldoBase: Number(sueldoInput) || 0,
        incluirGratificacionArt50: incluirGrat,
        contractType,
        mutualAdicionalPct: Number(mutualAdicionalInput) || 0,
        noImponible: Number(noImpInput) || 0,
      }),
    [sueldoInput, incluirGrat, contractType, mutualAdicionalInput, noImpInput],
  )

  function handleReset() {
    setSueldoInput(String(DEFAULT_SUELDO))
    setIncluirGrat(true)
    setContractType(DEFAULT_CONTRATO)
    setMutualAdicionalInput(DEFAULT_MUTUAL_ADICIONAL)
    setNoImpInput(DEFAULT_NO_IMP)
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
      <section aria-labelledby="datos-empleador" className="rounded-2xl border border-black/[0.1] bg-background p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] pb-4">
          <div className="flex items-center gap-2">
            <CalculatorIcon className="size-4 text-foreground" aria-hidden="true" />
            <h2 id="datos-empleador" className="text-lg font-semibold tracking-tight text-foreground">
              Parámetros de contratación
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
            <label htmlFor="sueldo-emp" className="block text-sm font-medium text-foreground">
              Sueldo base mensual (CLP)
            </label>
            <input
              id="sueldo-emp"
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
            <label htmlFor="noimp-emp" className="block text-sm font-medium text-foreground">
              Asignaciones no imponibles (CLP)
            </label>
            <input
              id="noimp-emp"
              type="number"
              min={0}
              step={5000}
              value={noImpInput}
              onChange={(e) => {
                markUsed()
                setNoImpInput(e.target.value)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm tabular-nums text-foreground focus:border-foreground focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="contrato-emp" className="block text-sm font-medium text-foreground">
              Tipo de contrato
            </label>
            <select
              id="contrato-emp"
              value={contractType}
              onChange={(e) => {
                markUsed()
                setContractType(e.target.value as ContractType)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm text-foreground focus:border-foreground focus:outline-none"
            >
              <option value="indefinido">Indefinido ({LABOR_PARAMS.afcEmpleadorIndefinidoPct}% AFC empleador)</option>
              <option value="plazo-fijo">Plazo fijo ({LABOR_PARAMS.afcEmpleadorPlazoFijoPct}% AFC empleador)</option>
            </select>
          </div>

          <div>
            <label htmlFor="mutual-emp" className="block text-sm font-medium text-foreground">
              Cotización adicional Mutual (%)
            </label>
            <input
              id="mutual-emp"
              type="number"
              min={0}
              max={6.8}
              step={0.05}
              value={mutualAdicionalInput}
              onChange={(e) => {
                markUsed()
                setMutualAdicionalInput(e.target.value)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm tabular-nums text-foreground focus:border-foreground focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-black/[0.14] px-3.5 text-sm text-foreground">
              <input
                type="checkbox"
                checked={incluirGrat}
                onChange={(e) => {
                  markUsed()
                  setIncluirGrat(e.target.checked)
                }}
                className="size-4 accent-foreground"
              />
              <span>Incluir gratificación legal Art. 50 (25% con tope 4,75 IMM anuales)</span>
            </label>
          </div>
        </div>
      </section>

      <aside className="rounded-2xl border border-black/[0.1] bg-[#FAFAFA] p-5 sm:p-6">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Costo total empresa mensual</p>
        <p className="mt-1 font-serif text-4xl tracking-tight text-foreground tabular-nums">
          {formatClp(result.costoTotalMensual)}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Sobrecosto patronal de {result.sobrecostoPct}% sobre el bruto ({formatClp(result.costoTotalAnual)}/año)
        </p>

        <dl className="mt-5 space-y-2.5 border-t border-black/[0.08] pt-4 text-sm tabular-nums">
          <div className="flex items-center justify-between">
            <dt className="text-muted-foreground">Sueldo bruto imponible</dt>
            <dd className="font-medium text-foreground">{formatClp(result.sueldoBruto)}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-muted-foreground">SIS empleador ({result.sisPct}%)</dt>
            <dd className="font-medium text-foreground">+{formatClp(result.sisEmpleador)}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-muted-foreground">AFC empleador ({result.afcPct}%)</dt>
            <dd className="font-medium text-foreground">+{formatClp(result.afcEmpleador)}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-muted-foreground">Mutual Ley 16.744 ({result.mutualTotalPct}%)</dt>
            <dd className="font-medium text-foreground">+{formatClp(result.mutualTotal)}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-muted-foreground">Reforma Previsional ({result.reformaPct}%)</dt>
            <dd className="font-medium text-foreground">+{formatClp(result.reformaPrevisional)}</dd>
          </div>
          {result.noImponible > 0 && (
            <div className="flex items-center justify-between">
              <dt className="text-muted-foreground">No imponibles</dt>
              <dd className="font-medium text-foreground">+{formatClp(result.noImponible)}</dd>
            </div>
          )}
          <div className="flex items-center justify-between border-t border-black/[0.08] pt-2.5">
            <dt className="font-semibold text-foreground">Total aportes patronales</dt>
            <dd className="font-semibold text-foreground">{formatClp(result.totalAportesEmpleador)}</dd>
          </div>
        </dl>

        <div className="mt-5 border-t border-black/[0.08] pt-4">
          <CalculatorShareBar
            slug="costo-empleador"
            title="Costo total empleador en Chile"
            summary={`Bruto ${formatClp(result.sueldoBruto)}, costo total empresa ${formatClp(result.costoTotalMensual)}/mes`}
          />
        </div>
      </aside>
    </div>
  )
}
