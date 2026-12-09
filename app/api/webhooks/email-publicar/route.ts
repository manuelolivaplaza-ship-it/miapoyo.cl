import crypto from "node:crypto"
import { NextResponse } from "next/server"
import { z } from "zod"
import { consumePersistent } from "@/lib/ai/rate-limit"
import { sendTransactionalEmail } from "@/lib/email/resend"
import { createInboundDraft } from "@/lib/jobs/inbound-draft"
import { siteConfig } from "@/lib/site"

const emailWebhookSchema = z.object({
  from: z.string().trim().email().max(180),
  to: z.string().trim().max(180).optional(),
  subject: z.string().trim().max(200).optional(),
  text: z.string().trim().min(10).max(6000),
})

function isAuthorizedWebhook(request: Request): boolean {
  const expected = process.env.INBOUND_EMAIL_WEBHOOK_SECRET?.trim()
  const header = request.headers.get("x-webhook-secret")?.trim() || request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim()
  if (!expected || !header) return false
  const a = Buffer.from(header)
  const b = Buffer.from(expected)
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

export async function POST(request: Request) {
  if (!isAuthorizedWebhook(request)) {
    return NextResponse.json({ message: "No autorizado." }, { status: 401 })
  }

  const parsed = emailWebhookSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ message: "Payload inválido." }, { status: 400 })
  }

  const sender = parsed.data.from.toLowerCase()
  const limit = await consumePersistent("employerPublish", `mail:${sender}`)
  if (!limit.ok) {
    return NextResponse.json({ message: limit.message }, { status: 429 })
  }

  const combinedText = [parsed.data.subject, parsed.data.text].filter(Boolean).join("\n")
  const draft = await createInboundDraft({
    channel: "email",
    sender,
    rawText: combinedText,
  })

  if (!draft.ok || !draft.token) {
    await sendTransactionalEmail({
      to: sender,
      subject: "No pudimos procesar tu borrador de empleo · MiApoyo.cl",
      text: `No pudimos crear el borrador: ${draft.reason ?? "revisa el contenido del aviso."}`,
      html: `<p>No pudimos crear el borrador en MiApoyo.cl: <strong>${draft.reason ?? "revisa el contenido del aviso."}</strong></p>`,
    })
    return NextResponse.json({ ok: false, reason: draft.reason }, { status: 400 })
  }

  const confirmUrl = `${siteConfig.url}/empleos/confirmar-borrador?token=${encodeURIComponent(draft.token)}`
  await sendTransactionalEmail({
    to: sender,
    subject: `Confirma tu borrador de empleo: ${draft.extracted?.title ?? "Vacante"} · MiApoyo.cl`,
    text: `Recibimos tu borrador en MiApoyo.cl. Revísalo y confírmalo en este enlace (válido 24 horas): ${confirmUrl}`,
    html: `<p>Recibimos tu borrador en MiApoyo.cl para <strong>${draft.extracted?.title ?? "tu vacante"}</strong>.</p><p><a href="${confirmUrl}">Revisar y confirmar borrador</a></p>`,
  })

  return NextResponse.json({ ok: true })
}
