import "server-only"

export interface TransactionalEmailInput {
  to: string | string[]
  subject: string
  html: string
  text: string
  headers?: Record<string, string>
}

export interface TransactionalEmailResult {
  sent: boolean
  reason?: "not-configured" | "provider-error" | "network-error"
}

export function getEmailProviderConfig(): { apiKey: string; from: string } | null {
  const apiKey = (process.env.EMAIL_API_KEY || process.env.RESEND_API_KEY)?.trim()
  if (!apiKey) return null
  const from = (process.env.EMAIL_FROM || process.env.RESEND_FROM_EMAIL)?.trim() || "MiApoyo <noreply@miapoyo.cl>"
  return { apiKey, from }
}

export async function sendTransactionalEmail(input: TransactionalEmailInput): Promise<TransactionalEmailResult> {
  const cfg = getEmailProviderConfig()
  if (!cfg) {
    return { sent: false, reason: "not-configured" }
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: cfg.from,
        to: Array.isArray(input.to) ? input.to : [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
        ...(input.headers ? { headers: input.headers } : {}),
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    })

    if (!res.ok) {
      const detail = await res.text().catch(() => "")
      console.error(`[miapoyo][email] Error Resend (${res.status}): ${detail.slice(0, 200)}`)
      return { sent: false, reason: "provider-error" }
    }

    return { sent: true }
  } catch (err) {
    console.error("[miapoyo][email] Fallo de red al enviar correo:", err)
    return { sent: false, reason: "network-error" }
  }
}
