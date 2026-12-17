"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { ArrowRightIcon, CalculatorIcon, InfoIcon, RotateCcwIcon } from "lucide-react"
import { CalculatorShareBar } from "@/components/calculators/share-bar"
import { track } from "@/lib/analytics"
import {
  calcularCostoEmpleador,
  type ContractType,
  formatClp,
  LABOR_PARAMS,
} from "@/lib/calculators/chile-laboral"

export interface CuantoOfrecerCargo {
  slug: string
  name: string
  groupCode: string
  groupName: string
}

export interface CuantoOfrecerRegion {
  slug: string
  name: string
}

export interface SerializedSalaryCell {
  p10: number | null
  p25: number | null
  p50: number | null
  p75: number | null
  p90: number | null
  referencePeriod: string
  pricesMonth: string
  sourceNote: string
  hasRange: boolean
  publishable: boolean
}

const INSUFFICIENT_MSG = "Sin dato suficiente según umbral estadístico del INE"

function formatCellValue(value: number | null): string {
  return value === null ? INSUFFICIENT_MSG : formatClp(value)
}

export function CuantoOfrecerCalc({
  cargos,
  regions,
  salaryMap,
}: {
  cargos: CuantoOfrecerCargo[]
  regions: CuantoOfrecerRegion[]
  salaryMap: Record<string, SerializedSalaryCell>
}) {
  const trackedRef = useRef(false)
  const defaultCargo = cargos[0]?.slug ?? ""

  const [cargoSlug, setCargoSlug] = useState(defaultCargo)
  const [regionSlug, setRegionSlug] = useState("nacional")
  const [includeEmployerCost, setIncludeEmployerCost] = useState(true)
  const [contractType, setContractType] = useState<ContractType>("indefinido")
  const [incluirGratArt50, setIncluirGratArt50] = useState(true)
  const [percentileRef, setPercentileRef] = useState<"p25" | "p50" | "p75">("p50")

  const selectedCargo = useMemo(
    () => cargos.find((c) => c.slug === cargoSlug) ?? cargos[0],
    [cargos, cargoSlug],
  )

  const cell = useMemo(() => {
    if (!selectedCargo) return null
    return salaryMap[`${selectedCargo.groupCode}::${regionSlug}`] ?? null
  }, [salaryMap, selectedCargo, regionSlug])

  useEffect(() => {
    const params = new URLSearchParams()
    if (cargoSlug && cargoSlug !== defaultCargo) params.set("cargo", cargoSlug)
    if (regionSlug !== "nacional") params.set("region", regionSlug)

    const qs = params.toString()
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname
    window.history.replaceState(null, "", nextUrl)
  }, [cargoSlug, defaultCargo, regionSlug])

  function markUsed() {
    if (!trackedRef.current) {
      trackedRef.current = true
      track("calc_use", { calculator: "cuanto-ofrecer-sueldo" })
    }
  }

  const selectedLiquidRef = useMemo(() => {
    if (!cell || !cell.publishable) return null
    if (percentileRef === "p25" && cell.p25 !== null) return cell.p25
    if (percentileRef === "p75" && cell.p75 !== null) return cell.p75
    return cell.p50
  }, [cell, percentileRef])

  const employerCost = useMemo(() => {
    if (!includeEmployerCost || selectedLiquidRef === null) return null
    return calcularCostoEmpleador({
      sueldoBase: selectedLiquidRef,
      incluirGratificacionArt50: incluirGratArt50,
      contractType,
      mutualAdicionalPct: 0,
    })
  }, [includeEmployerCost, selectedLiquidRef, incluirGratArt50, contractType])

  function handleReset() {
    setCargoSlug(defaultCargo)
    setRegionSlug("nacional")
    setIncludeEmployerCost(true)
    setContractType("indefinido")
    setIncluirGratArt50(true)
    setPercentileRef("p50")
  }

  const regionLabel =
    regionSlug === "nacional"
      ? "Todo Chile (Nacional)"
      : (regions.find((r) => r.slug === regionSlug)?.name ?? regionSlug)

  const summaryText =
    cell && cell.publishable && cell.p50 !== null
      ? `${selectedCargo?.name ?? "Cargo"} en ${regionLabel}: mediana líquida ${formatClp(cell.p50)} (${cell.referencePeriod})`
      : `${selectedCargo?.name ?? "Cargo"} en ${regionLabel}: ${INSUFFICIENT_MSG}`

  return (
    <div className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
      <section
        aria-labelledby="config-cuanto-ofrecer"
        className="rounded-2xl border border-black/[0.1] bg-background p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] pb-4">
          <div className="flex items-center gap-2">
            <CalculatorIcon className="size-4 text-foreground" aria-hidden="true" />
            <h2 id="config-cuanto-ofrecer" className="text-lg font-semibold tracking-tight text-foreground">
              Cargo y ubicación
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
            <label htmlFor="co-cargo" className="block text-sm font-medium text-foreground">
              Cargo
            </label>
            <select
              id="co-cargo"
              value={cargoSlug}
              onChange={(e) => {
                markUsed()
                setCargoSlug(e.target.value)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm text-foreground focus:border-foreground focus:outline-none"
            >
              {cargos.map((cargo) => (
                <option key={cargo.slug} value={cargo.slug}>
                  {cargo.name}
                </option>
              ))}
            </select>
            {selectedCargo && (
              <p className="mt-1.5 text-xs text-muted-foreground">
                Gran grupo CIUO-08.cl {selectedCargo.groupCode}: {selectedCargo.groupName}
              </p>
            )}
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="co-region" className="block text-sm font-medium text-foreground">
              Región
            </label>
            <select
              id="co-region"
              value={regionSlug}
              onChange={(e) => {
                markUsed()
                setRegionSlug(e.target.value)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm text-foreground focus:border-foreground focus:outline-none"
            >
              <option value="nacional">Todo Chile (Nacional)</option>
              {regions.map((reg) => (
                <option key={reg.slug} value={reg.slug}>
                  {reg.name}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2 border-t border-black/[0.08] pt-4">
            <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-black/[0.14] px-3.5 text-sm text-foreground">
              <input
                type="checkbox"
                checked={includeEmployerCost}
                onChange={(e) => {
                  markUsed()
                  setIncludeEmployerCost(e.target.checked)
                }}
                className="size-4 accent-foreground"
              />
              <span>Estimar costo total empleador (SIS, AFC, Mutual, Reforma)</span>
            </label>
          </div>

          {includeEmployerCost && (
            <>
              <div>
                <label htmlFor="co-percentil" className="block text-sm font-medium text-foreground">
                  Referencia para costo empresa
                </label>
                <select
                  id="co-percentil"
                  value={percentileRef}
                  onChange={(e) => {
                    markUsed()
                    setPercentileRef(e.target.value as "p25" | "p50" | "p75")
                  }}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm text-foreground focus:border-foreground focus:outline-none"
                >
                  <option value="p25">Percentil 25 (P25)</option>
                  <option value="p50">Mediana (P50)</option>
                  <option value="p75">Percentil 75 (P75)</option>
                </select>
              </div>

              <div>
                <label htmlFor="co-contrato" className="block text-sm font-medium text-foreground">
                  Tipo de contrato
                </label>
                <select
                  id="co-contrato"
                  value={contractType}
                  onChange={(e) => {
                    markUsed()
                    setContractType(e.target.value as ContractType)
                  }}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm text-foreground focus:border-foreground focus:outline-none"
                >
                  <option value="indefinido">
                    Indefinido ({LABOR_PARAMS.afcEmpleadorIndefinidoPct}% AFC)
                  </option>
                  <option value="plazo-fijo">
                    Plazo fijo ({LABOR_PARAMS.afcEmpleadorPlazoFijoPct}% AFC)
                  </option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-black/[0.14] px-3.5 text-sm text-foreground">
                  <input
                    type="checkbox"
                    checked={incluirGratArt50}
                    onChange={(e) => {
                      markUsed()
                      setIncluirGratArt50(e.target.checked)
                    }}
                    className="size-4 accent-foreground"
                  />
                  <span>Incluir gratificación legal Art. 50 (25% con tope 4,75 IMM)</span>
                </label>
              </div>
            </>
          )}
        </div>
      </section>

      <aside className="rounded-2xl border border-black/[0.1] bg-[#FAFAFA] p-5 sm:p-6">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Mediana líquida oficial (INE ESI)
        </p>

        {!cell || !cell.publishable || cell.p50 === null ? (
          <div className="mt-3 rounded-xl border border-black/[0.1] bg-background p-4">
            <p className="text-sm font-semibold text-foreground">{INSUFFICIENT_MSG}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Para este cruce de gran grupo CIUO y región, la muestra de la Encuesta Suplementaria de Ingresos no
              alcanza el umbral estadístico de publicación del INE. Prueba seleccionando &laquo;Todo Chile (Nacional)&raquo;.
            </p>
          </div>
        ) : (
          <>
            <p className="mt-1 font-serif text-4xl tracking-tight text-foreground tabular-nums">
              {formatClp(cell.p50)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {cell.hasRange && cell.p25 !== null && cell.p75 !== null
                ? `Rango central P25–P75: ${formatClp(cell.p25)} a ${formatClp(cell.p75)} líquidos/mes`
                : INSUFFICIENT_MSG}
            </p>

            <dl className="mt-5 space-y-2.5 border-t border-black/[0.08] pt-4 text-sm tabular-nums">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">Percentil 10 (P10)</dt>
                <dd className="font-medium text-foreground">{formatCellValue(cell.p10)}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">Percentil 25 (P25)</dt>
                <dd className="font-medium text-foreground">{formatCellValue(cell.p25)}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="font-semibold text-foreground">Mediana (P50)</dt>
                <dd className="font-semibold text-foreground">{formatCellValue(cell.p50)}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">Percentil 75 (P75)</dt>
                <dd className="font-medium text-foreground">{formatCellValue(cell.p75)}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">Percentil 90 (P90)</dt>
                <dd className="font-medium text-foreground">{formatCellValue(cell.p90)}</dd>
              </div>
            </dl>

            {employerCost && (
              <div className="mt-5 rounded-xl border border-black/[0.08] bg-background p-4 text-xs tabular-nums">
                <p className="font-semibold text-foreground">
                  Costo empleador referencial (sobre base {formatClp(employerCost.sueldoBase)})
                </p>
                <div className="mt-2 space-y-1.5 text-muted-foreground">
                  <div className="flex items-center justify-between">
                    <span>Sueldo bruto (con/sin Art. 50)</span>
                    <span className="font-medium text-foreground">{formatClp(employerCost.sueldoBruto)}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Aportes patronales ({employerCost.sobrecostoPct}%)</span>
                    <span className="font-medium text-foreground">+{formatClp(employerCost.totalAportesEmpleador)}</span>
                  </div>
                  <div className="flex items-center justify-between border-t border-black/[0.06] pt-1.5 text-sm font-semibold text-foreground">
                    <span>Costo total empresa / mes</span>
                    <span>{formatClp(employerCost.costoTotalMensual)}</span>
                  </div>
                </div>
              </div>
            )}

            <p className="mt-4 flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
              <InfoIcon className="mt-0.5 size-3.5 shrink-0 text-foreground" aria-hidden="true" />
              <span>
                Fuente: {cell.sourceNote} · Periodo {cell.referencePeriod} · Pesos de {cell.pricesMonth}.
              </span>
            </p>
          </>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-black/[0.08] pt-4">
          <Link
            href="/empresas/publicar"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-foreground bg-foreground px-4 text-xs font-semibold text-background transition-colors hover:bg-foreground/90"
          >
            <span>Publicar aviso con este rango</span>
            <ArrowRightIcon className="size-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-4 border-t border-black/[0.08] pt-4">
          <CalculatorShareBar
            slug="cuanto-ofrecer-sueldo"
            title="¿Cuánto ofrecer por cargo en Chile?"
            summary={summaryText}
          />
        </div>
      </aside>
    </div>
  )
}
