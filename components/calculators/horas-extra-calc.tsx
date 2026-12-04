"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { ArrowUpRightIcon, CalculatorIcon, RotateCcwIcon } from "lucide-react"
import { CalculatorShareBar } from "@/components/calculators/share-bar"
import { track } from "@/lib/analytics"
import { calcularHorasExtra, formatClp } from "@/lib/calculators/chile-laboral"
import { getCurrentJornadaHours } from "@/lib/calculators/params"
import { programbiUrl } from "@/lib/programbi"

const DEFAULT_SUELDO = 900_000
const DEFAULT_JORNADA = String(getCurrentJornadaHours("2026-12-03"))
const DEFAULT_H50 = "10"
const DEFAULT_H100 = "0"

export function HorasExtraCalc() {
  const searchParams = useSearchParams()
  const trackedRef = useRef(false)

  const [sueldoInput, setSueldoInput] = useState(() => {
    const p = searchParams.get("sueldo")
    return p && Number(p) > 0 ? p : String(DEFAULT_SUELDO)
  })
  const [jornadaInput, setJornadaInput] = useState(() => {
    const p = searchParams.get("jornada")
    return p && Number(p) > 0 ? p : DEFAULT_JORNADA
  })
  const [h50Input, setH50Input] = useState(() => {
    const p = searchParams.get("h50")
    return p && Number(p) >= 0 ? p : DEFAULT_H50
  })
  const [h100Input, setH100Input] = useState(() => {
    const p = searchParams.get("h100")
    return p && Number(p) >= 0 ? p : DEFAULT_H100
  })

  useEffect(() => {
    const params = new URLSearchParams()
    if (sueldoInput !== String(DEFAULT_SUELDO)) params.set("sueldo", sueldoInput)
    if (jornadaInput !== DEFAULT_JORNADA) params.set("jornada", jornadaInput)
    if (h50Input !== DEFAULT_H50) params.set("h50", h50Input)
    if (h100Input !== DEFAULT_H100) params.set("h100", h100Input)

    const qs = params.toString()
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname
    window.history.replaceState(null, "", nextUrl)
  }, [sueldoInput, jornadaInput, h50Input, h100Input])

  function markUsed() {
    if (!trackedRef.current) {
      trackedRef.current = true
      track("calc_use", { calculator: "horas-extra" })
    }
  }

  const result = useMemo(
    () =>
      calcularHorasExtra({
        sueldoBase: Number(sueldoInput) || 0,
        jornadaSemanal: Number(jornadaInput) || 42,
        horasExtra50: Number(h50Input) || 0,
        horasExtra100: Number(h100Input) || 0,
      }),
    [sueldoInput, jornadaInput, h50Input, h100Input],
  )

  function handleReset() {
    setSueldoInput(String(DEFAULT_SUELDO))
    setJornadaInput(DEFAULT_JORNADA)
    setH50Input(DEFAULT_H50)
    setH100Input(DEFAULT_H100)
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
      <section aria-labelledby="datos-horas-extra" className="rounded-2xl border border-black/[0.1] bg-background p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] pb-4">
          <div className="flex items-center gap-2">
            <CalculatorIcon className="size-4 text-foreground" aria-hidden="true" />
            <h2 id="datos-horas-extra" className="text-lg font-semibold tracking-tight text-foreground">
              Ingresa tu sueldo y horas trabajadas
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
            <label htmlFor="sueldo-he" className="block text-sm font-medium text-foreground">
              Sueldo base mensual (CLP)
            </label>
            <input
              id="sueldo-he"
              type="number"
              min={0}
              step={10000}
              inputMode="numeric"
              value={sueldoInput}
              onChange={(e) => {
                markUsed()
                setSueldoInput(e.target.value)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3.5 text-base text-foreground tabular-nums focus:border-foreground focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="jornada-he" className="block text-sm font-medium text-foreground">
              Jornada semanal pactada (horas)
            </label>
            <select
              id="jornada-he"
              value={jornadaInput}
              onChange={(e) => {
                markUsed()
                setJornadaInput(e.target.value)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3 text-sm text-foreground focus:border-foreground focus:outline-none"
            >
              <option value="42">42 horas (vigente desde abril 2026)</option>
              <option value="40">40 horas (meta 2028 o anticipada)</option>
              <option value="44">44 horas (etapa 2024 a abril 2026)</option>
              <option value="45">45 horas (referencia anterior)</option>
              <option value="30">30 horas (part-time)</option>
            </select>
          </div>

          <div>
            <label htmlFor="h50" className="block text-sm font-medium text-foreground">
              Horas extra al 50% (recargo legal)
            </label>
            <input
              id="h50"
              type="number"
              min={0}
              step={0.5}
              inputMode="decimal"
              value={h50Input}
              onChange={(e) => {
                markUsed()
                setH50Input(e.target.value)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3.5 text-base text-foreground tabular-nums focus:border-foreground focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="h100" className="block text-sm font-medium text-foreground">
              Horas extra al 100% (pacto o convenio)
            </label>
            <input
              id="h100"
              type="number"
              min={0}
              step={0.5}
              inputMode="decimal"
              value={h100Input}
              onChange={(e) => {
                markUsed()
                setH100Input(e.target.value)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3.5 text-base text-foreground tabular-nums focus:border-foreground focus:outline-none"
            />
          </div>
        </div>
      </section>

      <div className="space-y-5 lg:sticky lg:top-24">
        <section
          aria-labelledby="resultado-he"
          className="rounded-2xl border border-neutral-800 bg-[#121210] p-6 text-white shadow-[0_20px_50px_-24px_rgb(0_0_0/0.45)]"
        >
          <p className="text-xs font-semibold tracking-wider text-neutral-300 uppercase">
            Total bruto horas extra
          </p>
          <p id="resultado-he" className="display mt-2 text-4xl tracking-tight tabular-nums sm:text-5xl">
            {formatClp(result.totalHorasExtra)}
          </p>
          <p className="mt-2 text-sm text-neutral-300">
            Valor hora ordinaria:{" "}
            <span className="font-medium text-white tabular-nums">{formatClp(result.valorHoraOrdinaria)}</span>
          </p>

          <dl className="mt-6 space-y-2.5 border-t border-white/15 pt-4 text-sm">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-neutral-300">Valor hora extra al 50%</dt>
              <dd className="text-neutral-100 tabular-nums">{formatClp(result.valorHoraExtra50)}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-neutral-300">Subtotal horas al 50%</dt>
              <dd className="font-medium text-white tabular-nums">{formatClp(result.montoHoras50)}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-neutral-300">Valor hora extra al 100%</dt>
              <dd className="text-neutral-100 tabular-nums">{formatClp(result.valorHoraExtra100)}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-neutral-300">Subtotal horas al 100%</dt>
              <dd className="font-medium text-white tabular-nums">{formatClp(result.montoHoras100)}</dd>
            </div>
          </dl>
        </section>

        <CalculatorShareBar
          slug="horas-extra"
          title="Cálculo de horas extra en MiApoyo"
          summary={`Total ${formatClp(result.totalHorasExtra)} (valor hora extra 50%: ${formatClp(result.valorHoraExtra50)})`}
        />

        <div className="rounded-2xl border border-black/[0.1] bg-[#FAFAFA] p-5">
          <p className="text-sm font-medium text-foreground">
            Controla turnos y horas extra en Excel con ProgramBI
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Aprende a automatizar planillas de asistencia y recargos horarios en Excel.
          </p>
          <a
            href={programbiUrl("calculadora-horas-extra", "/cursos/excel", "excel")}
            target="_blank"
            rel="noopener"
            data-track="click_programbi"
            data-section="calculadora-horas-extra"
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
