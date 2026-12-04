import { z } from "zod"
import { PUSH_ENABLED, unsubscribeSchema } from "@/lib/alerts/push"
import { removeSubscription } from "@/lib/alerts/push-server"

const unsubscribeBodySchema = unsubscribeSchema.extend({
  endpoint: z.url().max(2000).optional(),
})

export async function POST(request: Request) {
  if (!PUSH_ENABLED) return Response.json({ error: "push-disabled" }, { status: 503 })
  const parsed = unsubscribeBodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return Response.json({ error: "invalid-request" }, { status: 400 })
  await removeSubscription(parsed.data.userId, parsed.data.deviceId, parsed.data.endpoint)
  return Response.json({ ok: true })
}
