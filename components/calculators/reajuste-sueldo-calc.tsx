"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { CalculatorIcon, RotateCcwIcon } from "lucide-react"
import { CalculatorShareBar } from "@/components/calculators/share-bar"
import { track } from "@/lib/analytics"
import { calcularReajusteSueldo, formatClp } from "@/lib/calculators/chile-laboral"

const DEFAULT_SUELDO = 1_100_000
const DEFAULT_IPC = "4.2"

export function ReajusteSueldoCalc() {
  const searchParams = useSearchParams()
  const trackedRef = useRef(false)

  const [sueldoInput, setSueldoInput] = useState(() => searchParams.get("sueldo") ?? String(DEFAULT_SUELDO))
  const [ipcInput, setIpcInput] = useState(() => searchParams.get("ipc") ?? DEFAULT_IPC)

  useEffect(() => {
    const params = new URLSearchParams()
    if (sueldoInput !== String(DEFAULT_SUELDO)) params.set("sueldo", sueldoInput)
    if (ipcInput !== DEFAULT_IPC) params.set("ipc", ipcInput)

    const qs = params.toString()
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname
    window.history.replaceState(null, "", nextUrl)
  }, [sueldoInput, ipcInput])

  function markUsed() {
    if (!trackedRef.current) {
      trackedRef.current = true
      track("calc_use", { calculator: "reajuste-sueldo" })
    }
  }

  const result = useMemo(
    () =>
      calcularReajusteSueldo({
        sueldoActual: Number(sueldoInput) || 0,
        ipcAcumuladoPct: Number(ipcInput) || 0,
      }),
    [sueldoInput, ipcInput],
  )

  function handleReset() {
    setSueldoInput(String(DEFAULT_SUELDO))
    setIpcInput(DEFAULT_IPC)
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
      <section aria-labelledby="datos-reajuste" className="rounded-2xl border border-black/[0.1] bg-background p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] pb-4">
          <div className="flex items-center gap-2">
            <CalculatorIcon className="size-4 text-foreground" aria-hidden="true" />
            <h2 id="datos-reajuste" className="text-lg font-semibold tracking-tight text-foreground">
              Sueldo actual y variación IPC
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
            <label htmlFor="sueldo-reajuste" className="block text-sm font-medium text-foreground">
              Sueldo actual (CLP)
            </label>
            <input
              id="sueldo-reajuste"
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
            <label htmlFor="ipc-reajuste" className="block text-sm font-medium text-foreground">
              Variación IPC acumulada (%)
            </label>
            <input
              id="ipc-reajuste"
              type="number"
              min={-20}
              max={100}
              step={0.1}
              value={ipcInput}
              onChange={(e) => {
                markUsed()
                setIpcInput(e.target.value)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm tabular-nums text-foreground focus:border-foreground focus:outline-none"
            />
          </div>
        </div>
      </section>

      <aside className="rounded-2xl border border-black/[0.1] bg-[#FAFAFA] p-5 sm:p-6">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Sueldo reajustado</p>
        <p className="mt-1 font-serif text-4xl tracking-tight text-foreground tabular-nums">
          {formatClp(result.sueldoReajustado)}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Aumento mensual de {formatClp(result.diferenciaClp)} (+{result.ipcAcumuladoPct}%)
        </p>

        <dl className="mt-5 space-y-2.5 border-t border-black/[0.08] pt-4 text-sm tabular-nums">
          <div className="flex items-center justify-between">
            <dt className="text-muted-foreground">Equivalente actual en UF</dt>
            <dd className="font-medium text-foreground">{result.sueldoActualUf} UF</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-muted-foreground">Equivalente reajustado en UF</dt>
            <dd className="font-medium text-foreground">{result.sueldoReajustadoUf} UF</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-muted-foreground">Equivalente actual en UTM</dt>
            <dd className="font-medium text-foreground">{result.sueldoActualUtm} UTM</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-muted-foreground">Equivalente reajustado en UTM</dt>
            <dd className="font-medium text-foreground">{result.sueldoReajustadoUtm} UTM</dd>
          </div>
        </dl>

        <div className="mt-5 border-t border-black/[0.08] pt-4">
          <CalculatorShareBar
            slug="reajuste-sueldo"
            title="Reajuste de sueldo por IPC en Chile"
            summary={`De ${formatClp(result.sueldoActual)} a ${formatClp(result.sueldoReajustado)} (+${result.ipcAcumuladoPct}%)`}
          />
        </div>
      </aside>
    </div>
  )
}
