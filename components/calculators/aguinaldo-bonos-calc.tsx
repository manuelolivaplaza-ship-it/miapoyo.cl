"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { CalculatorIcon, RotateCcwIcon } from "lucide-react"
import { CalculatorShareBar } from "@/components/calculators/share-bar"
import { track } from "@/lib/analytics"
import {
  AFP_OPTIONS,
  calcularImpuestoAguinaldoBonos,
  type ContractType,
  formatClp,
  type HealthSystem,
} from "@/lib/calculators/chile-laboral"

const DEFAULT_SUELDO = 1_400_000
const DEFAULT_BONO = 350_000
const DEFAULT_AFP = "modelo"
const DEFAULT_HEALTH: HealthSystem = "fonasa"
const DEFAULT_CONTRATO: ContractType = "indefinido"

export function AguinaldoBonosCalc() {
  const searchParams = useSearchParams()
  const trackedRef = useRef(false)

  const [sueldoInput, setSueldoInput] = useState(() => searchParams.get("sueldo") ?? String(DEFAULT_SUELDO))
  const [bonoInput, setBonoInput] = useState(() => searchParams.get("bono") ?? String(DEFAULT_BONO))
  const [afpId, setAfpId] = useState(() => searchParams.get("afp") ?? DEFAULT_AFP)
  const [contractType, setContractType] = useState<ContractType>(() =>
    searchParams.get("contrato") === "plazo-fijo" ? "plazo-fijo" : DEFAULT_CONTRATO,
  )

  useEffect(() => {
    const params = new URLSearchParams()
    if (sueldoInput !== String(DEFAULT_SUELDO)) params.set("sueldo", sueldoInput)
    if (bonoInput !== String(DEFAULT_BONO)) params.set("bono", bonoInput)
    if (afpId !== DEFAULT_AFP) params.set("afp", afpId)
    if (contractType !== DEFAULT_CONTRATO) params.set("contrato", contractType)

    const qs = params.toString()
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname
    window.history.replaceState(null, "", nextUrl)
  }, [sueldoInput, bonoInput, afpId, contractType])

  function markUsed() {
    if (!trackedRef.current) {
      trackedRef.current = true
      track("calc_use", { calculator: "impuesto-aguinaldo-bonos" })
    }
  }

  const result = useMemo(
    () =>
      calcularImpuestoAguinaldoBonos({
        sueldoBrutoHabitual: Number(sueldoInput) || 0,
        montoBonoAguinaldo: Number(bonoInput) || 0,
        afpId,
        healthSystem: DEFAULT_HEALTH,
        contractType,
      }),
    [sueldoInput, bonoInput, afpId, contractType],
  )

  function handleReset() {
    setSueldoInput(String(DEFAULT_SUELDO))
    setBonoInput(String(DEFAULT_BONO))
    setAfpId(DEFAULT_AFP)
    setContractType(DEFAULT_CONTRATO)
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
      <section aria-labelledby="datos-bono" className="rounded-2xl border border-black/[0.1] bg-background p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] pb-4">
          <div className="flex items-center gap-2">
            <CalculatorIcon className="size-4 text-foreground" aria-hidden="true" />
            <h2 id="datos-bono" className="text-lg font-semibold tracking-tight text-foreground">
              Sueldo habitual y monto del bono o aguinaldo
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
            <label htmlFor="sueldo-bono" className="block text-sm font-medium text-foreground">
              Sueldo bruto habitual (CLP)
            </label>
            <input
              id="sueldo-bono"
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
            <label htmlFor="monto-bono" className="block text-sm font-medium text-foreground">
              Aguinaldo o bono bruto imponible (CLP)
            </label>
            <input
              id="monto-bono"
              type="number"
              min={0}
              step={10000}
              value={bonoInput}
              onChange={(e) => {
                markUsed()
                setBonoInput(e.target.value)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm tabular-nums text-foreground focus:border-foreground focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="afp-bono" className="block text-sm font-medium text-foreground">
              AFP
            </label>
            <select
              id="afp-bono"
              value={afpId}
              onChange={(e) => {
                markUsed()
                setAfpId(e.target.value)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm text-foreground focus:border-foreground focus:outline-none"
            >
              {AFP_OPTIONS.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="contrato-bono" className="block text-sm font-medium text-foreground">
              Tipo de contrato
            </label>
            <select
              id="contrato-bono"
              value={contractType}
              onChange={(e) => {
                markUsed()
                setContractType(e.target.value as ContractType)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm text-foreground focus:border-foreground focus:outline-none"
            >
              <option value="indefinido">Indefinido</option>
              <option value="plazo-fijo">Plazo fijo</option>
            </select>
          </div>
        </div>
      </section>

      <aside className="rounded-2xl border border-black/[0.1] bg-[#FAFAFA] p-5 sm:p-6">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Bono líquido adicional</p>
        <p className="mt-1 font-serif text-4xl tracking-tight text-foreground tabular-nums">
          {formatClp(result.liquidoAdicionalRecibido)}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Retención total del bono: {result.tasaRetencionTotalBonoPct}%
          {result.cambioDeTramo ? " (sube de tramo SII en el mes)" : ""}
        </p>

        <dl className="mt-5 space-y-2.5 border-t border-black/[0.08] pt-4 text-sm tabular-nums">
          <div className="flex items-center justify-between">
            <dt className="text-muted-foreground">Bono bruto ingresado</dt>
            <dd className="font-medium text-foreground">{formatClp(result.montoBonoBruto)}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-muted-foreground">Cotizaciones adicionales (AFP/Salud/AFC)</dt>
            <dd className="font-medium text-foreground">-{formatClp(result.descuentosPrevisionalesBono)}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-muted-foreground">Impuesto Único marginal adicional</dt>
            <dd className="font-medium text-foreground">-{formatClp(result.impuestoAdicionalBono)}</dd>
          </div>
          <div className="flex items-center justify-between border-t border-black/[0.08] pt-2.5">
            <dt className="text-muted-foreground">Líquido mes normal</dt>
            <dd className="font-medium text-foreground">{formatClp(result.mesNormal.sueldoLiquido)}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="font-semibold text-foreground">Líquido mes con bono</dt>
            <dd className="font-semibold text-foreground">{formatClp(result.mesConBono.sueldoLiquido)}</dd>
          </div>
        </dl>

        <div className="mt-5 border-t border-black/[0.08] pt-4">
          <CalculatorShareBar
            slug="impuesto-aguinaldo-bonos"
            title="Impuesto a aguinaldo y bonos en Chile"
            summary={`De ${formatClp(result.montoBonoBruto)} brutos recibes ${formatClp(result.liquidoAdicionalRecibido)} líquidos`}
          />
        </div>
      </aside>
    </div>
  )
}
