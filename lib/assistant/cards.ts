import { z } from "zod"

// Tarjetas interactivas del chat. Viajan con el mensaje del asistente y se validan igual en el
// navegador y en el servidor. El texto del mensaje lleva siempre un resumen en markdown, así el
// modelo entiende el contexto en la conversación que sigue y el historial se lee sin la tarjeta.

export const TOOL_IDS = ["aviso", "sueldo", "carta", "entrevista"] as const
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

export const chatCardSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("herramienta"), tool: toolIdSchema }),
  z.object({ kind: z.literal("aviso"), data: offerAnalysisSchema }),
  z.object({ kind: z.literal("sueldo"), data: salaryCheckSchema }),
  z.object({ kind: z.literal("ofertas"), data: bestOffersSchema }),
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
