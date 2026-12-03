"use client"

import { useMemo, useState } from "react"
import { ArrowUpRightIcon, CalculatorIcon, RotateCcwIcon } from "lucide-react"
import {
  AFP_OPTIONS,
  calculateSueldoLiquido,
  type ContractType,
  formatClp,
  type HealthSystem,
  LABOR_PARAMS,
} from "@/lib/calculators/chile-laboral"
import { programbiUrl } from "@/lib/programbi"

const DEFAULT_BRUTO = 1_200_000

export function SueldoLiquidoCalculator() {
  const [brutoInput, setBrutoInput] = useState(String(DEFAULT_BRUTO))
  const [noImponibleInput, setNoImponibleInput] = useState("0")
  const [afpId, setAfpId] = useState("modelo")
  const [healthSystem, setHealthSystem] = useState<HealthSystem>("fonasa")
  const [isapreUfInput, setIsapreUfInput] = useState("2.5")
  const [contractType, setContractType] = useState<ContractType>("indefinido")
  const [ufInput, setUfInput] = useState(String(LABOR_PARAMS.defaultUf))
  const [utmInput, setUtmInput] = useState(String(LABOR_PARAMS.defaultUtm))

  const result = useMemo(() => {
    const bruto = Number(brutoInput) || 0
    const noImponible = Number(noImponibleInput) || 0
    const isapreUf = Number(isapreUfInput) || 0
    const ufValue = Number(ufInput) || LABOR_PARAMS.defaultUf
    const utmValue = Number(utmInput) || LABOR_PARAMS.defaultUtm

    return calculateSueldoLiquido({
      bruto,
      noImponible,
      afpId,
      healthSystem,
      isapreUf,
      contractType,
      ufValue,
      utmValue,
    })
  }, [brutoInput, noImponibleInput, afpId, healthSystem, isapreUfInput, contractType, ufInput, utmInput])

  function handleReset() {
    setBrutoInput(String(DEFAULT_BRUTO))
    setNoImponibleInput("0")
    setAfpId("modelo")
    setHealthSystem("fonasa")
    setIsapreUfInput("2.5")
    setContractType("indefinido")
    setUfInput(String(LABOR_PARAMS.defaultUf))
    setUtmInput(String(LABOR_PARAMS.defaultUtm))
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
      {/* Formulario de entrada */}
      <section aria-labelledby="datos-sueldo" className="rounded-2xl border border-black/[0.1] bg-background p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3 border-b border-black/[0.08] pb-4">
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

        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="bruto" className="block text-sm font-medium text-foreground">
              Sueldo bruto imponible (CLP)
            </label>
            <input
              id="bruto"
              type="number"
              min={0}
              step={10000}
              inputMode="numeric"
              value={brutoInput}
              onChange={(e) => setBrutoInput(e.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3.5 text-base text-foreground tabular-nums focus:border-foreground focus:outline-none"
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Incluye sueldo base, gratificación legal y bonos imponibles.
            </p>
          </div>

          <div>
            <label htmlFor="afp" className="block text-sm font-medium text-foreground">
              AFP
            </label>
            <select
              id="afp"
              value={afpId}
              onChange={(e) => setAfpId(e.target.value)}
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
              onChange={(e) => setContractType(e.target.value as ContractType)}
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
              onChange={(e) => setHealthSystem(e.target.value as HealthSystem)}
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
                onChange={(e) => setIsapreUfInput(e.target.value)}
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
                onChange={(e) => setNoImponibleInput(e.target.value)}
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
                onChange={(e) => setNoImponibleInput(e.target.value)}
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
            Topes imponibles vigentes: {LABOR_PARAMS.topeImponibleAfpSaludUf} UF (AFP y Salud) y{" "}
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
            Sueldo líquido estimado
          </p>
          <p id="resultado-sueldo" className="display mt-2 text-4xl tracking-tight tabular-nums sm:text-5xl">
            {formatClp(result.sueldoLiquido)}
          </p>
          <p className="mt-2 text-sm text-neutral-300">
            Descuentos legales totales: <span className="font-medium text-white tabular-nums">{formatClp(result.totalDescuentos)}</span>
          </p>

          <dl className="mt-6 space-y-2.5 border-t border-white/15 pt-4 text-sm">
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
          </dl>
        </section>

        {/* Bloque contextual ProgramBI */}
        <div className="rounded-2xl border border-black/[0.1] bg-[#FAFAFA] p-5">
          <p className="text-sm font-medium text-foreground">
            ¿Prefieres armar tu planilla? Hazlo en Excel en ProgramBI
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Aprende a construir plantillas de remuneraciones y cálculos con fórmulas en Excel.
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
