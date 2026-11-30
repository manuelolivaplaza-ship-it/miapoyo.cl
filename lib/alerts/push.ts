import { z } from "zod"

// Web push: preparado y APAGADO. Con el flag apagado no se registra el service worker,
// no se pide permiso de notificaciones y no se envía nada.
// Para activarlo en el futuro: NEXT_PUBLIC_PUSH_ENABLED=true, claves VAPID (ver push-server.ts)
// y que el permiso se pida solo tras un clic explícito de la persona (`requestPushOptIn`).

export const PUSH_ENABLED = process.env.NEXT_PUBLIC_PUSH_ENABLED === "true"

/** Suscripción por usuario y dispositivo. */
export const pushSubscriptionSchema = z.object({
  userId: z.string().min(1).max(100),
  deviceId: z.string().min(1).max(100),
  endpoint: z.url().max(2000),
  keys: z.object({
    p256dh: z.string().min(1).max(500),
    auth: z.string().min(1).max(500),
  }),
})
export type PushSubscriptionInput = z.infer<typeof pushSubscriptionSchema>

export interface PushSubscriptionRecord extends PushSubscriptionInput {
  createdAt: string
}

export const unsubscribeSchema = z.object({
  userId: z.string().min(1).max(100),
  deviceId: z.string().min(1).max(100),
})

export interface PushNotificationPayload {
  title: string
  body: string
  /** Ruta interna que abre al tocar la notificación. */
  url: string
  tag: string
}

/** Plantilla de la notificación de coincidencias nuevas. Sin datos personales. */
export function buildAlertNotification(args: { alertName: string; count: number }): PushNotificationPayload {
  const { alertName, count } = args
  return {
    title: count === 1 ? "1 oferta nueva calza con tu alerta" : `${count} ofertas nuevas calzan con tu alerta`,
    body: alertName,
    url: "/panel",
    tag: "miapoyo-alerta",
  }
}

export type PushOptInResult = { ok: true } | { ok: false; reason: "disabled" | "unsupported" | "denied" | "no-key" | "error" }

/**
 * Pide permiso y suscribe. Solo debe llamarse desde el manejador de un clic.
 * Con el flag apagado sale de inmediato, antes de tocar Notification o serviceWorker.
 */
export async function requestPushOptIn(args: { userId: string; deviceId: string }): Promise<PushOptInResult> {
  if (!PUSH_ENABLED) return { ok: false, reason: "disabled" }
  if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("Notification" in window)) {
    return { ok: false, reason: "unsupported" }
  }
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  if (!publicKey) return { ok: false, reason: "no-key" }
  try {
    const permission = await Notification.requestPermission()
    if (permission !== "granted") return { ok: false, reason: "denied" }
    const registration = await navigator.serviceWorker.register("/sw.js")
    const sub = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    })
    const json = sub.toJSON()
    const res = await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...args, endpoint: json.endpoint, keys: json.keys }),
    })
    return res.ok ? { ok: true } : { ok: false, reason: "error" }
  } catch {
    return { ok: false, reason: "error" }
  }
}

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4)
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"))
  const out = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}
