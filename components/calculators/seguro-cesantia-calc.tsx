"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { CalculatorIcon, RotateCcwIcon } from "lucide-react"
import { CalculatorShareBar } from "@/components/calculators/share-bar"
import { track } from "@/lib/analytics"
import { calcularSeguroCesantia, type ContractType, formatClp } from "@/lib/calculators/chile-laboral"

const DEFAULT_PROMEDIO = 1_100_000
const DEFAULT_CONTRATO: ContractType = "indefinido"
const DEFAULT_SALDO = 1_800_000
const DEFAULT_MESES = "24"

export function SeguroCesantiaCalc() {
  const searchParams = useSearchParams()
  const trackedRef = useRef(false)

  const [promedioInput, setPromedioInput] = useState(() => searchParams.get("promedio") ?? String(DEFAULT_PROMEDIO))
  const [contractType, setContractType] = useState<ContractType>(() =>
    searchParams.get("contrato") === "plazo-fijo" ? "plazo-fijo" : DEFAULT_CONTRATO,
  )
  const [saldoInput, setSaldoInput] = useState(() => searchParams.get("saldo") ?? String(DEFAULT_SALDO))
  const [mesesInput, setMesesInput] = useState(() => searchParams.get("meses") ?? DEFAULT_MESES)
  const [accedeFcs, setAccedeFcs] = useState(() => searchParams.get("fcs") !== "no")

  useEffect(() => {
    const params = new URLSearchParams()
    if (promedioInput !== String(DEFAULT_PROMEDIO)) params.set("promedio", promedioInput)
    if (contractType !== DEFAULT_CONTRATO) params.set("contrato", contractType)
    if (saldoInput !== String(DEFAULT_SALDO)) params.set("saldo", saldoInput)
    if (mesesInput !== DEFAULT_MESES) params.set("meses", mesesInput)
    if (!accedeFcs) params.set("fcs", "no")

    const qs = params.toString()
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname
    window.history.replaceState(null, "", nextUrl)
  }, [promedioInput, contractType, saldoInput, mesesInput, accedeFcs])

  function markUsed() {
    if (!trackedRef.current) {
      trackedRef.current = true
      track("calc_use", { calculator: "seguro-de-cesantia" })
    }
  }

  const result = useMemo(
    () =>
      calcularSeguroCesantia({
        sueldoPromedio12Meses: Number(promedioInput) || 0,
        contractType,
        saldoCuentaIndividual: Number(saldoInput) || 0,
        accedeFondoSolidario: accedeFcs,
        mesesCotizados: Number(mesesInput) || 0,
      }),
    [promedioInput, contractType, saldoInput, accedeFcs, mesesInput],
  )

  function handleReset() {
    setPromedioInput(String(DEFAULT_PROMEDIO))
    setContractType(DEFAULT_CONTRATO)
    setSaldoInput(String(DEFAULT_SALDO))
    setMesesInput(DEFAULT_MESES)
    setAccedeFcs(true)
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
        <section aria-labelledby="datos-afc" className="rounded-2xl border border-black/[0.1] bg-background p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] pb-4">
            <div className="flex items-center gap-2">
              <CalculatorIcon className="size-4 text-foreground" aria-hidden="true" />
              <h2 id="datos-afc" className="text-lg font-semibold tracking-tight text-foreground">
                Datos de renta y cuenta AFC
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
              <label htmlFor="promedio-afc" className="block text-sm font-medium text-foreground">
                Promedio últimos 12 sueldos imponibles (CLP)
              </label>
              <input
                id="promedio-afc"
                type="number"
                min={0}
                step={10000}
                value={promedioInput}
                onChange={(e) => {
                  markUsed()
                  setPromedioInput(e.target.value)
                }}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm tabular-nums text-foreground focus:border-foreground focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="saldo-afc" className="block text-sm font-medium text-foreground">
                Saldo en Cuenta Individual CIC (CLP)
              </label>
              <input
                id="saldo-afc"
                type="number"
                min={0}
                step={25000}
                value={saldoInput}
                onChange={(e) => {
                  markUsed()
                  setSaldoInput(e.target.value)
                }}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm tabular-nums text-foreground focus:border-foreground focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="contrato-afc" className="block text-sm font-medium text-foreground">
                Tipo de contrato
              </label>
              <select
                id="contrato-afc"
                value={contractType}
                onChange={(e) => {
                  markUsed()
                  setContractType(e.target.value as ContractType)
                }}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm text-foreground focus:border-foreground focus:outline-none"
              >
                <option value="indefinido">Indefinido</option>
                <option value="plazo-fijo">Plazo fijo o por obra</option>
              </select>
            </div>

            <div>
              <label htmlFor="meses-afc" className="block text-sm font-medium text-foreground">
                Meses cotizados en AFC
              </label>
              <input
                id="meses-afc"
                type="number"
                min={0}
                max={240}
                value={mesesInput}
                onChange={(e) => {
                  markUsed()
                  setMesesInput(e.target.value)
                }}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm tabular-nums text-foreground focus:border-foreground focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-black/[0.14] px-3.5 text-sm text-foreground">
                <input
                  type="checkbox"
                  checked={accedeFcs}
                  onChange={(e) => {
                    markUsed()
                    setAccedeFcs(e.target.checked)
                  }}
                  className="size-4 accent-foreground"
                />
                <span>
                  Evaluar complemento con Fondo Solidario de Cesantía (requiere causal involuntaria y certificado en BNE)
                </span>
              </label>
            </div>
          </div>
        </section>

        <aside className="rounded-2xl border border-black/[0.1] bg-[#FAFAFA] p-5 sm:p-6">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Total estimado a recibir</p>
          <p className="mt-1 font-serif text-4xl tracking-tight text-foreground tabular-nums">
            {formatClp(result.totalEstimado)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Distribuido en {result.mesesCobertura} pagos mensuales
          </p>

          <dl className="mt-5 space-y-2.5 border-t border-black/[0.08] pt-4 text-sm tabular-nums">
            <div className="flex items-center justify-between">
              <dt className="text-muted-foreground">Desde Cuenta Individual (CIC)</dt>
              <dd className="font-medium text-foreground">{formatClp(result.totalCuentaIndividual)}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-muted-foreground">Desde Fondo Solidario (FCS)</dt>
              <dd className="font-medium text-foreground">{formatClp(result.totalFondoSolidario)}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-muted-foreground">Primer giro estimado</dt>
              <dd className="font-semibold text-foreground">
                {result.cronograma[0] ? formatClp(result.cronograma[0].montoTotalMes) : "$0"}
              </dd>
            </div>
          </dl>

          <div className="mt-5 border-t border-black/[0.08] pt-4">
            <CalculatorShareBar
              slug="seguro-de-cesantia"
              title="Simulador de Seguro de Cesantía AFC Chile"
              summary={`Total estimado ${formatClp(result.totalEstimado)} en ${result.mesesCobertura} giros`}
            />
          </div>
        </aside>
      </div>

      {result.cronograma.length > 0 && (
        <section aria-labelledby="cronograma-afc" className="rounded-2xl border border-black/[0.1] bg-background p-5 sm:p-6">
          <h3 id="cronograma-afc" className="text-base font-semibold text-foreground">
            Calendario mensual de giros estimados
          </h3>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-black/[0.08] bg-[#FAFAFA] text-xs font-medium text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5">Mes</th>
                  <th className="px-4 py-2.5">% referencia</th>
                  <th className="px-4 py-2.5">Cuenta Individual</th>
                  <th className="px-4 py-2.5">Fondo Solidario</th>
                  <th className="px-4 py-2.5">Origen</th>
                  <th className="px-4 py-2.5 font-semibold text-foreground">Total mes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06] tabular-nums">
                {result.cronograma.map((row) => (
                  <tr key={row.mes}>
                    <td className="px-4 py-2.5 font-medium text-foreground">Mes {row.mes}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{row.porcentaje}%</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{formatClp(row.montoCuentaIndividual)}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{formatClp(row.montoFondoSolidario)}</td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground">{row.origen}</td>
                    <td className="px-4 py-2.5 font-semibold text-foreground">{formatClp(row.montoTotalMes)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}
