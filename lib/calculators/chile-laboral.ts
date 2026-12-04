/**
 * Cálculos laborales referenciales para Chile.
 * Módulo puro (sin dependencias de UI ni red) con parámetros oficiales versionados.
 *
 * Fuentes:
 * - Dirección del Trabajo (dt.gob.cl): Código del Trabajo (arts. 22, 32, 47, 50, 67, 73, 159, 160, 161, 163, 172) y Ley 21.561.
 * - Servicio de Impuestos Internos (sii.cl): Tabla de Impuesto Único de Segunda Categoría (en UTM).
 * - Superintendencia de Pensiones (spensiones.cl): Comisiones AFP y topes imponibles (90 UF / 135,2 UF).
 * - AFC Chile (afc.cl): Cotización del trabajador al Seguro de Cesantía.
 */

import {
  type AfpOption,
  getAfpList,
  getCurrentJornadaHours,
  getImm,
  getImmMenor18Mayor65,
  getSiiBrackets,
  getUf,
  getUtm,
  LABOR_PARAMS,
  type TaxBracketUtm,
} from "./params"

export { LABOR_PARAMS, type AfpOption, type TaxBracketUtm }

export const AFP_OPTIONS: AfpOption[] = getAfpList()
export const SII_TAX_BRACKETS_UTM: TaxBracketUtm[] = getSiiBrackets()

export type ContractType = "indefinido" | "plazo-fijo"
export type HealthSystem = "fonasa" | "isapre"

export interface SueldoLiquidoInput {
  /** Sueldo bruto mensual imponible en CLP (o sueldo base si incluirGratificacionArt50 es true). */
  bruto: number
  /** Asignaciones no imponibles (colación, movilización) en CLP. */
  noImponible?: number
  afpId: string
  healthSystem: HealthSystem
  /** Plan pactado en UF (solo si healthSystem === "isapre"). */
  isapreUf?: number
  contractType: ContractType
  /** Si es true, suma gratificación legal Art. 50 (25% con tope 4,75 IMM / 12) al bruto ingresado. */
  incluirGratificacionArt50?: boolean
  /** Valor UF de referencia en CLP. */
  ufValue?: number
  /** Valor UTM de referencia en CLP. */
  utmValue?: number
}

export interface SueldoLiquidoResult {
  sueldoBase: number
  gratificacionArt50: number
  bruto: number
  noImponible: number
  imponibleAfpSalud: number
  imponibleAfc: number
  afpObligatoria: number
  afpComision: number
  afpTotal: number
  afpRateTotal: number
  saludLegal: number
  saludPactada: number
  saludAdicional: number
  saludTotal: number
  afc: number
  afcRate: number
  baseTributable: number
  baseTributableUtm: number
  tramoLabel: string
  impuestoRate: number
  impuestoUnico: number
  totalDescuentos: number
  sueldoLiquido: number
}

export function calculateSueldoLiquido(input: SueldoLiquidoInput): SueldoLiquidoResult {
  const sueldoBase = Math.max(0, Math.round(input.bruto))
  const gratificacionArt50 = input.incluirGratificacionArt50
    ? calcularGratificacion({
        sueldoBaseMensual: sueldoBase,
        mesesTrabajados: 1,
        modalidad: "art50",
      }).montoMensual
    : 0
  const bruto = sueldoBase + gratificacionArt50
  const noImponible = Math.max(0, Math.round(input.noImponible ?? 0))
  const ufValue = Math.max(1, input.ufValue ?? getUf())
  const utmValue = Math.max(1, input.utmValue ?? getUtm())

  const topeAfpSalud = Math.round(LABOR_PARAMS.topeImponibleAfpSaludUf * ufValue)
  const topeAfc = Math.round(LABOR_PARAMS.topeImponibleAfcUf * ufValue)

  const imponibleAfpSalud = Math.min(bruto, topeAfpSalud)
  const imponibleAfc = Math.min(bruto, topeAfc)

  const afp = AFP_OPTIONS.find((a) => a.id === input.afpId) ?? AFP_OPTIONS[0]
  const afpObligatoria = Math.round(imponibleAfpSalud * LABOR_PARAMS.afpObligatoriaRate)
  const afpComision = Math.round(imponibleAfpSalud * afp.commissionRate)
  const afpTotal = afpObligatoria + afpComision
  const afpRateTotal = LABOR_PARAMS.afpObligatoriaRate + afp.commissionRate

  const saludLegal = Math.round(imponibleAfpSalud * LABOR_PARAMS.saludMinimaRate)
  const isapreClp =
    input.healthSystem === "isapre" ? Math.round(Math.max(0, input.isapreUf ?? 0) * ufValue) : 0
  const saludTotal = input.healthSystem === "isapre" ? Math.max(saludLegal, isapreClp) : saludLegal
  const saludAdicional = Math.max(0, saludTotal - saludLegal)

  const afcRate =
    input.contractType === "indefinido"
      ? LABOR_PARAMS.afcIndefinidoTrabajadorRate
      : LABOR_PARAMS.afcPlazoFijoTrabajadorRate
  const afc = Math.round(imponibleAfc * afcRate)

  // Para el impuesto único, la rebaja por salud tiene tope en el 7% del tope imponible.
  const saludDeducibleTributaria = Math.min(saludTotal, saludLegal)
  const baseTributable = Math.max(0, bruto - afpTotal - saludDeducibleTributaria - afc)
  const baseTributableUtm = baseTributable / utmValue

  const bracket =
    SII_TAX_BRACKETS_UTM.find((b) => baseTributableUtm <= b.maxUtm) ??
    SII_TAX_BRACKETS_UTM[SII_TAX_BRACKETS_UTM.length - 1]

  const impuestoUnico = Math.max(
    0,
    Math.round(baseTributable * bracket.rate - bracket.deductionUtm * utmValue),
  )

  const totalDescuentos = afpTotal + saludTotal + afc + impuestoUnico
  const sueldoLiquido = Math.max(0, bruto - totalDescuentos + noImponible)

  return {
    sueldoBase,
    gratificacionArt50,
    bruto,
    noImponible,
    imponibleAfpSalud,
    imponibleAfc,
    afpObligatoria,
    afpComision,
    afpTotal,
    afpRateTotal,
    saludLegal,
    saludPactada: isapreClp,
    saludAdicional,
    saludTotal,
    afc,
    afcRate,
    baseTributable,
    baseTributableUtm,
    tramoLabel: bracket.label,
    impuestoRate: bracket.rate,
    impuestoUnico,
    totalDescuentos,
    sueldoLiquido,
  }
}

export const calcularSueldoLiquido = calculateSueldoLiquido

export interface SueldoBrutoDesdeLiquidoInput {
  /** Sueldo líquido objetivo en CLP (incluyendo no imponibles si los hubiera). */
  liquidoObjetivo: number
  noImponible?: number
  afpId: string
  healthSystem: HealthSystem
  isapreUf?: number
  contractType: ContractType
  ufValue?: number
  utmValue?: number
}

/**
 * Calcula el sueldo bruto imponible necesario para alcanzar un sueldo líquido objetivo
 * mediante búsqueda binaria sobre la función monotónica bruto -> líquido.
 */
export function calcularSueldoBrutoDesdeLiquido(
  input: SueldoBrutoDesdeLiquidoInput,
): SueldoLiquidoResult {
  const target = Math.max(0, Math.round(input.liquidoObjetivo))
  const noImponible = Math.max(0, Math.round(input.noImponible ?? 0))

  if (target <= noImponible) {
    return calculateSueldoLiquido({
      bruto: 0,
      noImponible,
      afpId: input.afpId,
      healthSystem: input.healthSystem,
      isapreUf: input.isapreUf,
      contractType: input.contractType,
      ufValue: input.ufValue,
      utmValue: input.utmValue,
    })
  }

  let low = Math.max(0, target - noImponible)
  let high = Math.max(low * 2, 20_000_000)

  while (
    calculateSueldoLiquido({
      bruto: high,
      noImponible,
      afpId: input.afpId,
      healthSystem: input.healthSystem,
      isapreUf: input.isapreUf,
      contractType: input.contractType,
      ufValue: input.ufValue,
      utmValue: input.utmValue,
    }).sueldoLiquido < target &&
    high < 200_000_000
  ) {
    high *= 2
  }

  for (let i = 0; i < 40; i++) {
    const mid = Math.floor((low + high) / 2)
    const res = calculateSueldoLiquido({
      bruto: mid,
      noImponible,
      afpId: input.afpId,
      healthSystem: input.healthSystem,
      isapreUf: input.isapreUf,
      contractType: input.contractType,
      ufValue: input.ufValue,
      utmValue: input.utmValue,
    })
    if (res.sueldoLiquido < target) {
      low = mid + 1
    } else {
      high = mid
    }
    if (low >= high) break
  }

  return calculateSueldoLiquido({
    bruto: high,
    noImponible,
    afpId: input.afpId,
    healthSystem: input.healthSystem,
    isapreUf: input.isapreUf,
    contractType: input.contractType,
    ufValue: input.ufValue,
    utmValue: input.utmValue,
  })
}

export type FiniquitoCausal =
  | "art_161_necesidades"
  | "art_163_desahucio"
  | "art_159_renuncia"
  | "art_159_mutuo"
  | "art_159_plazo"
  | "art_160_disciplinario"
  // Alias heredados por compatibilidad con enlaces previos
  | "art-161"
  | "art-159-renuncia"
  | "art-160"

export const FINIQUITO_CAUSALES: { id: FiniquitoCausal; label: string; detail: string }[] = [
  {
    id: "art_161_necesidades",
    label: "Art. 161 inc. 1: Necesidades de la empresa",
    detail:
      "Incluye indemnización por años de servicio (tope 11 años y 90 UF) y aviso previo si no se dio con 30 días.",
  },
  {
    id: "art_163_desahucio",
    label: "Art. 161 inc. 2 / Art. 163: Desahucio del empleador",
    detail:
      "Aplica a cargos de exclusiva confianza o casa particular. Incluye años de servicio (tope 11 años y 90 UF) y aviso previo.",
  },
  {
    id: "art_159_renuncia",
    label: "Art. 159 N° 2: Renuncia voluntaria",
    detail:
      "No incluye indemnización por años de servicio ni aviso previo. Sí corresponde feriado pendiente y proporcional.",
  },
  {
    id: "art_159_mutuo",
    label: "Art. 159 N° 1: Mutuo acuerdo de las partes",
    detail:
      "No incluye indemnización legal obligatoria salvo pacto. Sí corresponde feriado pendiente y proporcional.",
  },
  {
    id: "art_159_plazo",
    label: "Art. 159 N° 4 y 5: Vencimiento de plazo o término de obra",
    detail:
      "No incluye indemnización por años de servicio ni aviso previo. Sí corresponde feriado pendiente y proporcional.",
  },
  {
    id: "art_160_disciplinario",
    label: "Art. 160: Término por causal imputable al trabajador",
    detail:
      "No incluye indemnización por años de servicio ni aviso previo. Sí corresponde feriado pendiente y proporcional.",
  },
]

function isIndemnizableCausal(causal: FiniquitoCausal): boolean {
  return (
    causal === "art_161_necesidades" ||
    causal === "art_163_desahucio" ||
    causal === "art-161"
  )
}

export interface FiniquitoInput {
  /** Fecha de inicio de contrato (YYYY-MM-DD). */
  startDate: string
  /** Fecha de término de contrato (YYYY-MM-DD). */
  endDate: string
  causal: FiniquitoCausal
  /** Última remuneración mensual (art. 172 Código del Trabajo) en CLP. */
  baseSalary: number
  /** Si el empleador dio aviso escrito con al menos 30 días de anticipación (aplica en art. 161 / 163). */
  avisoPrevioDado: boolean
  /** Días hábiles de vacaciones pendientes de períodos anteriores. */
  pendingVacationDays?: number
  /** Días hábiles de vacaciones ya tomados en el último período anual. */
  takenVacationDays?: number
  /** Si corresponde agregar gratificación legal proporcional pendiente del año en curso (Art. 50). */
  incluirGratificacionProporcional?: boolean
  /** Meses del año en curso pendientes de gratificación proporcional (si aplica). */
  mesesGratificacionPendiente?: number
  /** Valor UF de referencia en CLP. */
  ufValue?: number
}

export interface FiniquitoResult {
  validDates: boolean
  totalYears: number
  remainingMonths: number
  remainingDays: number
  indemnizacionYears: number
  topeSueldoClp: number
  sueldoBaseIndemnizacion: number
  indemnizacionAniosServicio: number
  avisoPrevio: number
  feriadoHabilesPendientes: number
  feriadoHabilesProporcional: number
  feriadoHabilesTotal: number
  feriadoInhabiles: number
  feriadoDiasTotales: number
  feriadoMonto: number
  gratificacionProporcional: number
  totalFiniquito: number
}

function parseIsoDate(iso: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null
  const [y, m, d] = iso.split("-").map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    return null
  }
  return date
}

function diffYmd(start: Date, end: Date): { years: number; months: number; days: number } {
  let years = end.getUTCFullYear() - start.getUTCFullYear()
  let months = end.getUTCMonth() - start.getUTCMonth()
  let days = end.getUTCDate() - start.getUTCDate()

  if (days < 0) {
    months -= 1
    const prevMonthEnd = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 0))
    days += prevMonthEnd.getUTCDate()
  }
  if (months < 0) {
    years -= 1
    months += 12
  }
  return { years: Math.max(0, years), months: Math.max(0, months), days: Math.max(0, days) }
}

const FERIADOS_2026_SET = new Set(LABOR_PARAMS.feriadosLegales2026)

function isInhabilDay(date: Date): boolean {
  const day = date.getUTCDay()
  if (day === 0 || day === 6) return true
  const iso = date.toISOString().slice(0, 10)
  return FERIADOS_2026_SET.has(iso)
}

/**
 * Cuenta días hábiles (lunes a viernes no feriados) e inhábiles (sábado, domingo y feriados 2026)
 * desde el día siguiente al término de contrato hasta completar los días hábiles de feriado.
 */
function countCalendarVacationDays(
  endDate: Date,
  businessDays: number,
): { inhabiles: number; totalCalendarDays: number } {
  if (businessDays <= 0) return { inhabiles: 0, totalCalendarDays: 0 }
  const fullBusinessDays = Math.floor(businessDays)
  const fraction = businessDays - fullBusinessDays

  const cursor = new Date(endDate.getTime())
  let countedBusiness = 0
  let inhabiles = 0

  while (countedBusiness < fullBusinessDays) {
    cursor.setUTCDate(cursor.getUTCDate() + 1)
    if (isInhabilDay(cursor)) {
      inhabiles += 1
    } else {
      countedBusiness += 1
    }
  }

  if (fraction > 0) {
    cursor.setUTCDate(cursor.getUTCDate() + 1)
    while (isInhabilDay(cursor)) {
      inhabiles += 1
      cursor.setUTCDate(cursor.getUTCDate() + 1)
    }
  }

  return {
    inhabiles,
    totalCalendarDays: Number((businessDays + inhabiles).toFixed(2)),
  }
}

export function calculateFiniquito(input: FiniquitoInput): FiniquitoResult {
  const start = parseIsoDate(input.startDate)
  const end = parseIsoDate(input.endDate)
  const ufValue = Math.max(1, input.ufValue ?? getUf())
  const baseSalary = Math.max(0, Math.round(input.baseSalary))
  const topeSueldoClp = Math.round(LABOR_PARAMS.topeIndemnizacionUf * ufValue)
  const sueldoBaseIndemnizacion = Math.min(baseSalary, topeSueldoClp)

  if (!start || !end || end.getTime() < start.getTime()) {
    return {
      validDates: false,
      totalYears: 0,
      remainingMonths: 0,
      remainingDays: 0,
      indemnizacionYears: 0,
      topeSueldoClp,
      sueldoBaseIndemnizacion,
      indemnizacionAniosServicio: 0,
      avisoPrevio: 0,
      feriadoHabilesPendientes: 0,
      feriadoHabilesProporcional: 0,
      feriadoHabilesTotal: 0,
      feriadoInhabiles: 0,
      feriadoDiasTotales: 0,
      feriadoMonto: 0,
      gratificacionProporcional: 0,
      totalFiniquito: 0,
    }
  }

  const { years, months, days } = diffYmd(start, end)
  const indemnizable = isIndemnizableCausal(input.causal)

  // Indemnización por años de servicio (art. 163): aplica en art. 161 / desahucio si lleva al menos 1 año.
  // Fracción superior a 6 meses suma 1 año adicional, con tope de 11 años.
  let indemnizacionYears = 0
  if (indemnizable && years >= 1) {
    const extraYear = months > 6 || (months === 6 && days > 0) ? 1 : 0
    indemnizacionYears = Math.min(LABOR_PARAMS.topeAniosServicio, years + extraYear)
  }

  const indemnizacionAniosServicio = indemnizacionYears * sueldoBaseIndemnizacion
  const avisoPrevio = indemnizable && !input.avisoPrevioDado ? sueldoBaseIndemnizacion : 0

  // Feriado proporcional (art. 73): 1,25 días hábiles por mes trabajado en el último año + proporción de días.
  const diasPorMes = LABOR_PARAMS.diasVacacionesAnuales / 12
  const proporcionalBruto = months * diasPorMes + (days / 30) * diasPorMes
  const taken = Math.max(0, input.takenVacationDays ?? 0)
  const pending = Math.max(0, input.pendingVacationDays ?? 0)

  const feriadoHabilesProporcional = Number(Math.max(0, proporcionalBruto - taken).toFixed(2))
  const feriadoHabilesPendientes = Number(pending.toFixed(2))
  const feriadoHabilesTotal = Number(
    (feriadoHabilesPendientes + feriadoHabilesProporcional).toFixed(2),
  )

  const { inhabiles, totalCalendarDays } = countCalendarVacationDays(end, feriadoHabilesTotal)
  const valorDia = baseSalary / 30
  const feriadoMonto = Math.round(totalCalendarDays * valorDia)

  let gratificacionProporcional = 0
  if (input.incluirGratificacionProporcional) {
    const mesesPendientes =
      input.mesesGratificacionPendiente !== undefined
        ? Math.max(0, input.mesesGratificacionPendiente)
        : Math.max(0, months + days / 30)
    gratificacionProporcional = calcularGratificacion({
      sueldoBaseMensual: baseSalary,
      mesesTrabajados: mesesPendientes,
      modalidad: "art50",
    }).totalPeriodo
  }

  const totalFiniquito =
    indemnizacionAniosServicio + avisoPrevio + feriadoMonto + gratificacionProporcional

  return {
    validDates: true,
    totalYears: years,
    remainingMonths: months,
    remainingDays: days,
    indemnizacionYears,
    topeSueldoClp,
    sueldoBaseIndemnizacion,
    indemnizacionAniosServicio,
    avisoPrevio,
    feriadoHabilesPendientes,
    feriadoHabilesProporcional,
    feriadoHabilesTotal,
    feriadoInhabiles: inhabiles,
    feriadoDiasTotales: totalCalendarDays,
    feriadoMonto,
    gratificacionProporcional,
    totalFiniquito,
  }
}

export const calcularFiniquito = calculateFiniquito

// ---------------------------------------------------------------------------
// 1. Calculadora de Horas Extra (Art. 32 Código del Trabajo)
// ---------------------------------------------------------------------------

export interface HorasExtraInput {
  sueldoBase: number
  jornadaSemanal: number
  horasExtra50: number
  horasExtra100?: number
}

export interface HorasExtraResult {
  sueldoBase: number
  jornadaSemanal: number
  valorHoraOrdinaria: number
  valorHoraExtra50: number
  valorHoraExtra100: number
  montoHoras50: number
  montoHoras100: number
  totalHorasExtra: number
  factorHorario: number
}

/**
 * Calcula el valor de horas extraordinarias según fórmula oficial de la Dirección del Trabajo:
 * Valor hora ordinaria = (Sueldo Base / 30 * 7) / jornadaSemanal.
 * Recargo legal mínimo: 50% (x1,5). Pacto o festivos según convenio: 100% (x2,0).
 */
export function calcularHorasExtra(input: HorasExtraInput): HorasExtraResult {
  const sueldoBase = Math.max(0, Math.round(input.sueldoBase))
  const jornadaSemanal = Math.max(1, Math.min(45, input.jornadaSemanal))
  const horasExtra50 = Math.max(0, input.horasExtra50)
  const horasExtra100 = Math.max(0, input.horasExtra100 ?? 0)

  const factorHorario = 7 / (30 * jornadaSemanal)
  const valorHoraOrdinaria = Math.round(sueldoBase * factorHorario)
  const valorHoraExtra50 = Math.round(sueldoBase * factorHorario * 1.5)
  const valorHoraExtra100 = Math.round(sueldoBase * factorHorario * 2.0)

  const montoHoras50 = Math.round(horasExtra50 * sueldoBase * factorHorario * 1.5)
  const montoHoras100 = Math.round(horasExtra100 * sueldoBase * factorHorario * 2.0)
  const totalHorasExtra = montoHoras50 + montoHoras100

  return {
    sueldoBase,
    jornadaSemanal,
    valorHoraOrdinaria,
    valorHoraExtra50,
    valorHoraExtra100,
    montoHoras50,
    montoHoras100,
    totalHorasExtra,
    factorHorario,
  }
}

// ---------------------------------------------------------------------------
// 2. Calculadora de Vacaciones Proporcionales (Arts. 67 y 73 Código del Trabajo)
// ---------------------------------------------------------------------------

export interface VacacionesProporcionalesInput {
  sueldoBase: number
  diasTrabajados: number
  diasTomados: number
  diasInhabilesExtra?: number
}

export interface VacacionesProporcionalesResult {
  diasHabilesDevengados: number
  diasHabilesNetos: number
  diasInhabilesEstimados: number
  diasTotalesIndemnizables: number
  valorDia: number
  montoTotal: number
}

export function calcularVacacionesProporcionales(
  input: VacacionesProporcionalesInput,
): VacacionesProporcionalesResult {
  const sueldoBase = Math.max(0, Math.round(input.sueldoBase))
  const diasTrabajados = Math.max(0, input.diasTrabajados)
  const diasTomados = Math.max(0, input.diasTomados)
  const diasInhabilesExtra = Math.max(0, input.diasInhabilesExtra ?? 0)

  const diasHabilesDevengados = Number(
    ((diasTrabajados / 365) * LABOR_PARAMS.diasVacacionesAnuales).toFixed(2),
  )
  const diasHabilesNetos = Number(Math.max(0, diasHabilesDevengados - diasTomados).toFixed(2))
  const finesDeSemana = Math.floor(diasHabilesNetos / 5) * 2
  const diasInhabilesEstimados = finesDeSemana + diasInhabilesExtra
  const diasTotalesIndemnizables = Number((diasHabilesNetos + diasInhabilesEstimados).toFixed(2))
  const valorDia = Math.round(sueldoBase / 30)
  const montoTotal = Math.round(diasTotalesIndemnizables * (sueldoBase / 30))

  return {
    diasHabilesDevengados,
    diasHabilesNetos,
    diasInhabilesEstimados,
    diasTotalesIndemnizables,
    valorDia,
    montoTotal,
  }
}

// ---------------------------------------------------------------------------
// 3. Calculadora de Gratificación Legal (Arts. 47 y 50 Código del Trabajo)
// ---------------------------------------------------------------------------

export interface GratificacionInput {
  sueldoBaseMensual: number
  mesesTrabajados: number
  modalidad: "art50" | "art47"
  utilidadLiquidaEstimada?: number
  totalRemuneracionesAnualesEmpresa?: number
}

export interface GratificacionResult {
  modalidad: "art50" | "art47"
  immReferencia: number
  topeAnualArt50: number
  topeMensualArt50: number
  topeAplicado: boolean
  montoMensual: number
  totalPeriodo: number
  bolsa30PctUtilidades: number
}

export function calcularGratificacion(input: GratificacionInput): GratificacionResult {
  const sueldoBaseMensual = Math.max(0, Math.round(input.sueldoBaseMensual))
  const mesesTrabajados = Math.max(0, Math.min(12, input.mesesTrabajados))
  const immReferencia = getImm()
  const topeAnualArt50 = Math.round(immReferencia * LABOR_PARAMS.gratificacionTopeImmFactor)
  const topeMensualArt50 = Math.round(topeAnualArt50 / 12)

  if (input.modalidad === "art50") {
    const cuartoSueldo = Math.round(sueldoBaseMensual * 0.25)
    const topeAplicado = cuartoSueldo > topeMensualArt50
    const montoMensual = Math.min(cuartoSueldo, topeMensualArt50)
    const totalPeriodo = Math.round(montoMensual * mesesTrabajados)
    return {
      modalidad: "art50",
      immReferencia,
      topeAnualArt50,
      topeMensualArt50,
      topeAplicado,
      montoMensual,
      totalPeriodo,
      bolsa30PctUtilidades: 0,
    }
  }

  const utilidad = Math.max(0, Math.round(input.utilidadLiquidaEstimada ?? 0))
  const bolsa30PctUtilidades = Math.round(utilidad * 0.3)
  const totalRemEmpresa = Math.max(0, Math.round(input.totalRemuneracionesAnualesEmpresa ?? 0))
  const remTrabajadorPeriodo = sueldoBaseMensual * mesesTrabajados

  const totalPeriodo =
    totalRemEmpresa > 0 && remTrabajadorPeriodo > 0
      ? Math.round((remTrabajadorPeriodo / totalRemEmpresa) * bolsa30PctUtilidades)
      : 0
  const montoMensual = mesesTrabajados > 0 ? Math.round(totalPeriodo / mesesTrabajados) : 0

  return {
    modalidad: "art47",
    immReferencia,
    topeAnualArt50,
    topeMensualArt50,
    topeAplicado: false,
    montoMensual,
    totalPeriodo,
    bolsa30PctUtilidades,
  }
}

// ---------------------------------------------------------------------------
// 4. Calculadora de Jornada Ley 40 Horas (Ley 21.561)
// ---------------------------------------------------------------------------

export interface Jornada40HorasInput {
  fechaReferencia: string
  jornadaActual: number
}

export interface Jornada40HorasResult {
  fechaReferencia: string
  jornadaActual: number
  jornadaLegalVigente: number
  cumpleLey: boolean
  horasAReducir: number
  reduccionDiariaMinutos: number
  proximaEtapa: {
    desde: string
    horasSemanales: number
  } | null
  calendario: readonly {
    desde: string
    hasta: string | null
    horasSemanales: number
  }[]
}

export function calcularJornada40Horas(input: Jornada40HorasInput): Jornada40HorasResult {
  const fechaReferencia = /^\d{4}-\d{2}-\d{2}$/.test(input.fechaReferencia)
    ? input.fechaReferencia
    : new Date().toISOString().slice(0, 10)
  const jornadaActual = Math.max(1, Math.min(60, input.jornadaActual))
  const jornadaLegalVigente = getCurrentJornadaHours(fechaReferencia)
  const horasAReducir = Number(Math.max(0, jornadaActual - jornadaLegalVigente).toFixed(2))
  const cumpleLey = jornadaActual <= jornadaLegalVigente
  const reduccionDiariaMinutos = Math.round((horasAReducir / 5) * 60)

  const proxima = LABOR_PARAMS.jornadaLey21561.find((t) => t.desde > fechaReferencia) ?? null

  return {
    fechaReferencia,
    jornadaActual,
    jornadaLegalVigente,
    cumpleLey,
    horasAReducir,
    reduccionDiariaMinutos,
    proximaEtapa: proxima
      ? { desde: proxima.desde, horasSemanales: proxima.horasSemanales }
      : null,
    calendario: LABOR_PARAMS.jornadaLey21561,
  }
}

export function formatClp(amount: number): string {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(amount)
}

// ---------------------------------------------------------------------------
// 5. Calculadora de Indemnización por Años de Servicio (Arts. 163, 168, 172)
// ---------------------------------------------------------------------------

export interface IndemnizacionAnosServicioInput {
  sueldoBase: number
  aniosServicio: number
  mesesAdicionales?: number
  causal: FiniquitoCausal
  avisoPrevioDado: boolean
  recargoArt168Pct?: 0 | 30 | 50 | 80
  ufValue?: number
}

export interface IndemnizacionAnosServicioResult {
  indemnizable: boolean
  aniosComputables: number
  topeAniosAplicado: boolean
  topeSueldoClp: number
  sueldoBaseCalculo: number
  topeSueldoAplicado: boolean
  montoAnosServicio: number
  montoAvisoPrevio: number
  recargoArt168Pct: number
  montoRecargoArt168: number
  totalSinRecargo: number
  totalConRecargo: number
}

export function calcularIndemnizacionAnosServicio(
  input: IndemnizacionAnosServicioInput,
): IndemnizacionAnosServicioResult {
  const sueldoBase = Math.max(0, Math.round(input.sueldoBase))
  const anios = Math.max(0, Math.floor(input.aniosServicio))
  const meses = Math.max(0, Math.min(11, Math.floor(input.mesesAdicionales ?? 0)))
  const ufValue = Math.max(1, input.ufValue ?? getUf())
  const topeSueldoClp = Math.round(LABOR_PARAMS.topeIndemnizacionUf * ufValue)
  const sueldoBaseCalculo = Math.min(sueldoBase, topeSueldoClp)
  const topeSueldoAplicado = sueldoBase > topeSueldoClp
  const indemnizable = isIndemnizableCausal(input.causal)

  let rawYears = 0
  if (indemnizable && anios >= 1) {
    rawYears = anios + (meses > 6 ? 1 : 0)
  }
  const aniosComputables = Math.min(LABOR_PARAMS.topeAniosServicio, rawYears)
  const topeAniosAplicado = rawYears > LABOR_PARAMS.topeAniosServicio

  const montoAnosServicio = aniosComputables * sueldoBaseCalculo
  const montoAvisoPrevio = indemnizable && !input.avisoPrevioDado ? sueldoBaseCalculo : 0
  const recargoArt168Pct = indemnizable ? input.recargoArt168Pct ?? 0 : 0
  const montoRecargoArt168 = Math.round(montoAnosServicio * (recargoArt168Pct / 100))

  const totalSinRecargo = montoAnosServicio + montoAvisoPrevio
  const totalConRecargo = totalSinRecargo + montoRecargoArt168

  return {
    indemnizable,
    aniosComputables,
    topeAniosAplicado,
    topeSueldoClp,
    sueldoBaseCalculo,
    topeSueldoAplicado,
    montoAnosServicio,
    montoAvisoPrevio,
    recargoArt168Pct,
    montoRecargoArt168,
    totalSinRecargo,
    totalConRecargo,
  }
}

// ---------------------------------------------------------------------------
// 6. Calculadora de Seguro de Cesantía (AFC: Cuenta Individual y Fondo Solidario)
// ---------------------------------------------------------------------------

export interface SeguroCesantiaInput {
  sueldoPromedio12Meses: number
  contractType: ContractType
  saldoCuentaIndividual: number
  accedeFondoSolidario: boolean
  mesesCotizados?: number
}

export interface SeguroCesantiaMes {
  mes: number
  porcentaje: number
  montoCuentaIndividual: number
  montoFondoSolidario: number
  montoTotalMes: number
  origen: "Cuenta Individual (CIC)" | "Fondo Solidario (FCS)" | "Mixto (CIC + FCS)"
}

export interface SeguroCesantiaResult {
  sueldoPromedio: number
  contractType: ContractType
  cumpleCotizacionesFcs: boolean
  totalCuentaIndividual: number
  totalFondoSolidario: number
  totalEstimado: number
  mesesCobertura: number
  cronograma: SeguroCesantiaMes[]
}

export function calcularSeguroCesantia(input: SeguroCesantiaInput): SeguroCesantiaResult {
  const sueldoPromedio = Math.max(0, Math.round(input.sueldoPromedio12Meses))
  let saldoRestante = Math.max(0, Math.round(input.saldoCuentaIndividual))
  const mesesCotizados = Math.max(0, Math.floor(input.mesesCotizados ?? 12))
  const minCotizacionesFcs = input.contractType === "indefinido" ? 10 : 5
  const cumpleCotizacionesFcs = input.accedeFondoSolidario && mesesCotizados >= minCotizacionesFcs

  const porcentajesCic =
    input.contractType === "indefinido"
      ? LABOR_PARAMS.afcPorcentajesIndefinido
      : LABOR_PARAMS.afcPorcentajesPlazoFijo

  const maxMeses = Math.max(
    porcentajesCic.length,
    cumpleCotizacionesFcs ? LABOR_PARAMS.afcFondoSolidarioTopes.length : 0,
  )

  const cronograma: SeguroCesantiaMes[] = []
  let totalCuentaIndividual = 0
  let totalFondoSolidario = 0

  for (let idx = 0; idx < maxMeses; idx++) {
    const mes = idx + 1
    const pctCic = porcentajesCic[idx] ?? porcentajesCic[porcentajesCic.length - 1]
    const fcsTope = LABOR_PARAMS.afcFondoSolidarioTopes.find((t) => t.mes === mes)

    const objetivoCic = Math.round(sueldoPromedio * (pctCic / 100))
    const montoCuentaIndividual = saldoRestante > 0 ? Math.min(saldoRestante, objetivoCic) : 0
    saldoRestante -= montoCuentaIndividual

    let montoFondoSolidario = 0
    if (cumpleCotizacionesFcs && fcsTope) {
      const baseFcs = Math.round(sueldoPromedio * (fcsTope.pct / 100))
      const montoFcsObjetivo = Math.min(fcsTope.maxClp, Math.max(fcsTope.minClp, baseFcs))
      if (montoCuentaIndividual < montoFcsObjetivo) {
        montoFondoSolidario = montoFcsObjetivo - montoCuentaIndividual
      }
    }

    const montoTotalMes = montoCuentaIndividual + montoFondoSolidario
    if (montoTotalMes <= 0) break

    totalCuentaIndividual += montoCuentaIndividual
    totalFondoSolidario += montoFondoSolidario

    const origen: SeguroCesantiaMes["origen"] =
      montoCuentaIndividual > 0 && montoFondoSolidario > 0
        ? "Mixto (CIC + FCS)"
        : montoFondoSolidario > 0
          ? "Fondo Solidario (FCS)"
          : "Cuenta Individual (CIC)"

    cronograma.push({
      mes,
      porcentaje: fcsTope && montoFondoSolidario > 0 ? fcsTope.pct : pctCic,
      montoCuentaIndividual,
      montoFondoSolidario,
      montoTotalMes,
      origen,
    })
  }

  return {
    sueldoPromedio,
    contractType: input.contractType,
    cumpleCotizacionesFcs,
    totalCuentaIndividual,
    totalFondoSolidario,
    totalEstimado: totalCuentaIndividual + totalFondoSolidario,
    mesesCobertura: cronograma.length,
    cronograma,
  }
}

// ---------------------------------------------------------------------------
// 7. Calculadora de Sueldo Mínimo (IMM jornada completa y parcial)
// ---------------------------------------------------------------------------

export interface SueldoMinimoInput {
  jornadaHoras: number
  jornadaCompletaHoras?: number
  tramoEdad: "general" | "menor18_mayor65"
  afpId: string
  healthSystem: HealthSystem
  isapreUf?: number
  contractType: ContractType
  incluirGratificacionArt50?: boolean
}

export interface SueldoMinimoResult {
  immJornadaCompleta: number
  jornadaCompletaHoras: number
  jornadaHoras: number
  proporcion: number
  brutoMinimoProporcional: number
  valorHoraMinima: number
  valorDiarioMinimo: number
  liquidacion: SueldoLiquidoResult
}

export function calcularSueldoMinimo(input: SueldoMinimoInput): SueldoMinimoResult {
  const jornadaCompletaHoras = Math.max(
    1,
    input.jornadaCompletaHoras ?? getCurrentJornadaHours(),
  )
  const jornadaHoras = Math.max(1, Math.min(jornadaCompletaHoras, input.jornadaHoras))
  const immJornadaCompleta =
    input.tramoEdad === "menor18_mayor65" ? getImmMenor18Mayor65() : getImm()

  const proporcion = jornadaHoras / jornadaCompletaHoras
  const brutoMinimoProporcional = Math.round(immJornadaCompleta * proporcion)
  const valorHoraMinima = Math.round((immJornadaCompleta * 7) / (30 * jornadaCompletaHoras))
  const valorDiarioMinimo = Math.round(brutoMinimoProporcional / 30)

  const liquidacion = calculateSueldoLiquido({
    bruto: brutoMinimoProporcional,
    afpId: input.afpId,
    healthSystem: input.healthSystem,
    isapreUf: input.isapreUf,
    contractType: input.contractType,
    incluirGratificacionArt50: input.incluirGratificacionArt50,
  })

  return {
    immJornadaCompleta,
    jornadaCompletaHoras,
    jornadaHoras,
    proporcion,
    brutoMinimoProporcional,
    valorHoraMinima,
    valorDiarioMinimo,
    liquidacion,
  }
}

// ---------------------------------------------------------------------------
// 8. Comparador de Ofertas de Trabajo
// ---------------------------------------------------------------------------

export type WorkModality = "presencial" | "hibrido" | "remoto"

export interface OfertaTrabajoInput {
  nombre: string
  sueldoBruto: number
  incluirGratificacionArt50?: boolean
  bonosMensualesPromedio: number
  beneficiosValorizados: number
  modalidad: WorkModality
  diasPresencialesSemana: number
  costoTrasladoMensual: number
  minutosTrasladoDiario: number
  horasSemanales: number
  afpId: string
  healthSystem: HealthSystem
  isapreUf?: number
  contractType: ContractType
}

export interface OfertaTrabajoEvaluada {
  nombre: string
  liquidacionBase: SueldoLiquidoResult
  liquidacionConBonos: SueldoLiquidoResult
  beneficiosValorizados: number
  costoTrasladoMensual: number
  ingresoNetoRealMensual: number
  ingresoNetoRealAnual: number
  horasTrabajoMensuales: number
  horasTrasladoMensuales: number
  horasTotalesMensuales: number
  valorHoraReal: number
}

export interface ComparacionOfertasResult {
  ofertaA: OfertaTrabajoEvaluada
  ofertaB: OfertaTrabajoEvaluada
  diferenciaMensual: number
  diferenciaAnual: number
  diferenciaValorHora: number
  ganador: "A" | "B" | "empate"
}

function evaluarOfertaTrabajo(oferta: OfertaTrabajoInput): OfertaTrabajoEvaluada {
  const liquidacionBase = calculateSueldoLiquido({
    bruto: oferta.sueldoBruto,
    afpId: oferta.afpId,
    healthSystem: oferta.healthSystem,
    isapreUf: oferta.isapreUf,
    contractType: oferta.contractType,
    incluirGratificacionArt50: oferta.incluirGratificacionArt50,
  })
  const bonos = Math.max(0, Math.round(oferta.bonosMensualesPromedio))
  const liquidacionConBonos = calculateSueldoLiquido({
    bruto: liquidacionBase.bruto + bonos,
    afpId: oferta.afpId,
    healthSystem: oferta.healthSystem,
    isapreUf: oferta.isapreUf,
    contractType: oferta.contractType,
    incluirGratificacionArt50: false,
  })

  const beneficiosValorizados = Math.max(0, Math.round(oferta.beneficiosValorizados))
  const costoTrasladoMensual =
    oferta.modalidad === "remoto" ? 0 : Math.max(0, Math.round(oferta.costoTrasladoMensual))
  const diasPresenciales =
    oferta.modalidad === "remoto"
      ? 0
      : oferta.modalidad === "presencial"
        ? Math.max(1, Math.min(6, oferta.diasPresencialesSemana || 5))
        : Math.max(0, Math.min(6, oferta.diasPresencialesSemana))

  const ingresoNetoRealMensual =
    liquidacionConBonos.sueldoLiquido + beneficiosValorizados - costoTrasladoMensual
  const ingresoNetoRealAnual = ingresoNetoRealMensual * 12

  const semanasMes = 4.33
  const horasTrabajoMensuales = Number((Math.max(1, oferta.horasSemanales) * semanasMes).toFixed(1))
  const horasTrasladoMensuales = Number(
    ((diasPresenciales * semanasMes * Math.max(0, oferta.minutosTrasladoDiario)) / 60).toFixed(1),
  )
  const horasTotalesMensuales = Number((horasTrabajoMensuales + horasTrasladoMensuales).toFixed(1))
  const valorHoraReal =
    horasTotalesMensuales > 0 ? Math.round(ingresoNetoRealMensual / horasTotalesMensuales) : 0

  return {
    nombre: oferta.nombre,
    liquidacionBase,
    liquidacionConBonos,
    beneficiosValorizados,
    costoTrasladoMensual,
    ingresoNetoRealMensual,
    ingresoNetoRealAnual,
    horasTrabajoMensuales,
    horasTrasladoMensuales,
    horasTotalesMensuales,
    valorHoraReal,
  }
}

export function compararOfertasTrabajo(
  ofertaAInput: OfertaTrabajoInput,
  ofertaBInput: OfertaTrabajoInput,
): ComparacionOfertasResult {
  const ofertaA = evaluarOfertaTrabajo(ofertaAInput)
  const ofertaB = evaluarOfertaTrabajo(ofertaBInput)
  const diferenciaMensual = ofertaA.ingresoNetoRealMensual - ofertaB.ingresoNetoRealMensual
  const diferenciaAnual = ofertaA.ingresoNetoRealAnual - ofertaB.ingresoNetoRealAnual
  const diferenciaValorHora = ofertaA.valorHoraReal - ofertaB.valorHoraReal
  const ganador: ComparacionOfertasResult["ganador"] =
    diferenciaMensual > 0 ? "A" : diferenciaMensual < 0 ? "B" : "empate"

  return {
    ofertaA,
    ofertaB,
    diferenciaMensual,
    diferenciaAnual,
    diferenciaValorHora,
    ganador,
  }
}

// ---------------------------------------------------------------------------
// 9. Calculadora de Costo Empleador
// ---------------------------------------------------------------------------

export interface CostoEmpleadorInput {
  sueldoBase: number
  incluirGratificacionArt50: boolean
  contractType: ContractType
  mutualAdicionalPct?: number
  noImponible?: number
  ufValue?: number
}

export interface CostoEmpleadorResult {
  sueldoBase: number
  gratificacionArt50: number
  sueldoBruto: number
  noImponible: number
  imponibleAfpSalud: number
  imponibleAfc: number
  sisEmpleador: number
  sisPct: number
  afcEmpleador: number
  afcPct: number
  mutualBase: number
  mutualAdicional: number
  mutualTotal: number
  mutualTotalPct: number
  reformaPrevisional: number
  reformaPct: number
  totalAportesEmpleador: number
  costoTotalMensual: number
  costoTotalAnual: number
  sobrecostoPct: number
}

export function calcularCostoEmpleador(input: CostoEmpleadorInput): CostoEmpleadorResult {
  const sueldoBase = Math.max(0, Math.round(input.sueldoBase))
  const gratificacionArt50 = input.incluirGratificacionArt50
    ? calcularGratificacion({
        sueldoBaseMensual: sueldoBase,
        mesesTrabajados: 1,
        modalidad: "art50",
      }).montoMensual
    : 0
  const sueldoBruto = sueldoBase + gratificacionArt50
  const noImponible = Math.max(0, Math.round(input.noImponible ?? 0))
  const ufValue = Math.max(1, input.ufValue ?? getUf())

  const topeAfpSalud = Math.round(LABOR_PARAMS.topeImponibleAfpSaludUf * ufValue)
  const topeAfc = Math.round(LABOR_PARAMS.topeImponibleAfcUf * ufValue)
  const imponibleAfpSalud = Math.min(sueldoBruto, topeAfpSalud)
  const imponibleAfc = Math.min(sueldoBruto, topeAfc)

  const sisPct = LABOR_PARAMS.sisEmpleadorPct
  const sisEmpleador = Math.round(imponibleAfpSalud * LABOR_PARAMS.sisEmpleadorRate)

  const afcPct =
    input.contractType === "indefinido"
      ? LABOR_PARAMS.afcEmpleadorIndefinidoPct
      : LABOR_PARAMS.afcEmpleadorPlazoFijoPct
  const afcRate =
    input.contractType === "indefinido"
      ? LABOR_PARAMS.afcEmpleadorIndefinidoRate
      : LABOR_PARAMS.afcEmpleadorPlazoFijoRate
  const afcEmpleador = Math.round(imponibleAfc * afcRate)

  const mutualAdicionalPct = Math.max(0, input.mutualAdicionalPct ?? 0)
  const mutualBase = Math.round(imponibleAfpSalud * LABOR_PARAMS.mutualBaseRate)
  const mutualAdicional = Math.round(imponibleAfpSalud * (mutualAdicionalPct / 100))
  const mutualTotal = mutualBase + mutualAdicional
  const mutualTotalPct = Number((LABOR_PARAMS.mutualBasePct + mutualAdicionalPct).toFixed(2))

  const reformaPct = LABOR_PARAMS.cotizacionEmpleadorReformaPct
  const reformaPrevisional = Math.round(imponibleAfpSalud * LABOR_PARAMS.reformaEmpleadorRate)

  const totalAportesEmpleador = sisEmpleador + afcEmpleador + mutualTotal + reformaPrevisional
  const costoTotalMensual = sueldoBruto + noImponible + totalAportesEmpleador
  const costoTotalAnual = costoTotalMensual * 12
  const sobrecostoPct =
    sueldoBruto > 0 ? Number(((totalAportesEmpleador / sueldoBruto) * 100).toFixed(2)) : 0

  return {
    sueldoBase,
    gratificacionArt50,
    sueldoBruto,
    noImponible,
    imponibleAfpSalud,
    imponibleAfc,
    sisEmpleador,
    sisPct,
    afcEmpleador,
    afcPct,
    mutualBase,
    mutualAdicional,
    mutualTotal,
    mutualTotalPct,
    reformaPrevisional,
    reformaPct,
    totalAportesEmpleador,
    costoTotalMensual,
    costoTotalAnual,
    sobrecostoPct,
  }
}

// ---------------------------------------------------------------------------
// 10. Calculadora de Licencia Médica (SIL SUSESO / ChileAtiende)
// ---------------------------------------------------------------------------

export interface LicenciaMedicaInput {
  diasLicencia: number
  sueldoLiquidoMes1: number
  sueldoLiquidoMes2: number
  sueldoLiquidoMes3: number
  esMaternalOAccidente?: boolean
}

export interface LicenciaMedicaResult {
  diasLicencia: number
  diasCarencia: number
  diasPagados: number
  promedioLiquido3Meses: number
  baseDiariaSubsidio: number
  subsidioEstimado: number
  aplicaCarencia: boolean
  disclaimer: string
}

export function calcularLicenciaMedica(input: LicenciaMedicaInput): LicenciaMedicaResult {
  const diasLicencia = Math.max(1, Math.min(365, Math.floor(input.diasLicencia)))
  const m1 = Math.max(0, Math.round(input.sueldoLiquidoMes1))
  const m2 = Math.max(0, Math.round(input.sueldoLiquidoMes2))
  const m3 = Math.max(0, Math.round(input.sueldoLiquidoMes3))

  const promedioLiquido3Meses = Math.round((m1 + m2 + m3) / 3)
  const baseDiariaSubsidio = Math.round((m1 + m2 + m3) / 90)
  const aplicaCarencia = !input.esMaternalOAccidente && diasLicencia <= 10
  const diasCarencia = aplicaCarencia ? Math.min(3, diasLicencia) : 0
  const diasPagados = Math.max(0, diasLicencia - diasCarencia)
  const subsidioEstimado = Math.round(diasPagados * ((m1 + m2 + m3) / 90))

  return {
    diasLicencia,
    diasCarencia,
    diasPagados,
    promedioLiquido3Meses,
    baseDiariaSubsidio,
    subsidioEstimado,
    aplicaCarencia,
    disclaimer:
      "Estimación referencial según reglas generales de Subsidio por Incapacidad Laboral (SIL) de SUSESO/ChileAtiende. El pago efectivo depende de la validación de COMPIN o Isapre, antigüedad mínima de afiliación (6 meses) y 3 meses de cotizaciones dentro de los últimos 6 meses.",
  }
}

// ---------------------------------------------------------------------------
// 11. Calculadora de Impuesto a Aguinaldo y Bonos
// ---------------------------------------------------------------------------

export interface ImpuestoAguinaldoBonosInput {
  sueldoBrutoHabitual: number
  montoBonoAguinaldo: number
  afpId: string
  healthSystem: HealthSystem
  isapreUf?: number
  contractType: ContractType
  ufValue?: number
  utmValue?: number
}

export interface ImpuestoAguinaldoBonosResult {
  mesNormal: SueldoLiquidoResult
  mesConBono: SueldoLiquidoResult
  montoBonoBruto: number
  descuentosPrevisionalesBono: number
  impuestoAdicionalBono: number
  liquidoAdicionalRecibido: number
  tasaRetencionTotalBonoPct: number
  cambioDeTramo: boolean
}

export function calcularImpuestoAguinaldoBonos(
  input: ImpuestoAguinaldoBonosInput,
): ImpuestoAguinaldoBonosResult {
  const sueldoBrutoHabitual = Math.max(0, Math.round(input.sueldoBrutoHabitual))
  const montoBonoBruto = Math.max(0, Math.round(input.montoBonoAguinaldo))

  const mesNormal = calculateSueldoLiquido({
    bruto: sueldoBrutoHabitual,
    afpId: input.afpId,
    healthSystem: input.healthSystem,
    isapreUf: input.isapreUf,
    contractType: input.contractType,
    ufValue: input.ufValue,
    utmValue: input.utmValue,
  })

  const mesConBono = calculateSueldoLiquido({
    bruto: sueldoBrutoHabitual + montoBonoBruto,
    afpId: input.afpId,
    healthSystem: input.healthSystem,
    isapreUf: input.isapreUf,
    contractType: input.contractType,
    ufValue: input.ufValue,
    utmValue: input.utmValue,
  })

  const liquidoAdicionalRecibido = Math.max(0, mesConBono.sueldoLiquido - mesNormal.sueldoLiquido)
  const impuestoAdicionalBono = Math.max(0, mesConBono.impuestoUnico - mesNormal.impuestoUnico)
  const descuentosPrevisionalesBono = Math.max(
    0,
    mesConBono.totalDescuentos - mesNormal.totalDescuentos - impuestoAdicionalBono,
  )
  const tasaRetencionTotalBonoPct =
    montoBonoBruto > 0
      ? Number((((montoBonoBruto - liquidoAdicionalRecibido) / montoBonoBruto) * 100).toFixed(2))
      : 0

  return {
    mesNormal,
    mesConBono,
    montoBonoBruto,
    descuentosPrevisionalesBono,
    impuestoAdicionalBono,
    liquidoAdicionalRecibido,
    tasaRetencionTotalBonoPct,
    cambioDeTramo: mesNormal.tramoLabel !== mesConBono.tramoLabel,
  }
}

// ---------------------------------------------------------------------------
// 12. Calculadora de Reajuste de Sueldo (IPC / UF / UTM)
// ---------------------------------------------------------------------------

export interface ReajusteSueldoInput {
  sueldoActual: number
  ipcAcumuladoPct: number
  ufValue?: number
  utmValue?: number
}

export interface ReajusteSueldoResult {
  sueldoActual: number
  ipcAcumuladoPct: number
  sueldoReajustado: number
  diferenciaClp: number
  sueldoActualUf: number
  sueldoReajustadoUf: number
  sueldoActualUtm: number
  sueldoReajustadoUtm: number
  ufReferencia: number
  utmReferencia: number
}

export function calcularReajusteSueldo(input: ReajusteSueldoInput): ReajusteSueldoResult {
  const sueldoActual = Math.max(0, Math.round(input.sueldoActual))
  const ipcAcumuladoPct = Math.max(-50, Math.min(200, input.ipcAcumuladoPct))
  const ufReferencia = Math.max(1, input.ufValue ?? getUf())
  const utmReferencia = Math.max(1, input.utmValue ?? getUtm())

  const sueldoReajustado = Math.round(sueldoActual * (1 + ipcAcumuladoPct / 100))
  const diferenciaClp = sueldoReajustado - sueldoActual

  return {
    sueldoActual,
    ipcAcumuladoPct,
    sueldoReajustado,
    diferenciaClp,
    sueldoActualUf: Number((sueldoActual / ufReferencia).toFixed(2)),
    sueldoReajustadoUf: Number((sueldoReajustado / ufReferencia).toFixed(2)),
    sueldoActualUtm: Number((sueldoActual / utmReferencia).toFixed(2)),
    sueldoReajustadoUtm: Number((sueldoReajustado / utmReferencia).toFixed(2)),
    ufReferencia,
    utmReferencia,
  }
}
