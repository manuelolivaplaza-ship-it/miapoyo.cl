import { z } from "zod"
import { acceptsMutation, privateJson } from "@/lib/account/server"
import { clientIp, consumePersistent } from "@/lib/ai/rate-limit"
import { requireTurnstile } from "@/lib/ai/turnstile"
import { sendTransactionalEmail } from "@/lib/email/resend"
import { recordAuditLog } from "@/lib/empresas/audit"
import { registerOrClaimEmployer } from "@/lib/empresas/store"
import { httpsUrl } from "@/lib/jobs/catalog-model"
import { siteConfig } from "@/lib/site"

const registerSchema = z.object({
  name: z.string().trim().min(2, "Ingresa el nombre de la empresa.").max(160),
  rut: z.string().trim().min(7, "Ingresa el RUT de la empresa.").max(20),
  website: z.string().trim().max(300).optional(),
  email: z.string().trim().email("Ingresa un correo corporativo válido.").max(160),
  fullName: z.string().trim().min(2).max(120).optional(),
  claimSlug: z.string().trim().max(120).optional(),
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
  const verifyUrl = `${origin}/empresas/panel?token=${encodeURIComponent(res.verificationToken)}`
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
    metadata: { needsManualReview: res.needsManualReview },
  })

  return privateJson(
    {
      ok: true,
      employerId: res.employerId,
      slug: res.slug,
      needsManualReview: res.needsManualReview,
      emailSent: mail.sent,
      ...(process.env.NODE_ENV !== "production" && !mail.sent ? { previewUrl: verifyUrl } : {}),
      message: res.message,
    },
    201,
  )
}
