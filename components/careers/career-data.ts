import "server-only"
import type { FaqItem } from "@/types"
import { cargos, getCargo, groupName, isPublishable, pricesMonthLabel, regions } from "@/lib/data/official"
import type { Cargo, Career } from "@/lib/data/schema"
import { employedFor, lowerFirst, salaryCells } from "@/lib/data/views"
import { formatCLP } from "@/lib/format"

// Lecturas y textos compartidos entre el hub de carreras y la ficha de cada carrera.

export const GROUP_CODES = ["1", "2", "3", "4", "5", "6", "7", "8", "9"]

export function careerCargos(career: Career): Cargo[] {
  return career.cargoSlugs.flatMap((s) => {
    const c = getCargo(s)
    return c ? [c] : []
  })
}

export interface CareerGroup {
  code: string
  name: string
  cargos: Cargo[]
}

/** Grupos CIUO de los cargos de una carrera, sin repetir, en el orden en que aparecen. */
export function careerGroups(cargoItems: Cargo[]): CareerGroup[] {
  const map = new Map<string, CareerGroup>()
  for (const c of cargoItems) {
    const code = c.dataGroup.code
    const g = map.get(code) ?? { code, name: groupName(code), cargos: [] }
    g.cargos.push(c)
    map.set(code, g)
  }
  return [...map.values()]
}

/** Año de referencia del dato de sueldo (ESI), para el title. */
export function salaryYear() {
  const s = salaryCells("total")
  return s ? s.estimate.provenance.referencePeriod.slice(0, 4) : null
}

function pricesMonth() {
  const s = salaryCells("total")
  return s ? pricesMonthLabel(s.estimate.pricesMonth) : null
}

/** Primer title que cabe en 50 caracteres (60 con « · MiApoyo»), del más completo al más corto. */
export function careerTitle(career: Career) {
  const y = salaryYear()
  const yr = y ? ` ${y}` : ""
  const options = [
    `Trabajar de ${career.name}: cargos y sueldos por región${yr}`,
    `Trabajar de ${career.name}: cargos y sueldos${yr}`,
    `Trabajar de ${career.name}: sueldos${yr}`,
    `${career.name}: cargos y sueldos${yr}`,
    `${career.name}: sueldos${yr}`,
    `${career.name}: sueldos`,
    career.name,
  ]
  const found = options.find((o) => o.length <= 50)
  if (found) return found
  return career.name.slice(0, 49).replace(/[ ,.:]+$/, "") + "…"
}

function groupFigure(group: CareerGroup) {
  const cells = salaryCells(group.code)
  if (!cells || cells.p50 === null) return null
  return { cells, p50: cells.p50 }
}

export function careerDescription(cargoItems: Cargo[]) {
  const first = careerGroups(cargoItems)[0]
  const fig = first ? groupFigure(first) : null
  const money = fig ? ` Mediana del grupo: ${formatCLP(fig.p50)} líquidos (INE).` : ""
  // Meta description ≤ 155: se prueban 3, 2 y 1 cargos, con y sin la frase final.
  for (const count of [3, 2, 1]) {
    const names = cargoItems.slice(0, count).map((c) => lowerFirst(c.name))
    const work = names.length ? `Sus titulados trabajan de ${names.join(", ")}.` : ""
    for (const tail of [" Sueldo por región y qué piden.", ""]) {
      const text = `${work}${money}${tail}`.trim()
      if (text.length <= 155) return text
    }
  }
  return `${cargoItems[0] ? `Sus titulados trabajan de ${lowerFirst(cargoItems[0].name)}.` : ""}`.slice(0, 155)
}

export function careerFaq(career: Career, cargoItems: Cargo[]): FaqItem[] {
  if (cargoItems.length === 0) return []
  const groups = careerGroups(cargoItems)
  const names = cargoItems.map((c) => c.name)
  const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} y ${names[names.length - 1]}` : names[0]
  const pay = groups.flatMap((g) => {
    const fig = groupFigure(g)
    if (!fig) return []
    const range = fig.cells.hasRange
      ? `, con un rango típico de ${formatCLP(fig.cells.p25!)} a ${formatCLP(fig.cells.p75!)}`
      : ""
    return [
      `En el grupo «${g.name}» (${g.cargos.map((c) => lowerFirst(c.name)).join(", ")}) la mediana nacional es ${formatCLP(fig.p50)}${range}.`,
    ]
  })
  const month = pricesMonth()
  const caveat = `Son sueldos líquidos mensuales del grupo ocupacional completo según la ESI del INE${month ? `, en pesos de ${month}` : ""}. No es el sueldo de los titulados de ${career.name}: el INE no publica el ingreso por carrera.`
  return [
    {
      question: `¿En qué trabaja un titulado de ${career.name}?`,
      answer: `En Chile, quienes estudian ${career.name} trabajan en cargos como ${list}. La correspondencia entre carrera y cargos es propia de MiApoyo y se explica en la metodología.`,
    },
    {
      question: `¿Cuánto gana un titulado de ${career.name}?`,
      answer: pay.length
        ? `${pay.join(" ")} ${caveat}`
        : `El INE no publica una cifra suficiente para los grupos de estos cargos. ${caveat}`,
    },
  ]
}

/**
 * Progresiones de cargo reales (de entrada a senior) dentro de una carrera.
 * Edición propia: solo se muestran si los dos cargos tienen mediana publicable.
 */
const CAREER_PATHS: Record<string, { from: string; to: string }> = {
  "contador-auditor": { from: "asistente-contable", to: "analista-contable" },
  "ingenieria-comercial": { from: "ejecutivo-comercial", to: "jefe-de-ventas" },
  "derecho": { from: "procurador-juridico", to: "abogado" },
  "ingenieria-en-computacion-e-informatica": { from: "soporte-informatico", to: "desarrollador-de-software" },
  "enfermeria": { from: "enfermero", to: "jefe-de-servicio-clinico" },
  "medicina": { from: "medico", to: "jefe-de-servicio-clinico" },
  "tecnico-en-enfermeria": { from: "asistente-de-cuidado-clinico", to: "tecnico-en-enfermeria" },
  "ingenieria-civil-industrial": { from: "supervisor-de-operaciones", to: "analista-de-control-de-gestion" },
}

export interface CareerPath {
  from: { cargo: Cargo; p50: number }
  to: { cargo: Cargo; p50: number }
}

export function careerPath(career: Career): CareerPath | null {
  const def = CAREER_PATHS[career.slug]
  if (!def || !career.cargoSlugs.includes(def.from) || !career.cargoSlugs.includes(def.to)) return null
  const from = getCargo(def.from)
  const to = getCargo(def.to)
  if (!from || !to) return null
  const a = salaryCells(from.dataGroup.code)?.p50
  const b = salaryCells(to.dataGroup.code)?.p50
  if (a == null || b == null) return null
  return { from: { cargo: from, p50: a }, to: { cargo: to, p50: b } }
}

/** Consejos de postulación por gran grupo. Texto propio, sin cifras. */
const GROUP_TIPS: Record<string, string> = {
  "1": "En cargos de jefatura cuentan los resultados de gestión. Escribe el tamaño del equipo, el presupuesto o la meta que manejaste, no la lista de funciones.",
  "2": "En cargos profesionales, abre el currículum con tu especialidad y las herramientas o normas que dominas, y suma un proyecto con su resultado.",
  "3": "En cargos técnicos y de nivel medio pesan las certificaciones y el sistema que manejas. Nombra el software o el procedimiento exacto.",
  "4": "En cargos de apoyo administrativo, la precisión se nota en el currículum: sin errores, con las herramientas de oficina que usas y los volúmenes que procesabas.",
  "5": "En servicios y ventas, pon la experiencia atendiendo público, los turnos que puedes cubrir y cualquier meta de venta que hayas cumplido.",
  "8": "En operación de máquinas y conducción, ordena licencias, cursos y años de experiencia por tipo de equipo.",
  "9": "En ocupaciones elementales, la disponibilidad horaria, la puntualidad y las referencias laborales ayudan más que un currículum largo.",
}

export function careerTips(groups: CareerGroup[]) {
  return groups.flatMap((g) => (GROUP_TIPS[g.code] ? [{ code: g.code, name: g.name, text: GROUP_TIPS[g.code] }] : []))
}

// Hub: grupos por región.

export interface GroupRow {
  code: string
  name: string
  employed: number | null
  p50: number | null
  cargos: { slug: string; name: string }[]
}

export interface RegionRanking {
  slug: string
  name: string
  byEmployed: GroupRow[]
  byPay: GroupRow[]
}

const TOP = 5

export function regionRankings(): RegionRanking[] {
  const list = [{ slug: "nacional", name: "Chile" }, ...regions.map((r) => ({ slug: r.slug, name: r.name }))]
  return list.map(({ slug, name }) => {
    const rows: GroupRow[] = GROUP_CODES.map((code) => {
      const e = employedFor(code, slug)
      return {
        code,
        name: groupName(code),
        employed: e && isPublishable(e.employed.quality) ? e.employed.value : null,
        p50: salaryCells(code, slug)?.p50 ?? null,
        cargos: cargos
          .filter((c) => c.dataGroup.code === code)
          .slice(0, 3)
          .map((c) => ({ slug: c.slug, name: c.name })),
      }
    })
    return {
      slug,
      name,
      byEmployed: rows
        .filter((r) => r.employed !== null)
        .sort((a, b) => b.employed! - a.employed!)
        .slice(0, TOP),
      byPay: rows
        .filter((r) => r.p50 !== null)
        .sort((a, b) => b.p50! - a.p50!)
        .slice(0, TOP),
    }
  })
}

/** Carreras agrupadas por el gran grupo de sus cargos. */
export function careersByGroup(careers: Career[]) {
  return GROUP_CODES.flatMap((code) => {
    const items = careers.flatMap((career) => {
      const cs = careerCargos(career).filter((c) => c.dataGroup.code === code)
      return cs.length ? [{ career, cargos: cs }] : []
    })
    return items.length ? [{ code, name: groupName(code), items }] : []
  })
}
