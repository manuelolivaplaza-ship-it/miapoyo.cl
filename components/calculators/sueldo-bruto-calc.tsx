"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { CalculatorIcon, RotateCcwIcon } from "lucide-react"
import { CalculatorShareBar } from "@/components/calculators/share-bar"
import { track } from "@/lib/analytics"
import {
  AFP_OPTIONS,
  calcularSueldoBrutoDesdeLiquido,
  type ContractType,
  formatClp,
  type HealthSystem,
  LABOR_PARAMS,
} from "@/lib/calculators/chile-laboral"

const DEFAULT_LIQUIDO = 1_200_000
const DEFAULT_NO_IMP = 0
const DEFAULT_AFP = "modelo"
const DEFAULT_HEALTH: HealthSystem = "fonasa"
const DEFAULT_ISAPRE_UF = "3.5"
const DEFAULT_CONTRACT: ContractType = "indefinido"

export function SueldoBrutoCalc() {
  const searchParams = useSearchParams()
  const trackedRef = useRef(false)

  const [liquidoInput, setLiquidoInput] = useState(() => {
    const p = searchParams.get("liquido")
    return p && Number(p) > 0 ? p : String(DEFAULT_LIQUIDO)
  })
  const [noImpInput, setNoImpInput] = useState(() => {
    const p = searchParams.get("noimp")
    return p && Number(p) >= 0 ? p : String(DEFAULT_NO_IMP)
  })
  const [afpId, setAfpId] = useState(() => searchParams.get("afp") ?? DEFAULT_AFP)
  const [healthSystem, setHealthSystem] = useState<HealthSystem>(() =>
    searchParams.get("salud") === "isapre" ? "isapre" : DEFAULT_HEALTH,
  )
  const [isapreUfInput, setIsapreUfInput] = useState(() => searchParams.get("ufplan") ?? DEFAULT_ISAPRE_UF)
  const [contractType, setContractType] = useState<ContractType>(() =>
    searchParams.get("contrato") === "plazo-fijo" ? "plazo-fijo" : DEFAULT_CONTRACT,
  )

  useEffect(() => {
    const params = new URLSearchParams()
    if (liquidoInput !== String(DEFAULT_LIQUIDO)) params.set("liquido", liquidoInput)
    if (noImpInput !== String(DEFAULT_NO_IMP)) params.set("noimp", noImpInput)
    if (afpId !== DEFAULT_AFP) params.set("afp", afpId)
    if (healthSystem !== DEFAULT_HEALTH) params.set("salud", healthSystem)
    if (healthSystem === "isapre" && isapreUfInput !== DEFAULT_ISAPRE_UF) params.set("ufplan", isapreUfInput)
    if (contractType !== DEFAULT_CONTRACT) params.set("contrato", contractType)

    const qs = params.toString()
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname
    window.history.replaceState(null, "", nextUrl)
  }, [liquidoInput, noImpInput, afpId, healthSystem, isapreUfInput, contractType])

  function markUsed() {
    if (!trackedRef.current) {
      trackedRef.current = true
      track("calc_use", { calculator: "sueldo-bruto" })
    }
  }

  const result = useMemo(
    () =>
      calcularSueldoBrutoDesdeLiquido({
        liquidoObjetivo: Number(liquidoInput) || 0,
        noImponible: Number(noImpInput) || 0,
        afpId,
        healthSystem,
        isapreUf: Number(isapreUfInput) || 0,
        contractType,
      }),
    [liquidoInput, noImpInput, afpId, healthSystem, isapreUfInput, contractType],
  )

  function handleReset() {
    setLiquidoInput(String(DEFAULT_LIQUIDO))
    setNoImpInput(String(DEFAULT_NO_IMP))
    setAfpId(DEFAULT_AFP)
    setHealthSystem(DEFAULT_HEALTH)
    setIsapreUfInput(DEFAULT_ISAPRE_UF)
    setContractType(DEFAULT_CONTRACT)
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
      <section aria-labelledby="datos-sueldo-bruto" className="rounded-2xl border border-black/[0.1] bg-background p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] pb-4">
          <div className="flex items-center gap-2">
            <CalculatorIcon className="size-4 text-foreground" aria-hidden="true" />
            <h2 id="datos-sueldo-bruto" className="text-lg font-semibold tracking-tight text-foreground">
              Ingresa el líquido que quieres recibir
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
            <label htmlFor="liquido-objetivo" className="block text-sm font-medium text-foreground">
              Sueldo líquido deseado (CLP)
            </label>
            <input
              id="liquido-objetivo"
              type="number"
              min={0}
              step={10000}
              value={liquidoInput}
              onChange={(e) => {
                markUsed()
                setLiquidoInput(e.target.value)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm tabular-nums text-foreground focus:border-foreground focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="no-imp-bruto" className="block text-sm font-medium text-foreground">
              Colación y movilización no imponible (CLP)
            </label>
            <input
              id="no-imp-bruto"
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
            <label htmlFor="afp-bruto" className="block text-sm font-medium text-foreground">
              AFP
            </label>
            <select
              id="afp-bruto"
              value={afpId}
              onChange={(e) => {
                markUsed()
                setAfpId(e.target.value)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm text-foreground focus:border-foreground focus:outline-none"
            >
              {AFP_OPTIONS.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({(LABOR_PARAMS.afpCotizacionObligatoriaPct + a.comisionPct).toFixed(2).replace(".", ",")}%)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="contrato-bruto" className="block text-sm font-medium text-foreground">
              Tipo de contrato
            </label>
            <select
              id="contrato-bruto"
              value={contractType}
              onChange={(e) => {
                markUsed()
                setContractType(e.target.value as ContractType)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm text-foreground focus:border-foreground focus:outline-none"
            >
              <option value="indefinido">Indefinido (0,6% AFC)</option>
              <option value="plazo-fijo">Plazo fijo / obra (0% AFC trabajador)</option>
            </select>
          </div>

          <div>
            <label htmlFor="salud-bruto" className="block text-sm font-medium text-foreground">
              Sistema de salud
            </label>
            <select
              id="salud-bruto"
              value={healthSystem}
              onChange={(e) => {
                markUsed()
                setHealthSystem(e.target.value as HealthSystem)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm text-foreground focus:border-foreground focus:outline-none"
            >
              <option value="fonasa">Fonasa (7%)</option>
              <option value="isapre">Isapre (plan pactado en UF)</option>
            </select>
          </div>

          {healthSystem === "isapre" && (
            <div>
              <label htmlFor="isapre-uf-bruto" className="block text-sm font-medium text-foreground">
                Valor plan Isapre (UF)
              </label>
              <input
                id="isapre-uf-bruto"
                type="number"
                min={0}
                step={0.1}
                value={isapreUfInput}
                onChange={(e) => {
                  markUsed()
                  setIsapreUfInput(e.target.value)
                }}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm tabular-nums text-foreground focus:border-foreground focus:outline-none"
              />
            </div>
          )}
        </div>
      </section>

      <aside className="rounded-2xl border border-black/[0.1] bg-[#FAFAFA] p-5 sm:p-6">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Sueldo bruto necesario</p>
        <p className="mt-1 font-serif text-4xl tracking-tight text-foreground tabular-nums">
          {formatClp(result.bruto)}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Para obtener un líquido estimado de {formatClp(result.sueldoLiquido)}
        </p>

        <dl className="mt-5 space-y-2.5 border-t border-black/[0.08] pt-4 text-sm tabular-nums">
          <div className="flex items-center justify-between">
            <dt className="text-muted-foreground">AFP ({(result.afpRateTotal * 100).toFixed(2).replace(".", ",")}%)</dt>
            <dd className="font-medium text-foreground">-{formatClp(result.afpTotal)}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-muted-foreground">Salud</dt>
            <dd className="font-medium text-foreground">-{formatClp(result.saludTotal)}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-muted-foreground">AFC ({(result.afcRate * 100).toFixed(1).replace(".", ",")}%)</dt>
            <dd className="font-medium text-foreground">-{formatClp(result.afc)}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-muted-foreground">Impuesto Único ({result.tramoLabel})</dt>
            <dd className="font-medium text-foreground">-{formatClp(result.impuestoUnico)}</dd>
          </div>
          {result.noImponible > 0 && (
            <div className="flex items-center justify-between">
              <dt className="text-muted-foreground">Haberes no imponibles</dt>
              <dd className="font-medium text-foreground">+{formatClp(result.noImponible)}</dd>
            </div>
          )}
          <div className="flex items-center justify-between border-t border-black/[0.08] pt-2.5">
            <dt className="font-semibold text-foreground">Total descuentos</dt>
            <dd className="font-semibold text-foreground">-{formatClp(result.totalDescuentos)}</dd>
          </div>
        </dl>

        <div className="mt-5 border-t border-black/[0.08] pt-4">
          <CalculatorShareBar
            slug="sueldo-bruto"
            title="Cálculo de sueldo bruto en Chile"
            summary={`Bruto necesario ${formatClp(result.bruto)} para líquido ${formatClp(result.sueldoLiquido)}`}
          />
        </div>
      </aside>
    </div>
  )
}
