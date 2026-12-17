import crypto from "node:crypto"
import { cookies } from "next/headers"
import { z } from "zod"
import { acceptsMutation, privateJson } from "@/lib/account/server"
import { clientIp, consumePersistent } from "@/lib/ai/rate-limit"
import { recordEmployerEvent } from "@/lib/empresas/events"
import {
  consumeEmployerMagicLinkToken,
  EMPLOYER_SESSION_COOKIE,
  signEmployerSessionToken,
} from "@/lib/jobs/ats-connections"
import { slugifyCompany } from "@/lib/jobs/catalog-normalize"
import { extractEmailDomain, isCorporateEmailDomain } from "@/lib/jobs/scam-filter"
import { siteConfig } from "@/lib/site"

const requestLinkSchema = z.object({
  email: z.string().trim().email("Ingresa un correo corporativo válido.").max(160),
})

const verifyTokenSchema = z.object({
  token: z.string().trim().min(10).max(200),
})

function supabaseAdminConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  return url && key ? { url: url.replace(/\/+$/, ""), key } : null
}

async function resolveVerifiedEmployer(
  db: { url: string; key: string },
  email: string,
): Promise<{ found: boolean; companySlug: string | null }> {
  const headers = {
    apikey: db.key,
    Authorization: `Bearer ${db.key}`,
    Accept: "application/json",
  }

  try {
    // 1. Integrante activo de una empresa registrada (dueño o invitado del equipo).
    const memberRes = await fetch(
      `${db.url}/rest/v1/miapoyo_employer_members?email=eq.${encodeURIComponent(email)}&status=eq.active&select=employer_id&limit=1`,
      { headers, cache: "no-store", signal: AbortSignal.timeout(4000) },
    )
    if (memberRes.ok) {
      const memberRows = (await memberRes.json()) as { employer_id: string }[]
      const employerId = Array.isArray(memberRows) ? memberRows[0]?.employer_id : undefined
      if (employerId) {
        const empRes = await fetch(
          `${db.url}/rest/v1/miapoyo_employers?id=eq.${encodeURIComponent(employerId)}&status=neq.suspended&select=slug&limit=1`,
          { headers, cache: "no-store", signal: AbortSignal.timeout(4000) },
        )
        const empRows = empRes.ok ? ((await empRes.json()) as { slug: string }[]) : []
        if (Array.isArray(empRows) && empRows[0]?.slug) return { found: true, companySlug: empRows[0].slug }
      }
    }

    // 2. Conexión ATS verificada con ese correo.
    const atsRes = await fetch(
      `${db.url}/rest/v1/miapoyo_ats_connections?contact_email=eq.${encodeURIComponent(email)}&status=in.(active,pending_verification)&verified_at=not.is.null&select=company_slug&limit=1`,
      { headers, cache: "no-store", signal: AbortSignal.timeout(4000) },
    )
    if (atsRes.ok) {
      const atsRows = (await atsRes.json()) as { company_slug: string }[]
      if (Array.isArray(atsRows) && atsRows[0]?.company_slug) {
        return { found: true, companySlug: atsRows[0].company_slug }
      }
    }

    // 3. Aviso verificado del mismo dominio, solo si el dominio es corporativo (un gmail no identifica a una empresa).
    const domain = extractEmailDomain(email)
    if (domain && isCorporateEmailDomain(domain)) {
      const offersRes = await fetch(
        `${db.url}/rest/v1/miapoyo_curated_offers?employer_email_domain=eq.${encodeURIComponent(domain)}&verified_at=not.is.null&select=company&limit=1`,
        { headers, cache: "no-store", signal: AbortSignal.timeout(4000) },
      )
      if (offersRes.ok) {
        const offerRows = (await offersRes.json()) as { company: string }[]
        if (Array.isArray(offerRows) && offerRows[0]?.company) {
          return { found: true, companySlug: slugifyCompany(offerRows[0].company) ?? null }
        }
      }
    }
  } catch {
    return { found: false, companySlug: null }
  }

  return { found: false, companySlug: null }
}

async function sendMagicLinkEmail(email: string, magicUrl: string): Promise<{ sent: boolean; previewUrl?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim()
  const from = process.env.RESEND_FROM_EMAIL?.trim() || "MiApoyo <noreply@miapoyo.cl>"

  if (!apiKey) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`[miapoyo][employer-panel] Sin RESEND_API_KEY. Magic link para ${email}: ${magicUrl}`)
      return { sent: false, previewUrl: magicUrl }
    }
    return { sent: false }
  }

  const safeUrl = magicUrl.replaceAll("&", "&amp;").replaceAll('"', "&quot;")
  const html = `
    <div style="font-family: system-ui, -apple-system, sans-serif; color: #121210; max-width: 560px; margin: 0 auto; padding: 24px;">
      <h1 style="font-size: 20px; margin: 0 0 12px;">Acceso al panel de empresas en MiApoyo.cl</h1>
      <p style="font-size: 14px; line-height: 1.6; color: #3f3f46; margin: 0 0 20px;">
        Usa el siguiente enlace de un solo uso para ingresar a tu panel de empleador (válido por 15 minutos):
      </p>
      <p style="margin: 0 0 24px;">
        <a href="${safeUrl}" style="display: inline-block; background: #121210; color: #ffffff; text-decoration: none; padding: 12px 22px; border-radius: 9999px; font-size: 14px; font-weight: 600;">
          Ingresar al panel de empresas
        </a>
      </p>
      <p style="font-size: 12px; line-height: 1.5; color: #71717a; margin: 0;">
        Si no solicitaste este acceso, puedes ignorar este correo.
      </p>
    </div>
  `.trim()

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [email],
        subject: "Enlace de acceso al panel de empresas | MiApoyo.cl",
        html,
        text: `Ingresa al panel de empresas de MiApoyo.cl usando este enlace (válido por 15 minutos): ${magicUrl}`,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    })
    return { sent: res.ok }
  } catch {
    return { sent: false }
  }
}

export async function POST(request: Request) {
  if (!acceptsMutation(request)) {
    return privateJson({ message: "Solicitud no permitida." }, 403)
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) {
    return privateJson({ message: "Cuerpo JSON inválido." }, 400)
  }

  // Intercambio explícito de token mágico por cookie de sesión.
  if (typeof body.token === "string") {
    const parsedToken = verifyTokenSchema.safeParse(body)
    if (!parsedToken.success) {
      return privateJson({ message: "Token de acceso inválido." }, 400)
    }
    const result = await consumeEmployerMagicLinkToken(parsedToken.data.token)
    if (!result.ok || !result.email) {
      return privateJson({ message: result.error ?? "Enlace inválido o vencido." }, 401)
    }
    const signed = signEmployerSessionToken({
      email: result.email,
      companySlug: result.companySlug ?? null,
    })
    const jar = await cookies()
    jar.set(EMPLOYER_SESSION_COOKIE, signed, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 7 * 86_400,
    })

    const db = supabaseAdminConfig()
    let employerId: string | null = null
    if (db) {
      try {
        const headers = { apikey: db.key, Authorization: `Bearer ${db.key}`, Accept: "application/json" }
        const memberRes = await fetch(
          `${db.url}/rest/v1/miapoyo_employer_members?email=eq.${encodeURIComponent(result.email.toLowerCase())}&status=eq.active&select=employer_id&limit=1`,
          { headers, cache: "no-store", signal: AbortSignal.timeout(2500) },
        )
        const rows = memberRes.ok ? ((await memberRes.json()) as Array<{ employer_id: string }>) : []
        employerId = rows[0]?.employer_id ?? null
      } catch {
        employerId = null
      }
    }
    await recordEmployerEvent({ employerId, eventName: "employer_email_confirmed" })

    return privateJson({ ok: true, email: result.email, companySlug: result.companySlug ?? null })
  }

  const ip = clientIp(request)
  const limit = await consumePersistent("jobStatus", ip)
  if (!limit.ok) {
    return privateJson({ message: limit.message }, 429)
  }

  const parsed = requestLinkSchema.safeParse(body)
  if (!parsed.success) {
    return privateJson({ message: parsed.error.issues[0]?.message ?? "Correo inválido." }, 400)
  }

  const email = parsed.data.email.toLowerCase()
  const db = supabaseAdminConfig()
  if (!db) {
    return privateJson({ message: "El servicio de acceso para empresas no está configurado." }, 503)
  }

  const verified = await resolveVerifiedEmployer(db, email)
  if (!verified.found) {
    return privateJson(
      {
        message:
          "No encontramos una empresa asociada a ese correo. Si es tu primera vez, registra tu empresa: toma un minuto.",
        code: "not_found",
      },
      404,
    )
  }

  const rawToken = crypto.randomBytes(32).toString("base64url")
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex")
  const expiresAt = new Date(Date.now() + 15 * 60_000).toISOString()

  try {
    const insertRes = await fetch(`${db.url}/rest/v1/miapoyo_employer_sessions`, {
      method: "POST",
      headers: {
        apikey: db.key,
        Authorization: `Bearer ${db.key}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        email,
        company_slug: verified.companySlug,
        token_hash: tokenHash,
        expires_at: expiresAt,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    })

    if (!insertRes.ok) {
      return privateJson({ message: "No pudimos generar el enlace de acceso." }, 502)
    }

    const origin = new URL(request.url).origin || siteConfig.url
    const magicUrl = `${origin}/empresas/panel?token=${encodeURIComponent(rawToken)}`
    const mail = await sendMagicLinkEmail(email, magicUrl)

    return privateJson({
      ok: true,
      emailSent: mail.sent,
      previewUrl: mail.previewUrl,
      message: mail.sent
        ? `Enviamos un enlace de acceso a ${email} (vigente por 15 minutos).`
        : "Enlace de acceso generado. Revisa la consola de desarrollo o usa el enlace de vista previa.",
    })
  } catch {
    return privateJson({ message: "Error de conexión al generar el enlace mágico." }, 502)
  }
}

export async function DELETE(request: Request) {
  if (!acceptsMutation(request)) {
    return privateJson({ message: "Solicitud no permitida." }, 403)
  }
  const jar = await cookies()
  jar.delete(EMPLOYER_SESSION_COOKIE)
  return privateJson({ ok: true })
}
