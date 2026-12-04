import "server-only"
import { createHmac, timingSafeEqual } from "node:crypto"

function unsubscribeSecret(): string {
  return (
    process.env.ALERT_UNSUBSCRIBE_SECRET?.trim() ||
    process.env.CRON_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    "miapoyo-local-unsubscribe"
  )
}

export function signAlertUnsubscribe(alertId: string): string {
  return createHmac("sha256", unsubscribeSecret()).update(`baja:${alertId}`).digest("hex")
}

export function verifyAlertUnsubscribe(alertId: string, sig: string): boolean {
  const expected = signAlertUnsubscribe(alertId)
  const a = Buffer.from(sig)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

export interface AlertEmailConfig {
  provider: "resend"
  from: string
  apiKey: string
}

export interface AlertConfirmationEmailInput {
  email: string
  confirmUrl: string
  unsubscribeUrl: string
  summary: string
}

export interface AlertDigestOffer {
  id: string
  title: string
  company: string
  locationLabel: string
  score: number
  reasons: string[]
  salaryLabel?: string
  url: string
}

export interface AlertDigestEmailInput {
  email: string
  offers: AlertDigestOffer[]
  unsubscribeUrl: string
  manageUrl?: string
}

export interface AlertEmailSendResult {
  sent: boolean
  reason?: "not-configured" | "unsupported-provider" | "empty-offers" | "network-error" | "provider-error"
  previewUrl?: string
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")
}

export function getAlertEmailConfig(): AlertEmailConfig | null {
  const providerRaw = (process.env.EMAIL_PROVIDER?.trim() || "resend").toLowerCase()
  if (providerRaw !== "resend") return null
  const apiKey = process.env.EMAIL_API_KEY?.trim() || process.env.RESEND_API_KEY?.trim()
  if (!apiKey) return null
  const from =
    process.env.EMAIL_FROM?.trim() ||
    process.env.RESEND_FROM_EMAIL?.trim() ||
    "MiApoyo <alertas@miapoyo.cl>"
  return { provider: "resend", from, apiKey }
}

export function isAlertEmailConfigured(): boolean {
  return getAlertEmailConfig() !== null
}

async function sendViaResend(
  config: AlertEmailConfig,
  payload: {
    to: string
    subject: string
    html: string
    text: string
    unsubscribeUrl: string
  },
): Promise<AlertEmailSendResult> {
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: config.from,
        to: [payload.to],
        subject: payload.subject,
        html: payload.html,
        text: payload.text,
        headers: {
          "List-Unsubscribe": `<${payload.unsubscribeUrl}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    })

    if (!res.ok) {
      const detail = await res.text().catch(() => "")
      console.error(`[miapoyo][alert-email] Error del proveedor (${res.status}): ${detail.slice(0, 200)}`)
      return { sent: false, reason: "provider-error" }
    }
    return { sent: true }
  } catch (err) {
    console.error("[miapoyo][alert-email] Fallo de red al enviar correo:", err)
    return { sent: false, reason: "network-error" }
  }
}

export async function sendAlertConfirmationEmail(
  input: AlertConfirmationEmailInput,
): Promise<AlertEmailSendResult> {
  const config = getAlertEmailConfig()
  if (!config) {
    if (process.env.NODE_ENV !== "production") {
      console.info(
        `[miapoyo][alert-email] Sin configuracion de correo. Confirmacion para ${input.email}: ${input.confirmUrl}`,
      )
      return { sent: false, reason: "not-configured", previewUrl: input.confirmUrl }
    }
    return { sent: false, reason: "not-configured" }
  }

  const safeSummary = escapeHtml(input.summary)
  const safeConfirmUrl = escapeHtml(input.confirmUrl)
  const safeUnsubscribeUrl = escapeHtml(input.unsubscribeUrl)

  const html = `
    <div style="font-family: system-ui, -apple-system, sans-serif; color: #121210; max-width: 560px; margin: 0 auto; padding: 24px;">
      <h1 style="font-size: 20px; margin: 0 0 12px;">Confirma tu alerta de empleo en MiApoyo.cl</h1>
      <p style="font-size: 14px; line-height: 1.6; color: #3f3f46; margin: 0 0 12px;">
        Recibimos tu solicitud para recibir avisos compatibles con tu busqueda:
      </p>
      <p style="font-size: 14px; line-height: 1.5; color: #121210; background: #f4f4f5; padding: 12px 14px; border-radius: 10px; margin: 0 0 20px;">
        ${safeSummary}
      </p>
      <p style="margin: 0 0 24px;">
        <a href="${safeConfirmUrl}" style="display: inline-block; background: #121210; color: #ffffff; text-decoration: none; padding: 12px 22px; border-radius: 9999px; font-size: 14px; font-weight: 600;">
          Confirmar alerta de empleo
        </a>
      </p>
      <p style="font-size: 12px; line-height: 1.5; color: #71717a; margin: 0 0 8px;">
        Si no solicitaste esta alerta, puedes ignorar este correo o darte de baja en un clic:
      </p>
      <p style="font-size: 12px; line-height: 1.5; color: #71717a; margin: 0;">
        <a href="${safeUnsubscribeUrl}" style="color: #52525b; text-decoration: underline;">Dar de baja esta alerta</a>
      </p>
    </div>
  `.trim()

  const text = [
    "Confirma tu alerta de empleo en MiApoyo.cl",
    "",
    `Criterios: ${input.summary}`,
    "",
    "Abre este enlace para activar tu alerta:",
    input.confirmUrl,
    "",
    "Si no solicitaste esta alerta, puedes darte de baja en un clic:",
    input.unsubscribeUrl,
  ].join("\n")

  return sendViaResend(config, {
    to: input.email,
    subject: "Confirma tu alerta de empleo en MiApoyo.cl",
    html,
    text,
    unsubscribeUrl: input.unsubscribeUrl,
  })
}

export async function sendAlertDigestEmail(
  input: AlertDigestEmailInput,
): Promise<AlertEmailSendResult> {
  const topOffers = input.offers.filter((o) => o.score >= 70).slice(0, 5)
  if (!topOffers.length) {
    return { sent: false, reason: "empty-offers" }
  }

  const config = getAlertEmailConfig()
  if (!config) {
    if (process.env.NODE_ENV !== "production") {
      console.info(
        `[miapoyo][alert-email] Sin configuracion de correo. Resumen (${topOffers.length} ofertas) para ${input.email}`,
      )
    }
    return { sent: false, reason: "not-configured" }
  }

  const safeUnsubscribeUrl = escapeHtml(input.unsubscribeUrl)
  const safeManageUrl = escapeHtml(input.manageUrl || "https://miapoyo.cl/alertas")

  const offersHtml = topOffers
    .map((offer) => {
      const reasonsHtml = offer.reasons.length
        ? `<p style="font-size: 13px; color: #3f3f46; margin: 6px 0 0;">${escapeHtml(offer.reasons.join(" "))}</p>`
        : ""
      const salaryHtml = offer.salaryLabel
        ? `<p style="font-size: 13px; color: #18181b; font-weight: 500; margin: 6px 0 0;">${escapeHtml(offer.salaryLabel)}</p>`
        : ""
      return `
        <div style="border: 1px solid #e4e4e7; border-radius: 12px; padding: 14px 16px; margin: 0 0 12px;">
          <div style="font-size: 12px; color: #52525b; margin: 0 0 4px;">
            Compatibilidad: <strong>${offer.score}%</strong> · ${escapeHtml(offer.company)} · ${escapeHtml(offer.locationLabel)}
          </div>
          <a href="${escapeHtml(offer.url)}" style="font-size: 15px; font-weight: 600; color: #121210; text-decoration: underline;">
            ${escapeHtml(offer.title)}
          </a>
          ${salaryHtml}
          ${reasonsHtml}
        </div>
      `.trim()
    })
    .join("\n")

  const html = `
    <div style="font-family: system-ui, -apple-system, sans-serif; color: #121210; max-width: 580px; margin: 0 auto; padding: 24px;">
      <h1 style="font-size: 20px; margin: 0 0 8px;">Ofertas compatibles con tu perfil</h1>
      <p style="font-size: 14px; line-height: 1.5; color: #3f3f46; margin: 0 0 18px;">
        Seleccionamos hasta 5 avisos recientes con compatibilidad alta (70% o mas) segun tus criterios. Ordenados por calce y fecha, sin avisos pagados.
      </p>
      ${offersHtml}
      <hr style="border: 0; border-top: 1px solid #e4e4e7; margin: 22px 0 14px;" />
      <p style="font-size: 12px; line-height: 1.6; color: #71717a; margin: 0;">
        <a href="${safeManageUrl}" style="color: #52525b; text-decoration: underline;">Administrar alertas</a>
        ·
        <a href="${safeUnsubscribeUrl}" style="color: #52525b; text-decoration: underline;">Dar de baja en un clic</a>
      </p>
    </div>
  `.trim()

  const text = [
    "Ofertas compatibles con tu perfil en MiApoyo.cl",
    "",
    ...topOffers.flatMap((o, idx) => [
      `${idx + 1}. ${o.title} (${o.company}, ${o.locationLabel}) - Calce ${o.score}%`,
      ...(o.salaryLabel ? [`   ${o.salaryLabel}`] : []),
      ...(o.reasons.length ? [`   ${o.reasons.join(" ")}`] : []),
      `   Ver aviso: ${o.url}`,
      "",
    ]),
    `Administrar alertas: ${input.manageUrl || "https://miapoyo.cl/alertas"}`,
    `Dar de baja en un clic: ${input.unsubscribeUrl}`,
  ].join("\n")

  const subject =
    topOffers.length === 1
      ? `1 oferta nueva compatible con tu alerta (${topOffers[0].title})`
      : `${topOffers.length} ofertas nuevas compatibles con tu alerta`

  return sendViaResend(config, {
    to: input.email,
    subject,
    html,
    text,
    unsubscribeUrl: input.unsubscribeUrl,
  })
}
