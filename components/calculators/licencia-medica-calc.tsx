"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { CalculatorIcon, RotateCcwIcon } from "lucide-react"
import { CalculatorShareBar } from "@/components/calculators/share-bar"
import { track } from "@/lib/analytics"
import { calcularLicenciaMedica, formatClp } from "@/lib/calculators/chile-laboral"

const DEFAULT_DIAS = "12"
const DEFAULT_MES1 = 950_000
const DEFAULT_MES2 = 950_000
const DEFAULT_MES3 = 950_000

export function LicenciaMedicaCalc() {
  const searchParams = useSearchParams()
  const trackedRef = useRef(false)

  const [diasInput, setDiasInput] = useState(() => searchParams.get("dias") ?? DEFAULT_DIAS)
  const [mes1Input, setMes1Input] = useState(() => searchParams.get("m1") ?? String(DEFAULT_MES1))
  const [mes2Input, setMes2Input] = useState(() => searchParams.get("m2") ?? String(DEFAULT_MES2))
  const [mes3Input, setMes3Input] = useState(() => searchParams.get("m3") ?? String(DEFAULT_MES3))
  const [esMaternalOAccidente, setEsMaternalOAccidente] = useState(() => searchParams.get("exento") === "si")

  useEffect(() => {
    const params = new URLSearchParams()
    if (diasInput !== DEFAULT_DIAS) params.set("dias", diasInput)
    if (mes1Input !== String(DEFAULT_MES1)) params.set("m1", mes1Input)
    if (mes2Input !== String(DEFAULT_MES2)) params.set("m2", mes2Input)
    if (mes3Input !== String(DEFAULT_MES3)) params.set("m3", mes3Input)
    if (esMaternalOAccidente) params.set("exento", "si")

    const qs = params.toString()
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname
    window.history.replaceState(null, "", nextUrl)
  }, [diasInput, mes1Input, mes2Input, mes3Input, esMaternalOAccidente])

  function markUsed() {
    if (!trackedRef.current) {
      trackedRef.current = true
      track("calc_use", { calculator: "licencia-medica" })
    }
  }

  const result = useMemo(
    () =>
      calcularLicenciaMedica({
        diasLicencia: Number(diasInput) || 1,
        sueldoLiquidoMes1: Number(mes1Input) || 0,
        sueldoLiquidoMes2: Number(mes2Input) || 0,
        sueldoLiquidoMes3: Number(mes3Input) || 0,
        esMaternalOAccidente,
      }),
    [diasInput, mes1Input, mes2Input, mes3Input, esMaternalOAccidente],
  )

  function handleReset() {
    setDiasInput(DEFAULT_DIAS)
    setMes1Input(String(DEFAULT_MES1))
    setMes2Input(String(DEFAULT_MES2))
    setMes3Input(String(DEFAULT_MES3))
    setEsMaternalOAccidente(false)
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
      <section aria-labelledby="datos-licencia" className="rounded-2xl border border-black/[0.1] bg-background p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] pb-4">
          <div className="flex items-center gap-2">
            <CalculatorIcon className="size-4 text-foreground" aria-hidden="true" />
            <h2 id="datos-licencia" className="text-lg font-semibold tracking-tight text-foreground">
              Días de reposo y rentas líquidas previas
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
            <label htmlFor="dias-licencia" className="block text-sm font-medium text-foreground">
              Días de licencia médica otorgados
            </label>
            <input
              id="dias-licencia"
              type="number"
              min={1}
              max={365}
              value={diasInput}
              onChange={(e) => {
                markUsed()
                setDiasInput(e.target.value)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm tabular-nums text-foreground focus:border-foreground focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="m1-licencia" className="block text-sm font-medium text-foreground">
              Sueldo líquido mes -1 (CLP)
            </label>
            <input
              id="m1-licencia"
              type="number"
              min={0}
              step={10000}
              value={mes1Input}
              onChange={(e) => {
                markUsed()
                setMes1Input(e.target.value)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm tabular-nums text-foreground focus:border-foreground focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="m2-licencia" className="block text-sm font-medium text-foreground">
              Sueldo líquido mes -2 (CLP)
            </label>
            <input
              id="m2-licencia"
              type="number"
              min={0}
              step={10000}
              value={mes2Input}
              onChange={(e) => {
                markUsed()
                setMes2Input(e.target.value)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm tabular-nums text-foreground focus:border-foreground focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="m3-licencia" className="block text-sm font-medium text-foreground">
              Sueldo líquido mes -3 (CLP)
            </label>
            <input
              id="m3-licencia"
              type="number"
              min={0}
              step={10000}
              value={mes3Input}
              onChange={(e) => {
                markUsed()
                setMes3Input(e.target.value)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm tabular-nums text-foreground focus:border-foreground focus:outline-none"
            />
          </div>

          <div className="flex items-end">
            <label className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl border border-black/[0.14] px-3.5 text-xs text-foreground">
              <input
                type="checkbox"
                checked={esMaternalOAccidente}
                onChange={(e) => {
                  markUsed()
                  setEsMaternalOAccidente(e.target.checked)
                }}
                className="size-4 accent-foreground"
              />
              <span>Licencia maternal o accidente laboral (sin 3 días de carencia)</span>
            </label>
          </div>
        </div>
      </section>

      <aside className="rounded-2xl border border-black/[0.1] bg-[#FAFAFA] p-5 sm:p-6">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Subsidio estimado (SIL)</p>
        <p className="mt-1 font-serif text-4xl tracking-tight text-foreground tabular-nums">
          {formatClp(result.subsidioEstimado)}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {result.diasPagados} días pagados de {result.diasLicencia} días de licencia
        </p>

        <dl className="mt-5 space-y-2.5 border-t border-black/[0.08] pt-4 text-sm tabular-nums">
          <div className="flex items-center justify-between">
            <dt className="text-muted-foreground">Promedio líquido 3 meses</dt>
            <dd className="font-medium text-foreground">{formatClp(result.promedioLiquido3Meses)}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-muted-foreground">Base diaria del subsidio</dt>
            <dd className="font-medium text-foreground">{formatClp(result.baseDiariaSubsidio)}/día</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-muted-foreground">Días de carencia (no pagados)</dt>
            <dd className="font-medium text-foreground">{result.diasCarencia} días</dd>
          </div>
        </dl>

        <p className="mt-4 rounded-xl border border-black/[0.08] bg-background p-3 text-xs leading-relaxed text-muted-foreground">
          {result.disclaimer}
        </p>

        <div className="mt-5 border-t border-black/[0.08] pt-4">
          <CalculatorShareBar
            slug="licencia-medica"
            title="Estimación de pago de licencia médica en Chile"
            summary={`Subsidio estimado ${formatClp(result.subsidioEstimado)} por ${result.diasPagados} días pagados`}
          />
        </div>
      </aside>
    </div>
  )
}
