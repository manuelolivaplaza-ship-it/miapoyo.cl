import "server-only"

export interface WhatsAppConfig {
  token: string
  phoneId: string
  apiVersion: string
}

export interface WhatsAppSendResult {
  sent: boolean
  reason?: "not-configured" | "invalid-phone" | "network-error" | "provider-error"
  messageId?: string
}

export function getWhatsAppConfig(): WhatsAppConfig | null {
  const token = process.env.WHATSAPP_TOKEN?.trim()
  const phoneId = process.env.WHATSAPP_PHONE_ID?.trim()
  if (!token || !phoneId) return null
  const apiVersion = process.env.WHATSAPP_API_VERSION?.trim() || "v21.0"
  return { token, phoneId, apiVersion }
}

export function isWhatsAppConfigured(): boolean {
  return getWhatsAppConfig() !== null
}

export function normalizeWhatsAppNumber(raw: string): string {
  const digits = raw.replace(/\D/g, "")
  if (digits.startsWith("569") && digits.length === 11) return digits
  if (digits.startsWith("9") && digits.length === 9) return `56${digits}`
  return digits
}

export function isWhatsAppOptOutMessage(text: string): boolean {
  return text.trim().toUpperCase() === "SALIR"
}

export function handleWhatsAppInbound(payload: { from: string; text: string }) {
  const phone = normalizeWhatsAppNumber(payload.from)
  if (isWhatsAppOptOutMessage(payload.text)) {
    return {
      optOut: true as const,
      phone,
      replyText: "Listo. Dimos de baja tus alertas por WhatsApp en MiApoyo.cl.",
    }
  }
  return {
    optOut: false as const,
    phone,
  }
}

export async function sendWhatsAppAlertMessage(input: {
  to: string
  body: string
}): Promise<WhatsAppSendResult> {
  const config = getWhatsAppConfig()
  if (!config) {
    return { sent: false, reason: "not-configured" }
  }

  const to = normalizeWhatsAppNumber(input.to)
  if (to.length < 8) {
    return { sent: false, reason: "invalid-phone" }
  }

  const footer = "Responde SALIR para dejar de recibir alertas."
  const body = input.body.includes("SALIR") ? input.body : `${input.body}\n\n${footer}`

  try {
    const res = await fetch(
      `https://graph.facebook.com/${config.apiVersion}/${encodeURIComponent(config.phoneId)}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to,
          type: "text",
          text: {
            preview_url: false,
            body: body.slice(0, 4096),
          },
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      },
    )

    if (!res.ok) {
      const detail = await res.text().catch(() => "")
      console.error(`[miapoyo][whatsapp] Error Meta Graph (${res.status}): ${detail.slice(0, 200)}`)
      return { sent: false, reason: "provider-error" }
    }

    const data = (await res.json().catch(() => null)) as { messages?: Array<{ id?: string }> } | null
    return { sent: true, messageId: data?.messages?.[0]?.id }
  } catch (err) {
    console.error("[miapoyo][whatsapp] Fallo de red al enviar mensaje:", err)
    return { sent: false, reason: "network-error" }
  }
}
