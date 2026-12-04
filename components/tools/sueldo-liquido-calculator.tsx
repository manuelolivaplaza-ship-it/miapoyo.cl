"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { ArrowUpRightIcon, CalculatorIcon, RotateCcwIcon } from "lucide-react"
import { CalculatorShareBar } from "@/components/calculators/share-bar"
import { track } from "@/lib/analytics"
import {
  AFP_OPTIONS,
  calcularSueldoBrutoDesdeLiquido,
  calculateSueldoLiquido,
  type ContractType,
  formatClp,
  type HealthSystem,
  LABOR_PARAMS,
} from "@/lib/calculators/chile-laboral"
import { programbiUrl } from "@/lib/programbi"

type CalcMode = "bruto-a-liquido" | "liquido-a-bruto"

const DEFAULT_AMOUNT = 1_200_000

export function SueldoLiquidoCalculator() {
  const searchParams = useSearchParams()
  const trackedRef = useRef(false)

  const [mode, setMode] = useState<CalcMode>(() =>
    searchParams.get("modo") === "liquido-a-bruto" ? "liquido-a-bruto" : "bruto-a-liquido",
  )
  const [amountInput, setAmountInput] = useState(() => {
    const p = searchParams.get("monto")
    return p && Number(p) > 0 ? p : String(DEFAULT_AMOUNT)
  })
  const [incluirGratificacion, setIncluirGratificacion] = useState(
    () => searchParams.get("grat") === "1",
  )
  const [noImponibleInput, setNoImponibleInput] = useState(() => {
    const p = searchParams.get("noimp")
    return p && Number(p) >= 0 ? p : "0"
  })
  const [afpId, setAfpId] = useState(() => {
    const p = searchParams.get("afp")
    return AFP_OPTIONS.some((a) => a.id === p) ? (p as string) : "modelo"
  })
  const [healthSystem, setHealthSystem] = useState<HealthSystem>(() =>
    searchParams.get("salud") === "isapre" ? "isapre" : "fonasa",
  )
  const [isapreUfInput, setIsapreUfInput] = useState(() => {
    const p = searchParams.get("isapre")
    return p && Number(p) > 0 ? p : "2.5"
  })
  const [contractType, setContractType] = useState<ContractType>(() =>
    searchParams.get("contrato") === "plazo-fijo" ? "plazo-fijo" : "indefinido",
  )
  const [ufInput, setUfInput] = useState(() => {
    const p = searchParams.get("uf")
    return p && Number(p) > 0 ? p : String(LABOR_PARAMS.defaultUf)
  })
  const [utmInput, setUtmInput] = useState(() => {
    const p = searchParams.get("utm")
    return p && Number(p) > 0 ? p : String(LABOR_PARAMS.defaultUtm)
  })

  useEffect(() => {
    const params = new URLSearchParams()
    if (mode !== "bruto-a-liquido") params.set("modo", mode)
    if (amountInput !== String(DEFAULT_AMOUNT)) params.set("monto", amountInput)
    if (incluirGratificacion && mode === "bruto-a-liquido") params.set("grat", "1")
    if (noImponibleInput !== "0") params.set("noimp", noImponibleInput)
    if (afpId !== "modelo") params.set("afp", afpId)
    if (healthSystem !== "fonasa") params.set("salud", healthSystem)
    if (healthSystem === "isapre" && isapreUfInput !== "2.5") params.set("isapre", isapreUfInput)
    if (contractType !== "indefinido") params.set("contrato", contractType)
    if (ufInput !== String(LABOR_PARAMS.defaultUf)) params.set("uf", ufInput)
    if (utmInput !== String(LABOR_PARAMS.defaultUtm)) params.set("utm", utmInput)

    const qs = params.toString()
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname
    window.history.replaceState(null, "", nextUrl)
  }, [
    mode,
    amountInput,
    incluirGratificacion,
    noImponibleInput,
    afpId,
    healthSystem,
    isapreUfInput,
    contractType,
    ufInput,
    utmInput,
  ])

  function markUsed() {
    if (!trackedRef.current) {
      trackedRef.current = true
      track("calc_use", { calculator: "sueldo-liquido", mode })
    }
  }

  const result = useMemo(() => {
    const monto = Number(amountInput) || 0
    const noImponible = Number(noImponibleInput) || 0
    const isapreUf = Number(isapreUfInput) || 0
    const ufValue = Number(ufInput) || LABOR_PARAMS.defaultUf
    const utmValue = Number(utmInput) || LABOR_PARAMS.defaultUtm

    if (mode === "liquido-a-bruto") {
      return calcularSueldoBrutoDesdeLiquido({
        liquidoObjetivo: monto,
        noImponible,
        afpId,
        healthSystem,
        isapreUf,
        contractType,
        ufValue,
        utmValue,
      })
    }

    return calculateSueldoLiquido({
      bruto: monto,
      noImponible,
      afpId,
      healthSystem,
      isapreUf,
      contractType,
      incluirGratificacionArt50: incluirGratificacion,
      ufValue,
      utmValue,
    })
  }, [
    mode,
    amountInput,
    incluirGratificacion,
    noImponibleInput,
    afpId,
    healthSystem,
    isapreUfInput,
    contractType,
    ufInput,
    utmInput,
  ])

  function handleReset() {
    setMode("bruto-a-liquido")
    setAmountInput(String(DEFAULT_AMOUNT))
    setIncluirGratificacion(false)
    setNoImponibleInput("0")
    setAfpId("modelo")
    setHealthSystem("fonasa")
    setIsapreUfInput("2.5")
    setContractType("indefinido")
    setUfInput(String(LABOR_PARAMS.defaultUf))
    setUtmInput(String(LABOR_PARAMS.defaultUtm))
  }

  const shareSummary =
    mode === "bruto-a-liquido"
      ? `Bruto ${formatClp(result.bruto)} -> Líquido ${formatClp(result.sueldoLiquido)}`
      : `Líquido objetivo ${formatClp(result.sueldoLiquido)} -> Bruto ${formatClp(result.bruto)}`

  return (
    <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
      {/* Formulario de entrada */}
      <section aria-labelledby="datos-sueldo" className="rounded-2xl border border-black/[0.1] bg-background p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] pb-4">
          <div className="flex items-center gap-2">
            <CalculatorIcon className="size-4 text-foreground" aria-hidden="true" />
            <h2 id="datos-sueldo" className="text-lg font-semibold tracking-tight text-foreground">
              Ingresa tus datos mensuales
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

        {/* Selector de sentido */}
        <div className="mt-5 grid grid-cols-2 gap-2 rounded-xl border border-black/[0.1] bg-[#FAFAFA] p-1" role="tablist" aria-label="Sentido del cálculo">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "bruto-a-liquido"}
            onClick={() => {
              markUsed()
              setMode("bruto-a-liquido")
            }}
            className={`min-h-10 rounded-lg px-3 text-xs font-medium transition-colors sm:text-sm ${
              mode === "bruto-a-liquido"
                ? "bg-foreground text-background"
                : "text-foreground hover:bg-black/[0.04]"
            }`}
          >
            Bruto a líquido
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "liquido-a-bruto"}
            onClick={() => {
              markUsed()
              setMode("liquido-a-bruto")
            }}
            className={`min-h-10 rounded-lg px-3 text-xs font-medium transition-colors sm:text-sm ${
              mode === "liquido-a-bruto"
                ? "bg-foreground text-background"
                : "text-foreground hover:bg-black/[0.04]"
            }`}
          >
            Líquido a bruto
          </button>
        </div>

        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="bruto" className="block text-sm font-medium text-foreground">
              {mode === "bruto-a-liquido"
                ? incluirGratificacion
                  ? "Sueldo base mensual (CLP)"
                  : "Sueldo bruto imponible (CLP)"
                : "Sueldo líquido deseado (CLP)"}
            </label>
            <input
              id="bruto"
              type="number"
              min={0}
              step={10000}
              inputMode="numeric"
              value={amountInput}
              onChange={(e) => {
                markUsed()
                setAmountInput(e.target.value)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3.5 text-base text-foreground tabular-nums focus:border-foreground focus:outline-none"
            />
            {mode === "bruto-a-liquido" && (
              <label className="mt-3 flex min-h-10 cursor-pointer items-center gap-2.5 rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-3.5 py-2 text-xs text-foreground">
                <input
                  type="checkbox"
                  checked={incluirGratificacion}
                  onChange={(e) => {
                    markUsed()
                    setIncluirGratificacion(e.target.checked)
                  }}
                  className="size-4 accent-foreground"
                />
                <span>
                  Sumar gratificación legal Art. 50 (25% con tope mensual de{" "}
                  {formatClp(Math.round((LABOR_PARAMS.imm * LABOR_PARAMS.gratificacionTopeImmFactor) / 12))})
                </span>
              </label>
            )}
          </div>

          <div>
            <label htmlFor="afp" className="block text-sm font-medium text-foreground">
              AFP
            </label>
            <select
              id="afp"
              value={afpId}
              onChange={(e) => {
                markUsed()
                setAfpId(e.target.value)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3 text-sm text-foreground focus:border-foreground focus:outline-none"
            >
              {AFP_OPTIONS.map((afp) => (
                <option key={afp.id} value={afp.id}>
                  {afp.name} ({(10 + afp.commissionRate * 100).toFixed(2).replace(".", ",")}%)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="contrato" className="block text-sm font-medium text-foreground">
              Tipo de contrato (AFC)
            </label>
            <select
              id="contrato"
              value={contractType}
              onChange={(e) => {
                markUsed()
                setContractType(e.target.value as ContractType)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3 text-sm text-foreground focus:border-foreground focus:outline-none"
            >
              <option value="indefinido">Indefinido (0,6% trabajador)</option>
              <option value="plazo-fijo">Plazo fijo (0% trabajador)</option>
            </select>
          </div>

          <div>
            <label htmlFor="salud" className="block text-sm font-medium text-foreground">
              Sistema de salud
            </label>
            <select
              id="salud"
              value={healthSystem}
              onChange={(e) => {
                markUsed()
                setHealthSystem(e.target.value as HealthSystem)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3 text-sm text-foreground focus:border-foreground focus:outline-none"
            >
              <option value="fonasa">Fonasa (7%)</option>
              <option value="isapre">Isapre (plan en UF, mínimo 7%)</option>
            </select>
          </div>

          {healthSystem === "isapre" ? (
            <div>
              <label htmlFor="isapre-uf" className="block text-sm font-medium text-foreground">
                Valor plan Isapre (UF)
              </label>
              <input
                id="isapre-uf"
                type="number"
                min={0}
                step={0.1}
                inputMode="decimal"
                value={isapreUfInput}
                onChange={(e) => {
                  markUsed()
                  setIsapreUfInput(e.target.value)
                }}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3.5 text-base text-foreground tabular-nums focus:border-foreground focus:outline-none"
              />
            </div>
          ) : (
            <div>
              <label htmlFor="no-imponible" className="block text-sm font-medium text-foreground">
                Asignaciones no imponibles (CLP)
              </label>
              <input
                id="no-imponible"
                type="number"
                min={0}
                step={5000}
                inputMode="numeric"
                value={noImponibleInput}
                onChange={(e) => {
                  markUsed()
                  setNoImponibleInput(e.target.value)
                }}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3.5 text-base text-foreground tabular-nums focus:border-foreground focus:outline-none"
              />
              <p className="mt-1 text-xs text-muted-foreground">Colación y movilización (opcional).</p>
            </div>
          )}

          {healthSystem === "isapre" && (
            <div className="sm:col-span-2">
              <label htmlFor="no-imponible-isapre" className="block text-sm font-medium text-foreground">
                Asignaciones no imponibles (CLP)
              </label>
              <input
                id="no-imponible-isapre"
                type="number"
                min={0}
                step={5000}
                inputMode="numeric"
                value={noImponibleInput}
                onChange={(e) => {
                  markUsed()
                  setNoImponibleInput(e.target.value)
                }}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3.5 text-base text-foreground tabular-nums focus:border-foreground focus:outline-none"
              />
              <p className="mt-1 text-xs text-muted-foreground">Colación y movilización (opcional).</p>
            </div>
          )}
        </div>

        <details className="mt-6 rounded-xl border border-black/[0.08] bg-[#FAFAFA] p-4">
          <summary className="cursor-pointer text-sm font-medium text-foreground">
            Valores de referencia UF y UTM (ajustables)
          </summary>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="uf-ref" className="block text-xs font-medium text-foreground">
                UF de referencia (CLP)
              </label>
              <input
                id="uf-ref"
                type="number"
                min={1}
                step={100}
                inputMode="numeric"
                value={ufInput}
                onChange={(e) => setUfInput(e.target.value)}
                className="mt-1 min-h-10 w-full rounded-lg border border-black/[0.15] bg-background px-3 text-sm text-foreground tabular-nums focus:border-foreground focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="utm-ref" className="block text-xs font-medium text-foreground">
                UTM de referencia (CLP)
              </label>
              <input
                id="utm-ref"
                type="number"
                min={1}
                step={100}
                inputMode="numeric"
                value={utmInput}
                onChange={(e) => setUtmInput(e.target.value)}
                className="mt-1 min-h-10 w-full rounded-lg border border-black/[0.15] bg-background px-3 text-sm text-foreground tabular-nums focus:border-foreground focus:outline-none"
              />
            </div>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Topes imponibles vigentes 2026: {LABOR_PARAMS.topeImponibleAfpSaludUf} UF (AFP y Salud) y{" "}
            {LABOR_PARAMS.topeImponibleAfcUf} UF (AFC).
          </p>
        </details>
      </section>

      {/* Resultado */}
      <div className="space-y-5 lg:sticky lg:top-24">
        <section
          aria-labelledby="resultado-sueldo"
          className="rounded-2xl border border-neutral-800 bg-[#121210] p-6 text-white shadow-[0_20px_50px_-24px_rgb(0_0_0/0.45)]"
        >
          <p className="text-xs font-semibold tracking-wider text-neutral-300 uppercase">
            {mode === "bruto-a-liquido" ? "Sueldo líquido estimado" : "Sueldo bruto requerido"}
          </p>
          <p id="resultado-sueldo" className="display mt-2 text-4xl tracking-tight tabular-nums sm:text-5xl">
            {mode === "bruto-a-liquido" ? formatClp(result.sueldoLiquido) : formatClp(result.bruto)}
          </p>
          <p className="mt-2 text-sm text-neutral-300">
            Descuentos legales totales:{" "}
            <span className="font-medium text-white tabular-nums">{formatClp(result.totalDescuentos)}</span>
          </p>

          <dl className="mt-6 space-y-2.5 border-t border-white/15 pt-4 text-sm">
            {result.gratificacionArt50 > 0 && (
              <>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-neutral-300">Sueldo base</dt>
                  <dd className="text-neutral-100 tabular-nums">{formatClp(result.sueldoBase)}</dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-neutral-300">Gratificación legal Art. 50</dt>
                  <dd className="text-neutral-100 tabular-nums">+{formatClp(result.gratificacionArt50)}</dd>
                </div>
              </>
            )}
            <div className="flex items-center justify-between gap-4">
              <dt className="text-neutral-300">Sueldo bruto imponible</dt>
              <dd className="font-medium text-white tabular-nums">{formatClp(result.bruto)}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-neutral-300">
                AFP ({(result.afpRateTotal * 100).toFixed(2).replace(".", ",")}%)
              </dt>
              <dd className="text-neutral-100 tabular-nums">-{formatClp(result.afpTotal)}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-neutral-300">
                Salud {healthSystem === "isapre" ? "(Isapre)" : "(Fonasa 7%)"}
              </dt>
              <dd className="text-neutral-100 tabular-nums">-{formatClp(result.saludTotal)}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-neutral-300">
                Seguro de Cesantía ({(result.afcRate * 100).toFixed(1).replace(".", ",")}%)
              </dt>
              <dd className="text-neutral-100 tabular-nums">-{formatClp(result.afc)}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-neutral-300">Impuesto Único ({result.tramoLabel})</dt>
              <dd className="text-neutral-100 tabular-nums">-{formatClp(result.impuestoUnico)}</dd>
            </div>
            {result.noImponible > 0 && (
              <div className="flex items-center justify-between gap-4 border-t border-white/15 pt-2.5">
                <dt className="text-neutral-300">No imponible</dt>
                <dd className="font-medium text-white tabular-nums">+{formatClp(result.noImponible)}</dd>
              </div>
            )}
            <div className="flex items-center justify-between gap-4 border-t border-white/15 pt-2.5">
              <dt className="font-medium text-white">Sueldo líquido final</dt>
              <dd className="font-semibold text-white tabular-nums">{formatClp(result.sueldoLiquido)}</dd>
            </div>
          </dl>
        </section>

        <CalculatorShareBar
          slug="sueldo-liquido"
          title="Cálculo de sueldo líquido en MiApoyo"
          summary={shareSummary}
        />

        {/* Bloque contextual ProgramBI */}
        <div className="rounded-2xl border border-black/[0.1] bg-[#FAFAFA] p-5">
          <p className="text-sm font-medium text-foreground">
            ¿Prefieres armar tu planilla? Hazlo en Excel en ProgramBI
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Aprende a construir plantillas de remuneraciones y cálculos con fórmulas en Excel y Power BI.
          </p>
          <a
            href={programbiUrl("calculadora-sueldo-liquido", "/cursos/excel", "excel")}
            target="_blank"
            rel="noopener"
            data-track="click_programbi"
            data-section="calculadora-sueldo-liquido"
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
