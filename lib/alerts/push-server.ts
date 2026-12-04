import "server-only"
import { createClient } from "@supabase/supabase-js"
import { PUSH_ENABLED, type PushNotificationPayload, type PushSubscriptionInput, type PushSubscriptionRecord } from "./push"

// Lado servidor del push. Claves VAPID por entorno: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT
// (por ejemplo "mailto:contacto@miapoyo.cl"). El cliente usa el mismo valor público en NEXT_PUBLIC_VAPID_PUBLIC_KEY.

export function getVapidConfig() {
  const publicKey = process.env.VAPID_PUBLIC_KEY
  const privateKey = process.env.VAPID_PRIVATE_KEY
  const subject = process.env.VAPID_SUBJECT
  if (!publicKey || !privateKey || !subject) return null
  return { publicKey, privateKey, subject }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const isUuid = (value: string) => UUID_RE.test(value)

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !key) return null
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

// Respaldo en memoria solo para desarrollo sin Supabase configurado.
const memorySubscriptions = new Map<string, PushSubscriptionRecord>()
const keyOf = (userId: string, deviceId: string) => `${userId}:${deviceId}`

export async function saveSubscription(input: PushSubscriptionInput): Promise<{ persisted: "supabase" | "memory" }> {
  const record: PushSubscriptionRecord = { ...input, createdAt: new Date().toISOString() }
  memorySubscriptions.set(keyOf(input.userId, input.deviceId), record)

  const admin = getAdminClient()
  if (!admin) return { persisted: "memory" }

  const { error } = await admin.from("miapoyo_push_subscriptions").upsert(
    {
      user_id: isUuid(input.userId) ? input.userId : null,
      endpoint: input.endpoint,
      p256dh: input.keys.p256dh,
      auth: input.keys.auth,
    },
    { onConflict: "endpoint" },
  )

  if (error) {
    console.error("[miapoyo][push] Error guardando suscripcion en Supabase:", error.message)
    return { persisted: "memory" }
  }
  return { persisted: "supabase" }
}

export async function removeSubscription(userId: string, deviceId: string, endpoint?: string): Promise<boolean> {
  const removedMemory = memorySubscriptions.delete(keyOf(userId, deviceId))

  const admin = getAdminClient()
  if (!admin) return removedMemory

  if (endpoint) {
    const { error } = await admin.from("miapoyo_push_subscriptions").delete().eq("endpoint", endpoint)
    if (!error) return true
  }

  if (isUuid(userId)) {
    const { error } = await admin.from("miapoyo_push_subscriptions").delete().eq("user_id", userId)
    if (!error) return true
  }

  return removedMemory
}

export async function listSubscriptions(userId: string): Promise<PushSubscriptionRecord[]> {
  const admin = getAdminClient()
  if (admin && isUuid(userId)) {
    const { data, error } = await admin
      .from("miapoyo_push_subscriptions")
      .select("user_id, endpoint, p256dh, auth, created_at")
      .eq("user_id", userId)
      .limit(20)
    if (!error && data) {
      return data.map((row) => ({
        userId: String(row.user_id ?? userId),
        deviceId: "web",
        endpoint: String(row.endpoint),
        keys: { p256dh: String(row.p256dh), auth: String(row.auth) },
        createdAt: String(row.created_at),
      }))
    }
  }
  return [...memorySubscriptions.values()].filter((s) => s.userId === userId)
}

/** No envía nada mientras el flag esté apagado. */
export async function sendPush(sub: PushSubscriptionRecord, payload: PushNotificationPayload): Promise<boolean> {
  if (!PUSH_ENABLED || !getVapidConfig()) return false
  void sub
  void payload
  return false
}
