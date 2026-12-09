import { z } from "zod"
import { acceptsMutation, privateJson } from "@/lib/account/server"
import { clientIp, consumePersistent } from "@/lib/ai/rate-limit"
import { requireTurnstile } from "@/lib/ai/turnstile"
import { getOfferById } from "@/lib/jobs/catalog"
import { plainText, slugifyCompany } from "@/lib/jobs/catalog-normalize"

const applySchema = z.object({
  offerId: z.string().trim().min(3).max(160),
  applicantName: z.string().trim().min(2, "Ingresa tu nombre completo.").max(140),
  applicantEmail: z.string().trim().email("Ingresa un correo válido.").max(160),
  applicantPhone: z.string().trim().max(40).optional().default(""),
  coverMessage: z.string().trim().max(2500).optional().default(""),
  cvPayload: z.record(z.string(), z.unknown()).optional().default({}),
  matchScore: z.number().int().min(0).max(100).nullable().optional(),
  consentAccepted: z.literal(true, {
    error: "Debes aceptar el envío de tus datos a la empresa para postular.",
  }),
  consentText: z.string().trim().min(20).max(600),
  website_hp: z.string().optional().default(""),
  turnstileToken: z.string().trim().max(4096).nullable().optional(),
})

function supabaseAdminConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  return url && key ? { url: url.replace(/\/+$/, ""), key } : null
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")
}

async function sendResendEmail(params: { to: string; subject: string; html: string; text: string }) {
  const apiKey = process.env.RESEND_API_KEY?.trim()
  const from = process.env.RESEND_FROM_EMAIL?.trim() || "MiApoyo <noreply@miapoyo.cl>"
  if (!apiKey) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`[miapoyo][direct-apply] Sin RESEND_API_KEY. Correo para ${params.to}: ${params.subject}`)
    }
    return false
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: params.subject,
        html: params.html,
        text: params.text,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    })
    return res.ok
  } catch {
    return false
  }
}

export async function POST(request: Request) {
  if (!acceptsMutation(request)) {
    return privateJson({ message: "Solicitud no permitida." }, 403)
  }

  const rawIp = clientIp(request)
  const limit = await consumePersistent("jobs", rawIp)
  if (!limit.ok) {
    return privateJson({ message: limit.message }, 429)
  }

  const parsed = applySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return privateJson({ message: parsed.error.issues[0]?.message ?? "Revisa los datos de postulación." }, 400)
  }

  const data = parsed.data
  if (data.website_hp.trim().length > 0) {
    return privateJson({ message: "Solicitud rechazada." }, 400)
  }

  const turnstileCheck = await requireTurnstile(data.turnstileToken ?? null, rawIp)
  if (!turnstileCheck.ok) {
    return privateJson({ message: turnstileCheck.error }, turnstileCheck.status)
  }

  const offer = await getOfferById(data.offerId)
  if (!offer || offer.availability !== "active") {
    return privateJson({ message: "Este aviso ya no está vigente para recibir postulaciones." }, 404)
  }

  const isDirectOffer = offer.source.id === "publicacion-directa" || offer.source.id === "miapoyo"
  if (!isDirectOffer || offer.applyMode === "external") {
    return privateJson({ message: "Este aviso recibe postulaciones directamente en su sitio de origen." }, 400)
  }

  const db = supabaseAdminConfig()
  if (!db) {
    return privateJson({ message: "El servicio de postulación directa no está configurado." }, 503)
  }

  const companyName = offer.company || "Empresa publicada en MiApoyo"
  const companySlug = offer.employerSlug ?? slugifyCompany(companyName) ?? "empresa"
  const applicantEmail = data.applicantEmail.toLowerCase()
  const applicantName = plainText(data.applicantName).slice(0, 140)

  const row = {
    offer_id: offer.id,
    company_slug: companySlug,
    company_name: companyName,
    applicant_name: applicantName,
    applicant_email: applicantEmail,
    applicant_phone: data.applicantPhone ? plainText(data.applicantPhone).slice(0, 40) : null,
    cover_message: data.coverMessage ? plainText(data.coverMessage).slice(0, 2500) : null,
    cv_payload: data.cvPayload ?? {},
    match_score: data.matchScore ?? null,
    consent_text: plainText(data.consentText).slice(0, 600),
    status: "recibida",
  }

  const headers = {
    apikey: db.key,
    Authorization: `Bearer ${db.key}`,
    "Content-Type": "application/json",
  }

  try {
    const insertRes = await fetch(`${db.url}/rest/v1/miapoyo_direct_applications`, {
      method: "POST",
      headers: { ...headers, Prefer: "return=representation" },
      body: JSON.stringify(row),
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    })

    if (!insertRes.ok) {
      return privateJson({ message: "No pudimos registrar tu postulación. Intenta nuevamente." }, 502)
    }

    // Registrar métrica de clic de postulación.
    await fetch(`${db.url}/rest/v1/rpc/increment_miapoyo_offer_metric`, {
      method: "POST",
      headers,
      body: JSON.stringify({ p_offer_id: offer.id, p_field: "apply_clicks" }),
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    }).catch(() => null)

    // Comprobante al postulante.
    await sendResendEmail({
      to: applicantEmail,
      subject: `Comprobante de postulación: ${offer.title} en ${companyName}`,
      html: `<p>Hola ${escapeHtml(applicantName)},</p><p>Tu postulación directa para <strong>${escapeHtml(offer.title)}</strong> en <strong>${escapeHtml(companyName)}</strong> fue enviada correctamente a través de MiApoyo.cl.</p>`,
      text: `Hola ${applicantName}, tu postulación para ${offer.title} en ${companyName} fue enviada correctamente a través de MiApoyo.cl.`,
    })

    // Notificar al empleador si tiene un contacto ATS o sesión registrada.
    const contactRes = await fetch(
      `${db.url}/rest/v1/miapoyo_employer_sessions?company_slug=eq.${encodeURIComponent(companySlug)}&select=email&order=created_at.desc&limit=1`,
      { headers, cache: "no-store", signal: AbortSignal.timeout(3000) },
    ).catch(() => null)

    if (contactRes && contactRes.ok) {
      const contacts = (await contactRes.json()) as { email: string }[]
      const employerEmail = contacts[0]?.email
      if (employerEmail) {
        await sendResendEmail({
          to: employerEmail,
          subject: `Nueva postulación directa para ${offer.title}`,
          html: `<p>Recibiste una nueva postulación directa de <strong>${escapeHtml(applicantName)}</strong> (${escapeHtml(applicantEmail)}) para <strong>${escapeHtml(offer.title)}</strong>. Puedes revisarla en tu <a href="https://miapoyo.cl/empresas/panel">Panel de empresas</a>.</p>`,
          text: `Recibiste una nueva postulación directa de ${applicantName} (${applicantEmail}) para ${offer.title}. Revísala en https://miapoyo.cl/empresas/panel`,
        })
      }
    }

    return privateJson(
      {
        ok: true,
        message: `Postulación enviada a ${companyName}. Enviamos un comprobante a ${applicantEmail}.`,
      },
      201,
    )
  } catch {
    return privateJson({ message: "Error de conexión al enviar tu postulación." }, 502)
  }
}
