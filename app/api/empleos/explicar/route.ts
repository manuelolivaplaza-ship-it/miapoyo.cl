import { z } from "zod"

const incoming = z.object({
  consent: z.literal(true),
  reasons: z.array(z.string().trim().min(1).max(360)).min(2).max(6),
})

function response(value: unknown, status = 200) {
  return Response.json(value, { status, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } })
}

// Priorización determinista instantánea (0 tokens de IA): prioriza coincidencias concretas y brechas obligatorias.
function scoreReason(reason: string, index: number) {
  const lower = reason.toLowerCase()
  if (lower.startsWith("calza en")) return 100 - index
  if (lower.includes("pide ") && lower.includes("faltan")) return 90 - index
  if (lower.startsWith("por revisar")) return 75 - index
  if (lower.includes("también menciona")) return 60 - index
  return 40 - index
}

export async function POST(request: Request) {
  const raw = await request.text().catch(() => "")
  if (raw.length > 3000) return response({ message: "La explicación es demasiado larga." }, 413)
  const parsed = incoming.safeParse(await Promise.resolve().then(() => JSON.parse(raw)).catch(() => null))
  if (!parsed.success) return response({ message: "Revisa las razones del calce." }, 400)
  const indices = parsed.data.reasons
    .map((reason, index) => ({ index, weight: scoreReason(reason, index) }))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 2)
    .map(({ index }) => index)
  return response({ indices })
}
