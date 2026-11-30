import "server-only"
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

// TODO: reemplazar por base de datos cuando existan cuentas. En memoria se pierde al reiniciar
// y no se comparte entre instancias.
const subscriptions = new Map<string, PushSubscriptionRecord>()
const keyOf = (userId: string, deviceId: string) => `${userId}:${deviceId}`

export function saveSubscription(input: PushSubscriptionInput) {
  subscriptions.set(keyOf(input.userId, input.deviceId), { ...input, createdAt: new Date().toISOString() })
}

export function removeSubscription(userId: string, deviceId: string) {
  return subscriptions.delete(keyOf(userId, deviceId))
}

export function listSubscriptions(userId: string) {
  return [...subscriptions.values()].filter((s) => s.userId === userId)
}

/** No envía nada mientras el flag esté apagado. */
export async function sendPush(sub: PushSubscriptionRecord, payload: PushNotificationPayload): Promise<boolean> {
  if (!PUSH_ENABLED || !getVapidConfig()) return false
  void sub
  void payload
  // TODO: firmar con VAPID y enviar (librería web-push) cuando se active el flag.
  return false
}
