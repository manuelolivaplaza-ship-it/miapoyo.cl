import rawParams from "@/data/official/parametros-laborales.json"

export interface LaborSource {
  nombre: string
  url: string
}

export interface AfpParam {
  nombre: string
  comisionPct: number
}

export interface SiiBracketParam {
  hastaUtm: number | null
  factor: number
  rebajaUtm: number
}

export interface JornadaTramo {
  desde: string
  hasta: string | null
  horasSemanales: number
}

export interface ParametroDetalle {
  valor: number
  unidad: string
  vigenteDesde: string
  vigenteHasta: string
  fuente: string
  url: string
  consultadoEl: string
}

export interface AfcFondoSolidarioTope {
  mes: number
  pct: number
  minClp: number
  maxClp: number
}

export interface LaborParamsData {
  version: string
  vigenteDesde: string
  revisadoEl: string
  vigenteHasta: string
  fuentes: LaborSource[]
  ufReferenciaClp: number
  utmReferenciaClp: number
  ingresoMinimoMensualClp: number
  ingresoMinimoMenor18Mayor65Clp: number
  topeImponibleAfpSaludUf: number
  topeImponibleAfcUf: number
  topeIndemnizacionUf: number
  topeAniosServicio: number
  saludMinimaPct: number
  afpCotizacionObligatoriaPct: number
  sisEmpleadorPct: number
  mutualBasePct: number
  cotizacionEmpleadorReformaPct: number
  afcTrabajadorIndefinidoPct: number
  afcEmpleadorIndefinidoPct: number
  afcEmpleadorPlazoFijoPct: number
  gratificacionTopeImmFactor: number
  parametrosDetalle: Record<string, ParametroDetalle>
  afps: AfpParam[]
  tramosSiiUtm: SiiBracketParam[]
  jornadaLey21561: JornadaTramo[]
  afcPorcentajesIndefinido: number[]
  afcPorcentajesPlazoFijo: number[]
  afcFondoSolidarioTopes: AfcFondoSolidarioTope[]
  feriadosLegales2026: string[]
}

const data = rawParams as LaborParamsData

const MONTHS_ES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
]

function formatVigenciaLabel(isoDate: string): string {
  const [y, m] = isoDate.split("-").map(Number)
  if (!y || !m || m < 1 || m > 12) return isoDate
  const monthName = MONTHS_ES[m - 1]
  return `${monthName.charAt(0).toUpperCase()}${monthName.slice(1)} de ${y}`
}

export const LABOR_PARAMS = {
  ...data,
  /** Identificador de vigencia YYYY-MM. */
  vigencia: data.revisadoEl.slice(0, 7),
  vigenciaLabel: formatVigenciaLabel(data.revisadoEl),
  defaultUf: data.ufReferenciaClp,
  defaultUtm: data.utmReferenciaClp,
  imm: data.ingresoMinimoMensualClp,
  diasVacacionesAnuales: 15,
  afpObligatoriaRate: data.afpCotizacionObligatoriaPct / 100,
  saludMinimaRate: data.saludMinimaPct / 100,
  sisEmpleadorRate: data.sisEmpleadorPct / 100,
  mutualBaseRate: data.mutualBasePct / 100,
  reformaEmpleadorRate: data.cotizacionEmpleadorReformaPct / 100,
  afcIndefinidoTrabajadorRate: data.afcTrabajadorIndefinidoPct / 100,
  afcPlazoFijoTrabajadorRate: 0,
  afcEmpleadorIndefinidoRate: data.afcEmpleadorIndefinidoPct / 100,
  afcEmpleadorPlazoFijoRate: data.afcEmpleadorPlazoFijoPct / 100,
} as const

export function getUf(): number {
  return LABOR_PARAMS.ufReferenciaClp
}

export function getUtm(): number {
  return LABOR_PARAMS.utmReferenciaClp
}

export function getImm(): number {
  return LABOR_PARAMS.ingresoMinimoMensualClp
}

export function getImmMenor18Mayor65(): number {
  return LABOR_PARAMS.ingresoMinimoMenor18Mayor65Clp
}

export interface AfpOption {
  id: string
  name: string
  nombre: string
  /** Comision adicional sobre la renta imponible (decimal, ej. 0.0144 = 1,44%). */
  commissionRate: number
  comisionPct: number
}

export function getAfpList(): AfpOption[] {
  return LABOR_PARAMS.afps.map((afp) => ({
    id: afp.nombre.toLowerCase(),
    name: `AFP ${afp.nombre}`,
    nombre: afp.nombre,
    commissionRate: afp.comisionPct / 100,
    comisionPct: afp.comisionPct,
  }))
}

export interface TaxBracketUtm {
  /** Limite superior en UTM (Infinity para el ultimo tramo). */
  maxUtm: number
  /** Tasa marginal (decimal). */
  rate: number
  /** Cantidad a rebajar en UTM. */
  deductionUtm: number
  label: string
}

export function getSiiBrackets(): TaxBracketUtm[] {
  return LABOR_PARAMS.tramosSiiUtm.map((t, index, arr) => {
    const prevMax = index === 0 ? 0 : arr[index - 1].hastaUtm ?? 0
    const pctLabel = `${(t.factor * 100).toFixed(t.factor * 100 % 1 === 0 ? 0 : 1).replace(".", ",")}%`
    let label: string
    if (t.factor === 0 && t.hastaUtm !== null) {
      label = `Exento (hasta ${String(t.hastaUtm).replace(".", ",")} UTM)`
    } else if (t.hastaUtm === null) {
      label = `Más de ${String(prevMax).replace(".", ",")} UTM (${pctLabel})`
    } else {
      label = `${String(prevMax).replace(".", ",")} a ${String(t.hastaUtm).replace(".", ",")} UTM (${pctLabel})`
    }
    return {
      maxUtm: t.hastaUtm ?? Number.POSITIVE_INFINITY,
      rate: t.factor,
      deductionUtm: t.rebajaUtm,
      label,
    }
  })
}

function toIsoDateString(date: Date | string): string {
  if (typeof date === "string") {
    return date.slice(0, 10)
  }
  const y = date.getUTCFullYear()
  const m = String(date.getUTCMonth() + 1).padStart(2, "0")
  const d = String(date.getUTCDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

/**
 * Retorna la jornada semanal maxima legal (44, 42 o 40 horas) segun Ley 21.561
 * para la fecha indicada (por defecto, la fecha actual).
 */
export function getCurrentJornadaHours(date: Date | string = new Date()): number {
  const iso = toIsoDateString(date)
  for (const tramo of LABOR_PARAMS.jornadaLey21561) {
    const afterStart = iso >= tramo.desde
    const beforeEnd = tramo.hasta === null || iso <= tramo.hasta
    if (afterStart && beforeEnd) {
      return tramo.horasSemanales
    }
  }
  if (iso < LABOR_PARAMS.jornadaLey21561[0].desde) {
    return 45
  }
  return LABOR_PARAMS.jornadaLey21561[LABOR_PARAMS.jornadaLey21561.length - 1].horasSemanales
}
