import { PUSH_ENABLED, unsubscribeSchema } from "@/lib/alerts/push"
import { removeSubscription } from "@/lib/alerts/push-server"

export async function POST(request: Request) {
  if (!PUSH_ENABLED) return Response.json({ error: "push-disabled" }, { status: 503 })
  const parsed = unsubscribeSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return Response.json({ error: "invalid-request" }, { status: 400 })
  removeSubscription(parsed.data.userId, parsed.data.deviceId)
  return Response.json({ ok: true })
}
