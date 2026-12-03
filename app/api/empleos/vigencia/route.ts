import { z } from "zod"
import { clientIp, consumePersistent } from "@/lib/ai/rate-limit"
import { jobicyIdPattern } from "@/lib/jobs/catalog-model"
import { checkJobicyAvailability } from "@/lib/jobs/connectors"

const idsSchema = z.array(z.string().regex(jobicyIdPattern)).min(1).max(100)
const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" }

export async function GET(request: Request) {
  const ids = idsSchema.safeParse((new URL(request.url).searchParams.get("ids") ?? "").split(","))
  if (!ids.success) return Response.json({ message: "Selecciona hasta 100 avisos de Jobicy." }, { status: 400, headers })
  const limit = await consumePersistent("jobStatus", clientIp(request))
  if (!limit.ok) return Response.json({ message: limit.message }, {
    status: 429, headers: { ...headers, "Retry-After": String(limit.retryAfterSeconds) },
  })
  try {
    return Response.json({ states: await checkJobicyAvailability(ids.data) }, { headers })
  } catch {
    return Response.json({ message: "No pudimos confirmar la vigencia. Intenta más tarde." }, { status: 503, headers })
  }
}
