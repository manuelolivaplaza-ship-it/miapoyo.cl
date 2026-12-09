import crypto from "node:crypto"
import { NextResponse } from "next/server"
import { consumePersistent } from "@/lib/ai/rate-limit"
import { handleWhatsAppInbound, sendWhatsAppAlertMessage } from "@/lib/alerts/whatsapp"
import { createInboundDraft } from "@/lib/jobs/inbound-draft"
import { siteConfig } from "@/lib/site"

export async function GET(request: Request) {
  const url = new URL(request.url)
  const mode = url.searchParams.get("hub.mode")
  const token = url.searchParams.get("hub.verify_token")
  const challenge = url.searchParams.get("hub.challenge")
  const expected = process.env.WHATSAPP_VERIFY_TOKEN?.trim()

  if (mode === "subscribe" && expected && token === expected && challenge) {
    return new NextResponse(challenge, { status: 200, headers: { "Content-Type": "text/plain" } })
  }
  return NextResponse.json({ message: "Token inválido." }, { status: 403 })
}

function verifyHubSignature(rawBody: string, signatureHeader: string | null): boolean {
  const appSecret = process.env.WHATSAPP_APP_SECRET?.trim()
  if (!appSecret) return true
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) return false
  const expected = "sha256=" + crypto.createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex")
  const a = Buffer.from(signatureHeader)
  const b = Buffer.from(expected)
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

export async function POST(request: Request) {
  const rawBody = await request.text().catch(() => "")
  if (!verifyHubSignature(rawBody, request.headers.get("x-hub-signature-256"))) {
    return NextResponse.json({ message: "Firma inválida." }, { status: 403 })
  }

  let payload: Record<string, unknown> | null = null
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>
  } catch {
    return NextResponse.json({ ok: true })
  }

  const entries = Array.isArray(payload?.entry) ? (payload.entry as Array<Record<string, unknown>>) : []
  for (const entry of entries) {
    const changes = Array.isArray(entry.changes) ? (entry.changes as Array<Record<string, unknown>>) : []
    for (const ch of changes) {
      const value = (ch.value ?? {}) as Record<string, unknown>
      const messages = Array.isArray(value.messages) ? (value.messages as Array<Record<string, unknown>>) : []
      for (const msg of messages) {
        const from = String(msg.from ?? "").trim()
        const body = String((msg.text as { body?: string } | undefined)?.body ?? "").trim()
        if (!from || !body) continue

        const inbound = handleWhatsAppInbound({ from, text: body })
        if (inbound.optOut) {
          await sendWhatsAppAlertMessage({ to: inbound.phone, body: inbound.replyText })
          continue
        }

        const limit = await consumePersistent("employerPublish", `wa:${inbound.phone}`)
        if (!limit.ok) {
          await sendWhatsAppAlertMessage({
            to: inbound.phone,
            body: "Alcanzaste el límite diario de envíos por WhatsApp en MiApoyo.cl. Intenta mañana.",
          })
          continue
        }

        const draft = await createInboundDraft({
          channel: "whatsapp",
          sender: inbound.phone,
          rawText: body,
        })

        if (!draft.ok || !draft.token) {
          await sendWhatsAppAlertMessage({
            to: inbound.phone,
            body: `No pudimos crear el borrador en MiApoyo.cl: ${draft.reason ?? "revisa el texto enviado."}`,
          })
          continue
        }

        const confirmUrl = `${siteConfig.url}/empleos/confirmar-borrador?token=${encodeURIComponent(draft.token)}`
        await sendWhatsAppAlertMessage({
          to: inbound.phone,
          body: `Recibimos tu borrador "${draft.extracted?.title ?? "Vacante"}" en MiApoyo.cl. Revísalo y confírmalo aquí (enlace de un solo uso, válido 24 h): ${confirmUrl}`,
        })
      }
    }
  }

  return NextResponse.json({ ok: true })
}
