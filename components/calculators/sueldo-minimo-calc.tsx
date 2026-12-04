"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { CalculatorIcon, RotateCcwIcon } from "lucide-react"
import { CalculatorShareBar } from "@/components/calculators/share-bar"
import { track } from "@/lib/analytics"
import {
  AFP_OPTIONS,
  calcularSueldoMinimo,
  type ContractType,
  formatClp,
  type HealthSystem,
} from "@/lib/calculators/chile-laboral"
import { getCurrentJornadaHours } from "@/lib/calculators/params"

const JORNADA_LEGAL = getCurrentJornadaHours("2026-12-03")
const DEFAULT_HORAS = String(JORNADA_LEGAL)
const DEFAULT_TRAMO: "general" | "menor18_mayor65" = "general"
const DEFAULT_AFP = "uno"
const DEFAULT_HEALTH: HealthSystem = "fonasa"
const DEFAULT_CONTRACT: ContractType = "indefinido"

export function SueldoMinimoCalc() {
  const searchParams = useSearchParams()
  const trackedRef = useRef(false)

  const [horasInput, setHorasInput] = useState(() => searchParams.get("horas") ?? DEFAULT_HORAS)
  const [tramoEdad, setTramoEdad] = useState<"general" | "menor18_mayor65">(() =>
    searchParams.get("tramo") === "menor18_mayor65" ? "menor18_mayor65" : DEFAULT_TRAMO,
  )
  const [afpId, setAfpId] = useState(() => searchParams.get("afp") ?? DEFAULT_AFP)
  const [contractType, setContractType] = useState<ContractType>(() =>
    searchParams.get("contrato") === "plazo-fijo" ? "plazo-fijo" : DEFAULT_CONTRACT,
  )
  const [incluirGrat, setIncluirGrat] = useState(() => searchParams.get("grat") === "si")

  useEffect(() => {
    const params = new URLSearchParams()
    if (horasInput !== DEFAULT_HORAS) params.set("horas", horasInput)
    if (tramoEdad !== DEFAULT_TRAMO) params.set("tramo", tramoEdad)
    if (afpId !== DEFAULT_AFP) params.set("afp", afpId)
    if (contractType !== DEFAULT_CONTRACT) params.set("contrato", contractType)
    if (incluirGrat) params.set("grat", "si")

    const qs = params.toString()
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname
    window.history.replaceState(null, "", nextUrl)
  }, [horasInput, tramoEdad, afpId, contractType, incluirGrat])

  function markUsed() {
    if (!trackedRef.current) {
      trackedRef.current = true
      track("calc_use", { calculator: "sueldo-minimo" })
    }
  }

  const result = useMemo(
    () =>
      calcularSueldoMinimo({
        jornadaHoras: Number(horasInput) || JORNADA_LEGAL,
        jornadaCompletaHoras: JORNADA_LEGAL,
        tramoEdad,
        afpId,
        healthSystem: DEFAULT_HEALTH,
        contractType,
        incluirGratificacionArt50: incluirGrat,
      }),
    [horasInput, tramoEdad, afpId, contractType, incluirGrat],
  )

  function handleReset() {
    setHorasInput(DEFAULT_HORAS)
    setTramoEdad(DEFAULT_TRAMO)
    setAfpId(DEFAULT_AFP)
    setContractType(DEFAULT_CONTRACT)
    setIncluirGrat(false)
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
      <section aria-labelledby="datos-imm" className="rounded-2xl border border-black/[0.1] bg-background p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] pb-4">
          <div className="flex items-center gap-2">
            <CalculatorIcon className="size-4 text-foreground" aria-hidden="true" />
            <h2 id="datos-imm" className="text-lg font-semibold tracking-tight text-foreground">
              Jornada semanal y tramo legal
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
            <label htmlFor="horas-imm" className="block text-sm font-medium text-foreground">
              Horas semanales pactadas (máx. {JORNADA_LEGAL}h)
            </label>
            <input
              id="horas-imm"
              type="number"
              min={1}
              max={JORNADA_LEGAL}
              step={1}
              value={horasInput}
              onChange={(e) => {
                markUsed()
                setHorasInput(e.target.value)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm tabular-nums text-foreground focus:border-foreground focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="tramo-imm" className="block text-sm font-medium text-foreground">
              Tramo etario legal
            </label>
            <select
              id="tramo-imm"
              value={tramoEdad}
              onChange={(e) => {
                markUsed()
                setTramoEdad(e.target.value as "general" | "menor18_mayor65")
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm text-foreground focus:border-foreground focus:outline-none"
            >
              <option value="general">Trabajador 18 a 65 años</option>
              <option value="menor18_mayor65">Menor de 18 o mayor de 65 años</option>
            </select>
          </div>

          <div>
            <label htmlFor="afp-imm" className="block text-sm font-medium text-foreground">
              AFP (para estimar líquido)
            </label>
            <select
              id="afp-imm"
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
            <label htmlFor="contrato-imm" className="block text-sm font-medium text-foreground">
              Tipo de contrato
            </label>
            <select
              id="contrato-imm"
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
              <span>Sumar gratificación legal Art. 50 (25% adicional sobre el sueldo base)</span>
            </label>
          </div>
        </div>
      </section>

      <aside className="rounded-2xl border border-black/[0.1] bg-[#FAFAFA] p-5 sm:p-6">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Sueldo mínimo proporcional bruto
        </p>
        <p className="mt-1 font-serif text-4xl tracking-tight text-foreground tabular-nums">
          {formatClp(result.brutoMinimoProporcional)}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {result.jornadaHoras}h de {result.jornadaCompletaHoras}h semanales ({(result.proporcion * 100).toFixed(1).replace(".", ",")}%)
        </p>

        <dl className="mt-5 space-y-2.5 border-t border-black/[0.08] pt-4 text-sm tabular-nums">
          <div className="flex items-center justify-between">
            <dt className="text-muted-foreground">Bruto total (con gratificación)</dt>
            <dd className="font-medium text-foreground">{formatClp(result.liquidacion.bruto)}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-muted-foreground">Descuentos legales (AFP, Fonasa, AFC)</dt>
            <dd className="font-medium text-foreground">-{formatClp(result.liquidacion.totalDescuentos)}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="font-semibold text-foreground">Líquido aproximado</dt>
            <dd className="font-semibold text-foreground">{formatClp(result.liquidacion.sueldoLiquido)}</dd>
          </div>
          <div className="flex items-center justify-between border-t border-black/[0.08] pt-2.5">
            <dt className="text-muted-foreground">Valor hora mínima ordinaria</dt>
            <dd className="font-medium text-foreground">{formatClp(result.valorHoraMinima)}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-muted-foreground">Valor día mínimo</dt>
            <dd className="font-medium text-foreground">{formatClp(result.valorDiarioMinimo)}</dd>
          </div>
        </dl>

        <div className="mt-5 border-t border-black/[0.08] pt-4">
          <CalculatorShareBar
            slug="sueldo-minimo"
            title="Calculadora de sueldo mínimo en Chile"
            summary={`Bruto ${formatClp(result.brutoMinimoProporcional)} (${result.jornadaHoras}h), líquido aprox. ${formatClp(result.liquidacion.sueldoLiquido)}`}
          />
        </div>
      </aside>
    </div>
  )
}
