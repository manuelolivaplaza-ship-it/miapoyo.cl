import { z } from "zod"
import { acceptsMutation, privateJson } from "@/lib/account/server"
import { getSupabaseAdminConfig } from "@/lib/empresas/store"

const metricSchema = z.object({
  offerId: z.string().trim().min(3).max(140),
  event: z.enum(["impressions", "views", "saves", "apply_clicks"]),
})

export async function POST(request: Request) {
  if (!acceptsMutation(request)) {
    return privateJson({ message: "Origen no permitido." }, 403)
  }
  const parsed = metricSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return privateJson({ ok: false }, 400)
  }

  const db = getSupabaseAdminConfig()
  if (db) {
    await fetch(`${db.url}/rest/v1/rpc/increment_miapoyo_offer_metric`, {
      method: "POST",
      headers: {
        apikey: db.key,
        Authorization: `Bearer ${db.key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        p_offer_id: parsed.data.offerId,
        p_field: parsed.data.event,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(2000),
    }).catch(() => undefined)
  }

  return privateJson({ ok: true })
}
