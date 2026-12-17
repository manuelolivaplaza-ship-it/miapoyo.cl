import { z } from "zod"
import { acceptsMutation, privateJson } from "@/lib/account/server"
import { clientIp, consumePersistent } from "@/lib/ai/rate-limit"
import { requireTurnstile } from "@/lib/ai/turnstile"
import { sendTransactionalEmail } from "@/lib/email/resend"
import { recordAuditLog } from "@/lib/empresas/audit"
import { recordEmployerEvent } from "@/lib/empresas/events"
import { registerOrClaimEmployer } from "@/lib/empresas/store"
import { httpsUrl } from "@/lib/jobs/catalog-model"
import { siteConfig } from "@/lib/site"

const registerSchema = z.object({
  name: z.string().trim().min(1, "Ingresa el nombre de la empresa.").max(160),
  rut: z.string().trim().min(1, "Ingresa el RUT de la empresa.").max(20),
  website: z.string().trim().max(300).optional(),
  email: z.string().trim().email("Ingresa un correo válido.").max(160),
  fullName: z.string().trim().min(2).max(120).optional(),
  claimSlug: z.string().trim().max(120).optional(),
  detectedAtsProvider: z.string().trim().max(60).optional(),
  detectedAtsSlug: z.string().trim().max(120).optional(),
  termsAccepted: z.literal(true, { error: "Debes aceptar los términos para empleadores." }),
  website_hp: z.string().optional().default(""),
  startedAt: z.number().finite().optional(),
  turnstileToken: z.string().trim().max(4096).nullable().optional(),
})

export async function POST(request: Request) {
  if (!acceptsMutation(request)) {
    return privateJson({ message: "Origen no permitido." }, 403)
  }

  const rawIp = clientIp(request)
  const ipLimit = await consumePersistent("employerPublish", rawIp)
  if (!ipLimit.ok) {
    return privateJson({ message: ipLimit.message }, 429)
  }

  const parsed = registerSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return privateJson({ message: parsed.error.issues[0]?.message ?? "Revisa los datos ingresados." }, 400)
  }

  const data = parsed.data
  if (data.website_hp.trim().length > 0) {
    return privateJson({ message: "Solicitud rechazada." }, 400)
  }
  const nowMs = Date.now()
  if (typeof data.startedAt === "number" && (nowMs - data.startedAt < 2500 || data.startedAt > nowMs + 60_000)) {
    return privateJson({ message: "Tómate unos segundos para revisar los términos antes de enviar." }, 400)
  }
  if (data.website && !httpsUrl(data.website)) {
    return privateJson({ message: "El sitio web debe comenzar con https://." }, 400)
  }

  const turnstile = await requireTurnstile(data.turnstileToken ?? null, rawIp)
  if (!turnstile.ok) {
    return privateJson({ message: turnstile.error }, turnstile.status)
  }

  const res = await registerOrClaimEmployer({
    name: data.name,
    rut: data.rut,
    website: data.website,
    email: data.email,
    fullName: data.fullName,
    claimSlug: data.claimSlug,
  })

  if (!res.ok || !res.verificationToken) {
    return privateJson({ ok: false, message: res.message }, 400)
  }

  const origin = new URL(request.url).origin || siteConfig.url
  const panelUrl = new URL("/empresas/panel", origin)
  panelUrl.searchParams.set("token", res.verificationToken)
  panelUrl.searchParams.set("vista", "publicar")
  panelUrl.searchParams.set("nuevo", "1")
  if (data.detectedAtsProvider && data.detectedAtsSlug) {
    panelUrl.searchParams.set("ats", data.detectedAtsProvider)
    panelUrl.searchParams.set("atsSlug", data.detectedAtsSlug)
  }
  const verifyUrl = panelUrl.toString()
  const mail = await sendTransactionalEmail({
    to: data.email.toLowerCase(),
    subject: `Confirma tu empresa en MiApoyo.cl · ${data.name}`,
    text: `Confirma tu acceso al panel de empresas de ${data.name} abriendo este enlace: ${verifyUrl}`,
    html: `<p>Recibimos el registro de <strong>${data.name}</strong> en MiApoyo.cl.</p><p><a href="${verifyUrl}">Confirmar correo e ingresar al panel</a></p>`,
  })

  await recordAuditLog({
    employerId: res.employerId,
    actorEmail: data.email,
    action: data.claimSlug ? "employer.claim" : "employer.register",
    targetType: "employer",
    targetId: res.employerId,
    ip: rawIp,
    metadata: {
      rule: res.verificationRule ?? null,
      reason: res.verificationReason ?? null,
      status: res.status ?? null,
      mode: res.verifiedMode ?? null,
    },
  })

  if (res.status === "verified") {
    await recordAuditLog({
      employerId: res.employerId,
      actorEmail: data.email,
      action: "employer.auto_verified",
      targetType: "employer",
      targetId: res.employerId,
      ip: rawIp,
      metadata: { rule: res.verificationRule ?? null },
    })
  }

  await recordEmployerEvent({
    employerId: res.employerId,
    eventName: data.claimSlug ? "employer_claim_submit" : "employer_signup_submit",
    mode: res.verifiedMode ?? "manual",
    metadata: {
      status: res.status ?? "pending_review",
      rule: res.verificationRule ?? null,
    },
  })

  if (res.status === "verified") {
    await recordEmployerEvent({
      employerId: res.employerId,
      eventName: "employer_verified",
      mode: "auto",
      metadata: { rule: res.verificationRule ?? null },
    })
  }

  return privateJson(
    {
      ok: true,
      employerId: res.employerId,
      slug: res.slug,
      status: res.status,
      verificationReason: res.verificationReason,
      verificationRule: res.verificationRule,
      verifiedMode: res.verifiedMode,
      needsManualReview: res.needsManualReview,
      emailSent: mail.sent,
      ...(process.env.NODE_ENV !== "production" && !mail.sent ? { previewUrl: verifyUrl } : {}),
      message: res.message,
    },
    201,
  )
}
