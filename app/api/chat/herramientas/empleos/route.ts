import { z } from "zod"
import { acceptsMutation, privateJson } from "@/lib/account/server"
import { extractIpPrefix } from "@/lib/ai/guest-identity"
import { CHAT_MODALITIES, jobSearchMarkdown, searchJobsForChat } from "@/lib/assistant/job-search"

// Busca ofertas del catálogo de MiApoyo desde el chat. No usa IA: funciona con o sin cuenta.

const body = z.object({
  consulta: z.string().trim().max(120).default(""),
  region: z.string().trim().max(80).nullable().optional(),
  modalidad: z.enum(CHAT_MODALITIES).nullable().optional(),
  sinExperiencia: z.boolean().optional(),
})

// Límite liviano por conexión, en memoria: la búsqueda es barata pero no debe usarse para raspar el catálogo.
const hits = new Map<string, { count: number; reset: number }>()
const WINDOW_MS = 60_000
const MAX_PER_WINDOW = 30

function allowed(key: string) {
  const now = Date.now()
  const entry = hits.get(key)
  if (!entry || entry.reset < now) {
    if (hits.size > 5000) hits.clear()
    hits.set(key, { count: 1, reset: now + WINDOW_MS })
    return true
  }
  entry.count += 1
  return entry.count <= MAX_PER_WINDOW
}

function reply(value: unknown, status = 200) {
  return Response.json(value, { status, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } })
}

export async function POST(request: Request) {
  if (!acceptsMutation(request)) return privateJson({ message: "Solicitud no permitida." }, 403)
  if (!allowed(extractIpPrefix(request))) {
    return reply({ message: "Hiciste muchas búsquedas seguidas. Espera un minuto e intenta de nuevo." }, 429)
  }
  const parsed = body.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return reply({ message: "No pude leer la búsqueda. Revisa los filtros." }, 400)
  const { consulta, region, modalidad, sinExperiencia } = parsed.data
  if (!consulta && !region && !modalidad && !sinExperiencia) {
    return reply({ message: "Escribe un cargo o elige al menos un filtro." }, 400)
  }
  try {
    const data = await searchJobsForChat({ consulta, region, modalidad, sinExperiencia })
    return reply({ card: { kind: "empleos", data }, content: jobSearchMarkdown(data) })
  } catch {
    return reply({ message: "No pude revisar las ofertas en este momento. Intenta de nuevo en unos segundos." }, 502)
  }
}
