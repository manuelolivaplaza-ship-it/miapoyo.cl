"use client"

import { useMemo, useRef, useState } from "react"
import { CalculatorIcon, RotateCcwIcon } from "lucide-react"
import { CalculatorShareBar } from "@/components/calculators/share-bar"
import { track } from "@/lib/analytics"
import {
  compararOfertasTrabajo,
  type ContractType,
  formatClp,
  type WorkModality,
} from "@/lib/calculators/chile-laboral"

interface OfferFormState {
  nombre: string
  sueldoBruto: string
  bonos: string
  beneficios: string
  modalidad: WorkModality
  diasPresenciales: string
  costoTraslado: string
  minutosTraslado: string
  horasSemanales: string
  contractType: ContractType
}

const INITIAL_A: OfferFormState = {
  nombre: "Oferta A (Presencial)",
  sueldoBruto: "1500000",
  bonos: "100000",
  beneficios: "80000",
  modalidad: "presencial",
  diasPresenciales: "5",
  costoTraslado: "75000",
  minutosTraslado: "90",
  horasSemanales: "42",
  contractType: "indefinido",
}

const INITIAL_B: OfferFormState = {
  nombre: "Oferta B (Híbrida)",
  sueldoBruto: "1420000",
  bonos: "120000",
  beneficios: "90000",
  modalidad: "hibrido",
  diasPresenciales: "2",
  costoTraslado: "32000",
  minutosTraslado: "60",
  horasSemanales: "42",
  contractType: "indefinido",
}

export function ComparadorOfertasCalc() {
  const trackedRef = useRef(false)
  const [offerA, setOfferA] = useState<OfferFormState>(INITIAL_A)
  const [offerB, setOfferB] = useState<OfferFormState>(INITIAL_B)

  function markUsed() {
    if (!trackedRef.current) {
      trackedRef.current = true
      track("calc_use", { calculator: "comparador-ofertas-de-trabajo" })
    }
  }

  const result = useMemo(
    () =>
      compararOfertasTrabajo(
        {
          nombre: offerA.nombre || "Oferta A",
          sueldoBruto: Number(offerA.sueldoBruto) || 0,
          bonosMensualesPromedio: Number(offerA.bonos) || 0,
          beneficiosValorizados: Number(offerA.beneficios) || 0,
          modalidad: offerA.modalidad,
          diasPresencialesSemana: Number(offerA.diasPresenciales) || 0,
          costoTrasladoMensual: Number(offerA.costoTraslado) || 0,
          minutosTrasladoDiario: Number(offerA.minutosTraslado) || 0,
          horasSemanales: Number(offerA.horasSemanales) || 42,
          afpId: "modelo",
          healthSystem: "fonasa",
          contractType: offerA.contractType,
        },
        {
          nombre: offerB.nombre || "Oferta B",
          sueldoBruto: Number(offerB.sueldoBruto) || 0,
          bonosMensualesPromedio: Number(offerB.bonos) || 0,
          beneficiosValorizados: Number(offerB.beneficios) || 0,
          modalidad: offerB.modalidad,
          diasPresencialesSemana: Number(offerB.diasPresenciales) || 0,
          costoTrasladoMensual: Number(offerB.costoTraslado) || 0,
          minutosTrasladoDiario: Number(offerB.minutosTraslado) || 0,
          horasSemanales: Number(offerB.horasSemanales) || 42,
          afpId: "modelo",
          healthSystem: "fonasa",
          contractType: offerB.contractType,
        },
      ),
    [offerA, offerB],
  )

  function handleReset() {
    setOfferA(INITIAL_A)
    setOfferB(INITIAL_B)
  }

  const renderOfferFields = (
    idPrefix: string,
    state: OfferFormState,
    setState: (next: OfferFormState) => void,
  ) => (
    <div className="grid gap-3.5 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label htmlFor={`${idPrefix}-nombre`} className="block text-xs font-medium text-foreground">
          Nombre de la oferta
        </label>
        <input
          id={`${idPrefix}-nombre`}
          type="text"
          value={state.nombre}
          onChange={(e) => {
            markUsed()
            setState({ ...state, nombre: e.target.value })
          }}
          className="mt-1 min-h-10 w-full rounded-xl border border-black/[0.14] bg-background px-3 text-sm text-foreground focus:border-foreground focus:outline-none"
        />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-bruto`} className="block text-xs font-medium text-foreground">
          Sueldo bruto mensual (CLP)
        </label>
        <input
          id={`${idPrefix}-bruto`}
          type="number"
          min={0}
          step={10000}
          value={state.sueldoBruto}
          onChange={(e) => {
            markUsed()
            setState({ ...state, sueldoBruto: e.target.value })
          }}
          className="mt-1 min-h-10 w-full rounded-xl border border-black/[0.14] bg-background px-3 text-sm tabular-nums text-foreground focus:border-foreground focus:outline-none"
        />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-bonos`} className="block text-xs font-medium text-foreground">
          Bonos imponibles / mes (CLP)
        </label>
        <input
          id={`${idPrefix}-bonos`}
          type="number"
          min={0}
          step={10000}
          value={state.bonos}
          onChange={(e) => {
            markUsed()
            setState({ ...state, bonos: e.target.value })
          }}
          className="mt-1 min-h-10 w-full rounded-xl border border-black/[0.14] bg-background px-3 text-sm tabular-nums text-foreground focus:border-foreground focus:outline-none"
        />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-beneficios`} className="block text-xs font-medium text-foreground">
          Beneficios valorizados / mes (CLP)
        </label>
        <input
          id={`${idPrefix}-beneficios`}
          type="number"
          min={0}
          step={5000}
          value={state.beneficios}
          onChange={(e) => {
            markUsed()
            setState({ ...state, beneficios: e.target.value })
          }}
          className="mt-1 min-h-10 w-full rounded-xl border border-black/[0.14] bg-background px-3 text-sm tabular-nums text-foreground focus:border-foreground focus:outline-none"
        />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-modalidad`} className="block text-xs font-medium text-foreground">
          Modalidad
        </label>
        <select
          id={`${idPrefix}-modalidad`}
          value={state.modalidad}
          onChange={(e) => {
            markUsed()
            setState({ ...state, modalidad: e.target.value as WorkModality })
          }}
          className="mt-1 min-h-10 w-full rounded-xl border border-black/[0.14] bg-background px-3 text-sm text-foreground focus:border-foreground focus:outline-none"
        >
          <option value="presencial">Presencial</option>
          <option value="hibrido">Híbrido</option>
          <option value="remoto">100% remoto</option>
        </select>
      </div>

      {state.modalidad !== "remoto" && (
        <>
          <div>
            <label htmlFor={`${idPrefix}-dias`} className="block text-xs font-medium text-foreground">
              Días presenciales / semana
            </label>
            <input
              id={`${idPrefix}-dias`}
              type="number"
              min={0}
              max={6}
              value={state.diasPresenciales}
              onChange={(e) => {
                markUsed()
                setState({ ...state, diasPresenciales: e.target.value })
              }}
              className="mt-1 min-h-10 w-full rounded-xl border border-black/[0.14] bg-background px-3 text-sm tabular-nums text-foreground focus:border-foreground focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor={`${idPrefix}-traslado-clp`} className="block text-xs font-medium text-foreground">
              Costo traslado mensual (CLP)
            </label>
            <input
              id={`${idPrefix}-traslado-clp`}
              type="number"
              min={0}
              step={5000}
              value={state.costoTraslado}
              onChange={(e) => {
                markUsed()
                setState({ ...state, costoTraslado: e.target.value })
              }}
              className="mt-1 min-h-10 w-full rounded-xl border border-black/[0.14] bg-background px-3 text-sm tabular-nums text-foreground focus:border-foreground focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor={`${idPrefix}-traslado-min`} className="block text-xs font-medium text-foreground">
              Minutos ida y vuelta / día
            </label>
            <input
              id={`${idPrefix}-traslado-min`}
              type="number"
              min={0}
              step={10}
              value={state.minutosTraslado}
              onChange={(e) => {
                markUsed()
                setState({ ...state, minutosTraslado: e.target.value })
              }}
              className="mt-1 min-h-10 w-full rounded-xl border border-black/[0.14] bg-background px-3 text-sm tabular-nums text-foreground focus:border-foreground focus:outline-none"
            />
          </div>
        </>
      )}

      <div>
        <label htmlFor={`${idPrefix}-horas`} className="block text-xs font-medium text-foreground">
          Horas semanales
        </label>
        <input
          id={`${idPrefix}-horas`}
          type="number"
          min={1}
          max={45}
          value={state.horasSemanales}
          onChange={(e) => {
            markUsed()
            setState({ ...state, horasSemanales: e.target.value })
          }}
          className="mt-1 min-h-10 w-full rounded-xl border border-black/[0.14] bg-background px-3 text-sm tabular-nums text-foreground focus:border-foreground focus:outline-none"
        />
      </div>
    </div>
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <CalculatorIcon className="size-4 text-foreground" aria-hidden="true" />
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            Compara dos ofertas lado a lado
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

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-black/[0.1] bg-background p-5">
          <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">Oferta 1</h3>
          {renderOfferFields("a", offerA, setOfferA)}
        </section>
        <section className="rounded-2xl border border-black/[0.1] bg-background p-5">
          <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">Oferta 2</h3>
          {renderOfferFields("b", offerB, setOfferB)}
        </section>
      </div>

      <aside className="rounded-2xl border border-black/[0.1] bg-[#FAFAFA] p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Resultado de la comparación
            </p>
            <p className="mt-1 font-serif text-3xl tracking-tight text-foreground">
              {result.ganador === "empate"
                ? "Ambas ofertas entregan el mismo ingreso neto real"
                : `Conviene ${result.ganador === "A" ? result.ofertaA.nombre : result.ofertaB.nombre} (+${formatClp(Math.abs(result.diferenciaMensual))}/mes)`}
            </p>
          </div>
          <p className="text-sm font-semibold text-foreground tabular-nums">
            Diferencia anual: {formatClp(Math.abs(result.diferenciaAnual))}
          </p>
        </div>

        <div className="mt-5 overflow-x-auto rounded-xl border border-black/[0.08] bg-background">
          <table className="w-full text-left text-sm tabular-nums">
            <thead className="border-b border-black/[0.08] bg-[#FAFAFA] text-xs font-medium text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5">Indicador</th>
                <th className="px-4 py-2.5">{result.ofertaA.nombre}</th>
                <th className="px-4 py-2.5">{result.ofertaB.nombre}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06]">
              <tr>
                <td className="px-4 py-2.5 text-muted-foreground">Líquido mensual (con bonos)</td>
                <td className="px-4 py-2.5 font-medium">{formatClp(result.ofertaA.liquidacionConBonos.sueldoLiquido)}</td>
                <td className="px-4 py-2.5 font-medium">{formatClp(result.ofertaB.liquidacionConBonos.sueldoLiquido)}</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 text-muted-foreground">Beneficios menos traslado</td>
                <td className="px-4 py-2.5">
                  {formatClp(result.ofertaA.beneficiosValorizados - result.ofertaA.costoTrasladoMensual)}
                </td>
                <td className="px-4 py-2.5">
                  {formatClp(result.ofertaB.beneficiosValorizados - result.ofertaB.costoTrasladoMensual)}
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-semibold text-foreground">Ingreso neto real mensual</td>
                <td className="px-4 py-2.5 font-semibold text-foreground">
                  {formatClp(result.ofertaA.ingresoNetoRealMensual)}
                </td>
                <td className="px-4 py-2.5 font-semibold text-foreground">
                  {formatClp(result.ofertaB.ingresoNetoRealMensual)}
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 text-muted-foreground">Horas totales (trabajo + traslado)</td>
                <td className="px-4 py-2.5">{result.ofertaA.horasTotalesMensuales} h/mes</td>
                <td className="px-4 py-2.5">{result.ofertaB.horasTotalesMensuales} h/mes</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-semibold text-foreground">Valor hora real</td>
                <td className="px-4 py-2.5 font-semibold text-foreground">{formatClp(result.ofertaA.valorHoraReal)}/h</td>
                <td className="px-4 py-2.5 font-semibold text-foreground">{formatClp(result.ofertaB.valorHoraReal)}/h</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="mt-5 border-t border-black/[0.08] pt-4">
          <CalculatorShareBar
            slug="comparador-ofertas-de-trabajo"
            title="Comparador de ofertas de trabajo en Chile"
            summary={`${result.ofertaA.nombre}: ${formatClp(result.ofertaA.ingresoNetoRealMensual)}/mes vs ${result.ofertaB.nombre}: ${formatClp(result.ofertaB.ingresoNetoRealMensual)}/mes`}
          />
        </div>
      </aside>
    </div>
  )
}
