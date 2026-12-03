"use client"

import { useId, useMemo, useState } from "react"
import { formatCLP, formatCLPShort } from "@/lib/format"
import { cn } from "@/lib/utils"

interface CargoQuickGaugeProps {
  cargoName: string
  p10: number | null
  p25: number | null
  p50: number | null
  p75: number | null
  p90: number | null
}

function formatDigits(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 8)
  if (!digits) return ""
  return Number(digits).toLocaleString("es-CL")
}

function roundStep(value: number): number {
  const step = value >= 1_000_000 ? 50_000 : 25_000
  return Math.max(100_000, Math.round(value / step) * step)
}

export function CargoQuickGauge({ cargoName, p10, p25, p50, p75, p90 }: CargoQuickGaugeProps) {
  const inputId = useId()
  const initial = p50 !== null ? formatDigits(String(Math.round(p50))) : ""
  const [salaryInput, setSalaryInput] = useState<string>(initial)

  const presets = useMemo(() => {
    if (p50 === null) return []
    const candidates = [
      p25 ?? Math.round(p50 * 0.72),
      p50,
      p75 ?? Math.round(p50 * 1.38),
      Math.round((p75 ?? p50 * 1.38) * 1.25),
    ].map(roundStep)
    return [...new Set(candidates)].sort((a, b) => a - b).slice(0, 4)
  }, [p25, p50, p75])

  const parsedSalary = useMemo(() => {
    const clean = salaryInput.replace(/\D/g, "")
    if (!clean) return null
    const val = Number(clean)
    return val >= 100_000 ? val : null
  }, [salaryInput])

  const gauge = useMemo(() => {
    if (p50 === null) return null
    const effP25 = p25 ?? Math.round(p50 * 0.7)
    const effP75 = p75 ?? Math.round(p50 * 1.4)
    const minScale = p10 ?? Math.round(effP25 * 0.72)
    const maxScale = p90 ?? Math.round(effP75 * 1.38)
    const span = Math.max(1, maxScale - minScale)
    const pos = (v: number) => Math.max(2, Math.min(98, ((v - minScale) / span) * 100))

    let verdict = ""
    let deltaPct: number | null = null

    if (parsedSalary !== null) {
      deltaPct = Math.round(((parsedSalary - p50) / p50) * 100)
      if (p25 !== null && parsedSalary < p25) {
        verdict = `Bajo el P25 (${formatCLPShort(p25)}) del grupo ocupacional de ${cargoName}.`
      } else if (Math.abs(deltaPct) <= 5) {
        verdict = `En torno a la mediana líquida (${formatCLP(p50)}) de este grupo ocupacional.`
      } else if (parsedSalary < p50) {
        verdict = `Sobre el P25 y bajo la mediana (${deltaPct}%) dentro de la mitad central del grupo.`
      } else if (p75 !== null && parsedSalary <= p75) {
        verdict = `Sobre la mediana (+${deltaPct}%), en el tramo medio-alto hacia el P75 (${formatCLPShort(p75)}).`
      } else {
        verdict = `Sobre el P75${p75 !== null ? ` (${formatCLPShort(p75)})` : ""}, en el cuarto mejor pagado del grupo (+${deltaPct}% frente a la mediana).`
      }
    }

    return {
      minScale,
      maxScale,
      p25Pos: pos(effP25),
      p50Pos: pos(p50),
      p75Pos: pos(effP75),
      userPos: parsedSalary !== null ? pos(parsedSalary) : null,
      verdict,
      deltaPct,
    }
  }, [cargoName, p10, p25, p50, p75, p90, parsedSalary])

  if (p50 === null || !gauge) {
    return (
      <p className="mt-4 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-xs text-neutral-300">
        No hay muestra suficiente para simular tramos en este grupo ocupacional.
      </p>
    )
  }

  return (
    <div className="mt-5 rounded-2xl border border-white/12 bg-white/[0.04] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={inputId} className="text-xs font-medium text-neutral-200">
          Compara tu sueldo frente al grupo (INE ESI):
        </label>
        <div className="flex flex-wrap gap-1">
          {presets.map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() => setSalaryInput(formatDigits(String(amt)))}
              className={cn(
                "rounded-md px-2 py-0.5 text-[0.6875rem] font-medium transition-colors tabular-nums",
                parsedSalary === amt
                  ? "bg-white text-neutral-950"
                  : "bg-white/8 text-neutral-300 hover:bg-white/15 hover:text-white",
              )}
            >
              {formatCLPShort(amt)}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-2.5 flex items-center gap-3">
        <div className="relative flex-1">
          <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs font-semibold text-neutral-400">
            $
          </span>
          <input
            id={inputId}
            inputMode="numeric"
            value={salaryInput}
            onChange={(e) => setSalaryInput(formatDigits(e.target.value))}
            placeholder="Ej. 1.200.000"
            className="h-9.5 w-full rounded-xl border border-white/15 bg-neutral-950 pr-3 pl-7 text-sm font-semibold text-white tabular-nums outline-none focus:border-white"
          />
        </div>
        {gauge.deltaPct !== null && (
          <span className="shrink-0 rounded-lg bg-white/12 px-2.5 py-1.5 text-xs font-semibold text-white tabular-nums">
            {gauge.deltaPct > 0 ? `+${gauge.deltaPct}%` : `${gauge.deltaPct}%`} vs mediana
          </span>
        )}
      </div>

      <div className="mt-5">
        <div className="relative h-3 rounded-full bg-white/10" aria-hidden="true">
          <span
            className="absolute inset-y-0 rounded-full bg-white/30"
            style={{
              left: `${gauge.p25Pos}%`,
              width: `${Math.max(4, gauge.p75Pos - gauge.p25Pos)}%`,
            }}
          />
          <span
            className="absolute -top-1 h-5 w-0.5 -translate-x-1/2 bg-neutral-300"
            style={{ left: `${gauge.p50Pos}%` }}
          />
          {gauge.userPos !== null && (
            <span
              className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#121210] bg-white shadow-[0_0_0_3px_rgb(255_255_255/0.28)] transition-[left] duration-200"
              style={{ left: `${gauge.userPos}%` }}
            />
          )}
        </div>

        <div className="mt-2 flex justify-between text-[0.6875rem] text-neutral-400 tabular-nums">
          <span>{p25 != null ? `P25: ${formatCLPShort(p25)}` : formatCLPShort(gauge.minScale)}</span>
          <span className="font-medium text-neutral-200">Mediana: {formatCLPShort(p50)}</span>
          <span>{p75 != null ? `P75: ${formatCLPShort(p75)}` : formatCLPShort(gauge.maxScale)}</span>
        </div>
      </div>

      {gauge.verdict && (
        <p className="mt-3 border-t border-white/10 pt-2.5 text-xs leading-relaxed text-neutral-300" aria-live="polite">
          {gauge.verdict}
        </p>
      )}
    </div>
  )
}
