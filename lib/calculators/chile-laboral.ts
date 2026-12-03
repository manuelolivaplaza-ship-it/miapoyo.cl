/**
 * Cálculos laborales referenciales para Chile.
 * Módulo puro (sin dependencias de UI ni red) con parámetros oficiales y fecha de vigencia.
 *
 * Fuentes:
 * - Dirección del Trabajo (dt.gob.cl): Código del Trabajo (arts. 73, 159, 160, 161, 163, 172).
 * - Servicio de Impuestos Internos (sii.cl): Tabla de Impuesto Único de Segunda Categoría (en UTM).
 * - Superintendencia de Pensiones (spensiones.cl): Comisiones AFP y topes imponibles.
 * - AFC Chile (afc.cl): Cotización del trabajador al Seguro de Cesantía.
 */

export const LABOR_PARAMS = {
  /** Fecha de vigencia de los parámetros por defecto. */
  vigencia: "2026-11",
  vigenciaLabel: "Noviembre de 2026",
  /** Valores referenciales ajustables por la persona usuaria. */
  defaultUf: 38_500,
  defaultUtm: 67_200,
  /** Topes imponibles mensuales en UF (Superintendencia de Pensiones / AFC). */
  topeImponibleAfpSaludUf: 84.3,
  topeImponibleAfcUf: 126.6,
  /** Tope indemnización años de servicio y aviso previo (art. 172 Código del Trabajo). */
  topeIndemnizacionUf: 90,
  /** Tope años de servicio (art. 163 Código del Trabajo, contratos desde 14/08/1981). */
  topeAniosServicio: 11,
  /** Días hábiles de feriado legal anual (art. 67 Código del Trabajo). */
  diasVacacionesAnuales: 15,
  /** Tasas legales. */
  afpObligatoriaRate: 0.1,
  saludMinimaRate: 0.07,
  afcIndefinidoTrabajadorRate: 0.006,
  afcPlazoFijoTrabajadorRate: 0,
} as const

export interface AfpOption {
  id: string
  name: string
  /** Comisión adicional sobre la renta imponible (decimal, ej. 0.0144 = 1,44%). */
  commissionRate: number
}

export const AFP_OPTIONS: AfpOption[] = [
  { id: "uno", name: "AFP Uno", commissionRate: 0.0049 },
  { id: "modelo", name: "AFP Modelo", commissionRate: 0.0058 },
  { id: "planvital", name: "AFP PlanVital", commissionRate: 0.0116 },
  { id: "habitat", name: "AFP Habitat", commissionRate: 0.0127 },
  { id: "capital", name: "AFP Capital", commissionRate: 0.0144 },
  { id: "cuprum", name: "AFP Cuprum", commissionRate: 0.0144 },
  { id: "provida", name: "AFP ProVida", commissionRate: 0.0145 },
]

export interface TaxBracketUtm {
  /** Límite superior en UTM (Infinity para el último tramo). */
  maxUtm: number
  /** Tasa marginal (decimal). */
  rate: number
  /** Cantidad a rebajar en UTM. */
  deductionUtm: number
  label: string
}

/** Tabla oficial SII de Impuesto Único de Segunda Categoría expresada en UTM. */
export const SII_TAX_BRACKETS_UTM: TaxBracketUtm[] = [
  { maxUtm: 13.5, rate: 0, deductionUtm: 0, label: "Exento (hasta 13,5 UTM)" },
  { maxUtm: 30, rate: 0.04, deductionUtm: 0.54, label: "13,5 a 30 UTM (4%)" },
  { maxUtm: 50, rate: 0.08, deductionUtm: 1.74, label: "30 a 50 UTM (8%)" },
  { maxUtm: 70, rate: 0.135, deductionUtm: 4.49, label: "50 a 70 UTM (13,5%)" },
  { maxUtm: 90, rate: 0.23, deductionUtm: 11.14, label: "70 a 90 UTM (23%)" },
  { maxUtm: 120, rate: 0.304, deductionUtm: 17.8, label: "90 a 120 UTM (30,4%)" },
  { maxUtm: 310, rate: 0.35, deductionUtm: 23.32, label: "120 a 310 UTM (35%)" },
  { maxUtm: Number.POSITIVE_INFINITY, rate: 0.4, deductionUtm: 38.82, label: "Más de 310 UTM (40%)" },
]

export type ContractType = "indefinido" | "plazo-fijo"
export type HealthSystem = "fonasa" | "isapre"

export interface SueldoLiquidoInput {
  /** Sueldo bruto mensual imponible en CLP. */
  bruto: number
  /** Asignaciones no imponibles (colación, movilización) en CLP. */
  noImponible?: number
  afpId: string
  healthSystem: HealthSystem
  /** Plan pactado en UF (solo si healthSystem === "isapre"). */
  isapreUf?: number
  contractType: ContractType
  /** Valor UF de referencia en CLP. */
  ufValue?: number
  /** Valor UTM de referencia en CLP. */
  utmValue?: number
}

export interface SueldoLiquidoResult {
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
  const bruto = Math.max(0, Math.round(input.bruto))
  const noImponible = Math.max(0, Math.round(input.noImponible ?? 0))
  const ufValue = Math.max(1, input.ufValue ?? LABOR_PARAMS.defaultUf)
  const utmValue = Math.max(1, input.utmValue ?? LABOR_PARAMS.defaultUtm)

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

export type FiniquitoCausal =
  | "art-161" // Necesidades de la empresa o desahucio
  | "art-159-renuncia" // Mutuo acuerdo, renuncia, vencimiento de plazo o término de obra (art. 159)
  | "art-160" // Causales imputables al trabajador (art. 160)

export const FINIQUITO_CAUSALES: { id: FiniquitoCausal; label: string; detail: string }[] = [
  {
    id: "art-161",
    label: "Art. 161: Necesidades de la empresa o desahucio",
    detail: "Incluye indemnización por años de servicio (tope 11 años) y aviso previo si no se dio con 30 días.",
  },
  {
    id: "art-159-renuncia",
    label: "Art. 159: Renuncia, mutuo acuerdo o término de plazo/obra",
    detail: "No incluye indemnización por años de servicio ni aviso previo. Sí corresponde feriado pendiente y proporcional.",
  },
  {
    id: "art-160",
    label: "Art. 160: Término por causal imputable al trabajador",
    detail: "No incluye indemnización por años de servicio ni aviso previo. Sí corresponde feriado pendiente y proporcional.",
  },
]

export interface FiniquitoInput {
  /** Fecha de inicio de contrato (YYYY-MM-DD). */
  startDate: string
  /** Fecha de término de contrato (YYYY-MM-DD). */
  endDate: string
  causal: FiniquitoCausal
  /** Última remuneración mensual (art. 172 Código del Trabajo) en CLP. */
  baseSalary: number
  /** Si el empleador dio aviso escrito con al menos 30 días de anticipación (aplica en art. 161). */
  avisoPrevioDado: boolean
  /** Días hábiles de vacaciones pendientes de períodos anteriores. */
  pendingVacationDays?: number
  /** Días hábiles de vacaciones ya tomados en el último período anual. */
  takenVacationDays?: number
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

/**
 * Cuenta días hábiles (lunes a viernes) e inhábiles (sábado y domingo) desde el día
 * siguiente al término de contrato hasta completar los días hábiles de feriado.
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
    const day = cursor.getUTCDay()
    if (day === 0 || day === 6) {
      inhabiles += 1
    } else {
      countedBusiness += 1
    }
  }

  // Si hay fracción de día hábil, avanzar hasta el siguiente día hábil para contabilizar inhábiles intermedios.
  if (fraction > 0) {
    cursor.setUTCDate(cursor.getUTCDate() + 1)
    while (cursor.getUTCDay() === 0 || cursor.getUTCDay() === 6) {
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
  const ufValue = Math.max(1, input.ufValue ?? LABOR_PARAMS.defaultUf)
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
      totalFiniquito: 0,
    }
  }

  const { years, months, days } = diffYmd(start, end)

  // Indemnización por años de servicio (art. 163): aplica en art. 161 si lleva al menos 1 año.
  // Fracción superior a 6 meses suma 1 año adicional, con tope de 11 años.
  let indemnizacionYears = 0
  if (input.causal === "art-161" && years >= 1) {
    const extraYear = months > 6 || (months === 6 && days > 0) ? 1 : 0
    indemnizacionYears = Math.min(LABOR_PARAMS.topeAniosServicio, years + extraYear)
  }

  const indemnizacionAniosServicio = indemnizacionYears * sueldoBaseIndemnizacion
  const avisoPrevio =
    input.causal === "art-161" && !input.avisoPrevioDado ? sueldoBaseIndemnizacion : 0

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

  const totalFiniquito = indemnizacionAniosServicio + avisoPrevio + feriadoMonto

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
    totalFiniquito,
  }
}

export function formatClp(amount: number): string {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(amount)
}
