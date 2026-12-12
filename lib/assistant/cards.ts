import { z } from "zod"

// Tarjetas interactivas del chat. Viajan con el mensaje del asistente y se validan igual en el
// navegador y en el servidor. El texto del mensaje lleva siempre un resumen en markdown, así el
// modelo entiende el contexto en la conversación que sigue y el historial se lee sin la tarjeta.

export const TOOL_IDS = ["aviso", "sueldo", "carta", "entrevista", "empleos"] as const
export const toolIdSchema = z.enum(TOOL_IDS)
export type ToolId = z.infer<typeof toolIdSchema>

const amount = z.number().int().min(0).max(100_000_000).nullable()

export const salaryRangeSchema = z.object({
  cargo: z.string().max(140),
  cargoSlug: z.string().max(90),
  alcance: z.string().max(80),
  grupo: z.string().max(220),
  p10: amount,
  p25: amount,
  p50: amount,
  p75: amount,
  p90: amount,
  periodo: z.string().max(160),
  fuente: z.string().max(220),
  fuenteUrl: z.string().max(500),
  pagina: z.string().max(200),
})
export type SalaryRange = z.infer<typeof salaryRangeSchema>

export const requirementStates = ["cumple", "parcial", "falta", "sin_dato"] as const

export const offerAnalysisSchema = z.object({
  titulo: z.string().max(180),
  empresa: z.string().max(160),
  resumen: z.string().max(700),
  modalidad: z.string().max(60).nullable(),
  jornada: z.string().max(60).nullable(),
  sueldoOfrecido: amount,
  requisitos: z
    .array(
      z.object({
        texto: z.string().max(180),
        tipo: z.enum(["excluyente", "deseable"]),
        estado: z.enum(requirementStates),
        nota: z.string().max(260),
      }),
    )
    .max(12),
  fortalezas: z.array(z.string().max(240)).max(5),
  brechas: z.array(z.object({ tema: z.string().max(140), accion: z.string().max(280) })).max(5),
  alertas: z.array(z.string().max(260)).max(4),
  preguntas: z.array(z.string().max(260)).max(6),
  /** Calce calculado en el servidor desde los requisitos, no lo inventa el modelo. */
  puntaje: z.number().int().min(0).max(100).nullable(),
  sueldo: salaryRangeSchema.nullable(),
})
export type OfferAnalysis = z.infer<typeof offerAnalysisSchema>

export const salaryCheckSchema = z.object({
  monto: z.number().int().min(1).max(100_000_000),
  rango: salaryRangeSchema,
})
export type SalaryCheck = z.infer<typeof salaryCheckSchema>

/** Una oferta del catálogo elegida para la persona; se guarda como foto para que el chat guardado se lea igual después. */
export const bestOfferItemSchema = z.object({
  id: z.string().min(1).max(200),
  titulo: z.string().max(180),
  empresa: z.string().max(160),
  lugar: z.string().max(160),
  sueldo: z.string().max(160),
  /** Qué tan buena es la oferta para esta persona, de 0 a 100. */
  calce: z.number().int().min(0).max(100),
  motivo: z.string().max(240),
  tienes: z.array(z.string().max(70)).max(8),
  faltan: z.array(z.string().max(70)).max(8),
  habilidades: z.array(z.string().max(70)).max(16),
  cargoSlug: z.string().max(90).nullable(),
  fresca: z.boolean(),
})
export type BestOfferItem = z.infer<typeof bestOfferItemSchema>

export const bestOffersSchema = z.object({
  revisadas: z.number().int().min(0).max(100_000),
  items: z.array(bestOfferItemSchema).max(6),
})
export type BestOffers = z.infer<typeof bestOffersSchema>

/** Una oferta del catálogo encontrada por la búsqueda del chat (foto, para que el chat guardado se lea igual). */
export const jobResultSchema = z.object({
  id: z.string().min(1).max(200),
  titulo: z.string().max(180),
  empresa: z.string().max(160),
  lugar: z.string().max(160),
  sueldo: z.string().max(160),
  modalidad: z.string().max(40).nullable(),
  /** Fecha de publicación (AAAA-MM-DD). */
  publicado: z.string().max(40),
  nueva: z.boolean(),
  verificada: z.boolean(),
  sinExperiencia: z.boolean(),
  cargoSlug: z.string().max(90).nullable(),
  habilidades: z.array(z.string().max(70)).max(8),
})
export type JobResult = z.infer<typeof jobResultSchema>

export const jobSearchSchema = z.object({
  consulta: z.string().max(120),
  region: z.string().max(80).nullable(),
  modalidad: z.string().max(40).nullable(),
  sinExperiencia: z.boolean(),
  total: z.number().int().min(0).max(100_000),
  items: z.array(jobResultSchema).max(6),
  /** Ruta de /empleos con los mismos filtros, para ver todos los resultados. */
  verMas: z.string().max(400),
})
export type JobSearch = z.infer<typeof jobSearchSchema>

/** Nota chilena de 1,0 a 7,0 con un decimal. */
const nota = z.number().min(1).max(7)

/** Evaluación final del simulador de entrevista. La escribe el modelo leyendo la conversación. */
export const interviewReportSchema = z.object({
  cargo: z.string().max(140),
  nota,
  veredicto: z.string().max(160),
  resumen: z.string().max(700),
  respuestas: z
    .array(
      z.object({
        pregunta: z.string().max(320),
        nota,
        bien: z.string().max(320),
        mejorar: z.string().max(320),
      }),
    )
    .max(10),
  fortalezas: z.array(z.string().max(240)).max(4),
  reforzar: z.array(z.string().max(240)).max(4),
  siguientePaso: z.string().max(320),
})
export type InterviewReport = z.infer<typeof interviewReportSchema>

export const chatCardSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("herramienta"), tool: toolIdSchema }),
  z.object({ kind: z.literal("aviso"), data: offerAnalysisSchema }),
  z.object({ kind: z.literal("sueldo"), data: salaryCheckSchema }),
  z.object({ kind: z.literal("ofertas"), data: bestOffersSchema }),
  z.object({ kind: z.literal("empleos"), data: jobSearchSchema }),
  z.object({ kind: z.literal("evaluacion"), data: interviewReportSchema }),
])
export type ChatCard = z.infer<typeof chatCardSchema>

/** Posición de un monto dentro del rango del INE, en palabras simples. */
export function salaryVerdict(monto: number, r: Pick<SalaryRange, "p25" | "p50" | "p75">) {
  if (r.p50 === null) return { tone: "neutral" as const, label: "Sin mediana publicable para comparar" }
  if (r.p75 !== null && monto >= r.p75) return { tone: "alto" as const, label: "Sobre el 75% de las personas del grupo" }
  if (monto >= r.p50) return { tone: "medio-alto" as const, label: "Sobre la mediana del grupo" }
  if (r.p25 !== null && monto < r.p25) return { tone: "bajo" as const, label: "Bajo el 25% de las personas del grupo" }
  return { tone: "medio-bajo" as const, label: "Bajo la mediana del grupo" }
}

/**
 * Resumen en texto que acompaña a la tarjeta de empleos: así el modelo sabe de qué ofertas se habla después.
 * Cuando el texto del mensaje es exactamente este resumen, la pantalla muestra solo la tarjeta.
 */
export function jobSearchMarkdown(data: JobSearch): string {
  const filters = [data.region ?? "todo Chile", data.modalidad, data.sinExperiencia ? "sin experiencia" : null]
    .filter(Boolean)
    .join(", ")
  const what = data.consulta ? `«${data.consulta}»` : "ofertas"
  if (data.items.length === 0) {
    return `No encontré ofertas abiertas de ${what} (${filters}). Prueba con otro nombre del cargo, otra región o sin filtros. [Ver todas las ofertas](/empleos).`
  }
  const lines = data.items.map(
    (item, i) =>
      `${i + 1}. [${item.titulo}](/empleos/aviso/${encodeURIComponent(item.id)}) en ${item.empresa} · ${item.lugar}${item.modalidad ? ` · ${item.modalidad}` : ""} · ${item.sueldo}.`,
  )
  return [
    `Encontré ${data.total} ${data.total === 1 ? "oferta abierta" : "ofertas abiertas"} de ${what} (${filters}). Estas son las más relevantes:`,
    "",
    ...lines,
    "",
    `[Ver las ${data.total} en Empleos](${data.verMas})`,
  ].join("\n")
}
