import { PUSH_ENABLED, pushSubscriptionSchema } from "@/lib/alerts/push"
import { saveSubscription } from "@/lib/alerts/push-server"

export async function POST(request: Request) {
  if (!PUSH_ENABLED) return Response.json({ error: "push-disabled" }, { status: 503 })
  const parsed = pushSubscriptionSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return Response.json({ error: "invalid-subscription" }, { status: 400 })
  const result = await saveSubscription(parsed.data)
  return Response.json({ ok: true, persisted: result.persisted }, { status: 201 })
}
