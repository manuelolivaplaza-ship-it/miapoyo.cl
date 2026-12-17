import { z } from "zod"
import { acceptsMutation, privateJson } from "@/lib/account/server"
import { clientIp, consumePersistent } from "@/lib/ai/rate-limit"
import { requireTurnstile } from "@/lib/ai/turnstile"
import { sendTransactionalEmail } from "@/lib/email/resend"
import { signEmployerDigestUnsubscribe } from "@/lib/empresas/weekly-digest"
import { getOfferById } from "@/lib/jobs/catalog"
import { plainText, slugifyCompany } from "@/lib/jobs/catalog-normalize"
import { siteConfig } from "@/lib/site"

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
    await sendTransactionalEmail({
      to: applicantEmail,
      subject: `Comprobante de postulación: ${offer.title} en ${companyName}`,
      html: `<p>Hola ${escapeHtml(applicantName)},</p><p>Tu postulación directa para <strong>${escapeHtml(offer.title)}</strong> en <strong>${escapeHtml(companyName)}</strong> fue enviada correctamente a través de MiApoyo.cl.</p>`,
      text: `Hola ${applicantName}, tu postulación para ${offer.title} en ${companyName} fue enviada correctamente a través de MiApoyo.cl.`,
    })

    // Notificar al empleador: primero integrantes activos de la empresa (propietario/administrador/reclutador).
    let employerId: string | null = null
    const offerMetaRes = await fetch(
      `${db.url}/rest/v1/miapoyo_curated_offers?id=eq.${encodeURIComponent(offer.id)}&select=employer_id&limit=1`,
      { headers, cache: "no-store", signal: AbortSignal.timeout(3000) },
    ).catch(() => null)
    if (offerMetaRes?.ok) {
      const rows = (await offerMetaRes.json()) as { employer_id?: string | null }[]
      employerId = rows[0]?.employer_id ?? null
    }
    if (!employerId) {
      const empRes = await fetch(
        `${db.url}/rest/v1/miapoyo_employers?slug=eq.${encodeURIComponent(companySlug)}&select=id&limit=1`,
        { headers, cache: "no-store", signal: AbortSignal.timeout(3000) },
      ).catch(() => null)
      if (empRes?.ok) {
        const rows = (await empRes.json()) as { id?: string }[]
        employerId = rows[0]?.id ?? null
      }
    }

    let handledByMembers = false
    if (employerId) {
      const membersRes = await fetch(
        `${db.url}/rest/v1/miapoyo_employer_members?employer_id=eq.${encodeURIComponent(employerId)}&status=eq.active&role=in.(propietario,administrador,reclutador)&select=id,email,instant_application_email&limit=30`,
        { headers, cache: "no-store", signal: AbortSignal.timeout(3000) },
      ).catch(() => null)
      if (membersRes?.ok) {
        const members = (await membersRes.json()) as Array<{
          id: string
          email: string
          instant_application_email?: boolean | null
        }>
        if (Array.isArray(members) && members.length > 0) {
          handledByMembers = true
          const recipients = members.filter((m) => m.instant_application_email !== false && Boolean(m.email))
          await Promise.allSettled(
            recipients.map((member) => {
              const token = signEmployerDigestUnsubscribe(member.id)
              const unsubUrl = `${siteConfig.url}/api/empresas/alertas/baja?token=${encodeURIComponent(token)}&tipo=inmediata`
              return sendTransactionalEmail({
                to: member.email,
                subject: `Nueva postulación directa para ${offer.title}`,
                html: `<p>Recibiste una nueva postulación directa de <strong>${escapeHtml(applicantName)}</strong> (${escapeHtml(applicantEmail)}) para <strong>${escapeHtml(offer.title)}</strong>.</p><p>Puedes revisarla en tu <a href="${siteConfig.url}/empresas/panel?vista=postulantes">Panel de empresas</a>.</p><p style="margin-top:20px;font-size:12px;color:#666">¿Prefieres recibir solo un resumen? <a href="${unsubUrl}">Desactivar avisos inmediatos</a>.</p>`,
                text: `Recibiste una nueva postulación directa de ${applicantName} (${applicantEmail}) para ${offer.title}. Revísala en ${siteConfig.url}/empresas/panel?vista=postulantes\n\nPara desactivar avisos inmediatos: ${unsubUrl}`,
                headers: {
                  "List-Unsubscribe": `<${unsubUrl}>`,
                  "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
                },
              })
            }),
          )
        }
      }
    }

    // Respaldo heredado para avisos sin equipo registrado: sesión o conexión ATS verificada.
    if (!handledByMembers) {
      let fallbackEmail: string | null = null
      const contactRes = await fetch(
        `${db.url}/rest/v1/miapoyo_employer_sessions?company_slug=eq.${encodeURIComponent(companySlug)}&select=email&order=created_at.desc&limit=1`,
        { headers, cache: "no-store", signal: AbortSignal.timeout(3000) },
      ).catch(() => null)
      if (contactRes?.ok) {
        const contacts = (await contactRes.json()) as { email: string }[]
        fallbackEmail = contacts[0]?.email ?? null
      }
      if (!fallbackEmail) {
        const atsRes = await fetch(
          `${db.url}/rest/v1/miapoyo_ats_connections?company_slug=eq.${encodeURIComponent(companySlug)}&status=eq.verified&select=contact_email&order=created_at.desc&limit=1`,
          { headers, cache: "no-store", signal: AbortSignal.timeout(3000) },
        ).catch(() => null)
        if (atsRes?.ok) {
          const atsRows = (await atsRes.json()) as { contact_email?: string | null }[]
          fallbackEmail = atsRows[0]?.contact_email ?? null
        }
      }
      if (fallbackEmail) {
        await sendTransactionalEmail({
          to: fallbackEmail,
          subject: `Nueva postulación directa para ${offer.title}`,
          html: `<p>Recibiste una nueva postulación directa de <strong>${escapeHtml(applicantName)}</strong> (${escapeHtml(applicantEmail)}) para <strong>${escapeHtml(offer.title)}</strong>. Puedes revisarla en tu <a href="${siteConfig.url}/empresas/panel">Panel de empresas</a>.</p>`,
          text: `Recibiste una nueva postulación directa de ${applicantName} (${applicantEmail}) para ${offer.title}. Revísala en ${siteConfig.url}/empresas/panel`,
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
