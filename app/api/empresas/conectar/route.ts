import crypto from "node:crypto"
import { z } from "zod"
import { acceptsMutation, privateJson } from "@/lib/account/server"
import { clientIp, consumePersistent } from "@/lib/ai/rate-limit"
import { requireTurnstile } from "@/lib/ai/turnstile"
import { recordAuditLog } from "@/lib/empresas/audit"
import { recordEmployerEvent } from "@/lib/empresas/events"
import { getEmployerSession, resolveEmployerContext } from "@/lib/empresas/store"
import {
  ATS_AUTHORIZATION_VERSION,
  atsProviderSchema,
  createAtsConnection,
  previewAtsOffers,
  retireMatchingPublicSources,
  sanitizePortalSlug,
  verifyAtsConnectionToken,
} from "@/lib/jobs/ats-connections"
import { extractEmailDomain, isCorporateEmailDomain, validateChileanRut } from "@/lib/jobs/scam-filter"
import { siteConfig } from "@/lib/site"

const previewSchema = z.object({
  action: z.literal("preview").optional(),
  provider: atsProviderSchema,
  portalSlugOrToken: z.string().trim().min(2).max(80),
  apiKey: z.string().trim().max(300).optional(),
})

const authenticatedConnectSchema = z.object({
  action: z.literal("connect").optional(),
  provider: atsProviderSchema,
  portalSlugOrToken: z.string().trim().min(2, "Ingresa el identificador de tu ATS.").max(80),
  apiKey: z.string().trim().max(300).optional(),
  authorizationAccepted: z.literal(true, {
    error: "Debes aceptar la autorización expresa para conectar el ATS.",
  }),
  website_hp: z.string().optional().default(""),
})

const connectSchema = z.object({
  action: z.literal("connect").optional(),
  companyName: z.string().trim().min(2, "Ingresa el nombre de tu empresa.").max(160),
  companyRut: z.string().trim().min(7, "Ingresa el RUT de la empresa.").max(20),
  contactName: z.string().trim().min(2, "Ingresa el nombre de quien autoriza.").max(140),
  contactRole: z.string().trim().min(2, "Ingresa el cargo de quien autoriza.").max(140),
  contactEmail: z.string().trim().email("Ingresa un correo corporativo válido.").max(160),
  provider: atsProviderSchema,
  portalSlugOrToken: z.string().trim().min(2, "Ingresa el identificador de tu ATS.").max(80),
  apiKey: z.string().trim().max(300).optional(),
  authorizationAccepted: z.literal(true, {
    error: "Debes aceptar la autorización expresa para conectar el ATS.",
  }),
  website_hp: z.string().optional().default(""),
  startedAt: z.number().finite().optional(),
  turnstileToken: z.string().trim().max(4096).nullable().optional(),
})

function ipPrefix64(ip: string): string {
  const clean = ip.trim()
  if (!clean.includes(":")) return clean
  const parts = clean.split(":").filter(Boolean)
  if (parts.length <= 4) return clean
  return `${parts.slice(0, 4).join(":")}::/64`
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")
}

async function sendAtsVerificationEmail(params: {
  email: string
  companyName: string
  provider: string
  verifyUrl: string
}): Promise<{ sent: boolean; previewUrl?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim()
  const from = process.env.RESEND_FROM_EMAIL?.trim() || "MiApoyo <noreply@miapoyo.cl>"

  if (!apiKey) {
    if (process.env.NODE_ENV !== "production") {
      console.info(
        `[miapoyo][ats-connect] Sin RESEND_API_KEY. Enlace de verificación para ${params.email} (${params.companyName} / ${params.provider}): ${params.verifyUrl}`,
      )
      return { sent: false, previewUrl: params.verifyUrl }
    }
    return { sent: false }
  }

  const html = `
    <div style="font-family: system-ui, -apple-system, sans-serif; color: #121210; max-width: 560px; margin: 0 auto; padding: 24px;">
      <h1 style="font-size: 20px; margin: 0 0 12px;">Confirma la conexión ATS de ${escapeHtml(params.companyName)}</h1>
      <p style="font-size: 14px; line-height: 1.6; color: #3f3f46; margin: 0 0 16px;">
        Recibimos tu autorización (versión ${ATS_AUTHORIZATION_VERSION}) para sincronizar vacantes públicas desde <strong>${escapeHtml(params.provider)}</strong> en MiApoyo.cl.
      </p>
      <p style="margin: 0 0 24px;">
        <a href="${escapeHtml(params.verifyUrl)}" style="display: inline-block; background: #121210; color: #ffffff; text-decoration: none; padding: 12px 22px; border-radius: 9999px; font-size: 14px; font-weight: 600;">
          Confirmar correo y activar conexión ATS
        </a>
      </p>
      <p style="font-size: 12px; line-height: 1.5; color: #71717a; margin: 0;">
        Este enlace vence en 24 horas. Si no solicitaste esta conexión, ignora este correo.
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
        to: [params.email],
        subject: `Confirma la conexión ATS de ${params.companyName} en MiApoyo.cl`,
        html,
        text: `Confirma la conexión ATS de ${params.companyName} (${params.provider}) abriendo este enlace (vigente 24h): ${params.verifyUrl}`,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    })
    return { sent: res.ok }
  } catch {
    return { sent: false }
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url)
  const token = url.searchParams.get("token")
  if (token) {
    const result = await verifyAtsConnectionToken(token)
    return privateJson(result, result.ok ? 200 : 400)
  }

  const action = url.searchParams.get("action")
  if (action === "preview") {
    const parsed = previewSchema.safeParse({
      action: "preview",
      provider: url.searchParams.get("provider"),
      portalSlugOrToken: url.searchParams.get("portalSlugOrToken"),
    })
    if (!parsed.success) {
      return privateJson({ ok: false, error: "Parámetros de previsualización inválidos." }, 400)
    }
    const preview = await previewAtsOffers(parsed.data.provider, parsed.data.portalSlugOrToken, {
      apiKey: parsed.data.apiKey,
    })
    return privateJson(preview, preview.ok ? 200 : 400)
  }

  return privateJson({ message: "Usa POST o ?action=preview / ?token=..." }, 400)
}

export async function POST(request: Request) {
  if (!acceptsMutation(request)) {
    return privateJson({ message: "Solicitud no permitida." }, 403)
  }

  const url = new URL(request.url)
  const queryAction = url.searchParams.get("action")
  const rawBody = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!rawBody) {
    return privateJson({ message: "Cuerpo JSON inválido." }, 400)
  }

  const action = queryAction ?? (typeof rawBody.action === "string" ? rawBody.action : "connect")
  const rawIp = clientIp(request)
  const ipBucketKey = ipPrefix64(rawIp)

  if (action === "preview") {
    const limit = await consumePersistent("jobStatus", ipBucketKey)
    if (!limit.ok) {
      return privateJson({ message: limit.message }, 429)
    }
    const parsed = previewSchema.safeParse(rawBody)
    if (!parsed.success) {
      return privateJson({ ok: false, error: "Selecciona un ATS e ingresa un identificador válido." }, 400)
    }
    const preview = await previewAtsOffers(parsed.data.provider, parsed.data.portalSlugOrToken, {
      apiKey: parsed.data.apiKey,
    })
    return privateJson(preview, preview.ok ? 200 : 400)
  }

  const ipLimit = await consumePersistent("employerPublish", ipBucketKey)
  if (!ipLimit.ok) {
    return privateJson({ message: ipLimit.message }, 429)
  }

  const session = await getEmployerSession()
  const employerCtx = session ? await resolveEmployerContext(session) : null
  const activeEmployer = employerCtx?.activeEmployer ?? null
  const isVerifiedSession =
    activeEmployer !== null &&
    (activeEmployer.status === "verified" || activeEmployer.status === "trusted")

  if (isVerifiedSession && activeEmployer) {
    const authParsed = authenticatedConnectSchema.safeParse(rawBody)
    if (!authParsed.success) {
      return privateJson(
        { message: authParsed.error.issues[0]?.message ?? "Revisa los campos del formulario ATS." },
        400,
      )
    }

    const authData = authParsed.data
    if (authData.website_hp.trim().length > 0) {
      return privateJson({ message: "Solicitud rechazada por verificación de seguridad." }, 400)
    }

    const slug = sanitizePortalSlug(authData.portalSlugOrToken)
    if (!slug) {
      return privateJson(
        { message: "El identificador del portal ATS solo puede contener letras, números, guiones o guiones bajos." },
        400,
      )
    }

    const preview = await previewAtsOffers(authData.provider, slug, { apiKey: authData.apiKey })
    if (!preview.ok) {
      return privateJson({ message: preview.error ?? "No pudimos validar el tablero público del ATS." }, 400)
    }

    const normalizedEmail = session!.email.trim().toLowerCase()
    const created = await createAtsConnection({
      employerId: activeEmployer.id,
      companyName: activeEmployer.name,
      companyRut: activeEmployer.rut,
      contactName: employerCtx?.activeMember?.full_name || normalizedEmail.split("@")[0] || "Equipo de selección",
      contactRole: employerCtx?.activeMember?.role || "propietario",
      contactEmail: normalizedEmail,
      provider: authData.provider,
      portalSlugOrToken: slug,
      apiKey: authData.apiKey,
      ipPrefix: ipBucketKey,
      autoActivate: true,
    })

    if (!created.ok) {
      return privateJson({ message: created.error ?? "No pudimos activar la conexión ATS." }, 502)
    }

    await Promise.all([
      retireMatchingPublicSources({
        provider: authData.provider,
        portalSlug: slug,
        companyDomain: activeEmployer.primary_domain,
      }),
      recordAuditLog({
        employerId: activeEmployer.id,
        actorEmail: normalizedEmail,
        action: "ats_connect",
        targetType: "ats_connection",
        targetId: created.id ?? slug,
        ip: rawIp,
        result: "ok",
        metadata: { provider: authData.provider, slug, autoActivated: true },
      }),
      recordEmployerEvent({
        employerId: activeEmployer.id,
        eventName: "employer_ats_connect_done",
        source: authData.provider,
      }),
    ])

    return privateJson(
      {
        ok: true,
        id: created.id,
        status: "active",
        autoActivated: true,
        totalOffersDetected: preview.totalFound,
        message: `Conexión ATS activada para ${activeEmployer.name} (${preview.totalFound} vacantes detectadas).`,
      },
      201,
    )
  }

  const parsed = connectSchema.safeParse(rawBody)
  if (!parsed.success) {
    return privateJson({ message: parsed.error.issues[0]?.message ?? "Revisa los campos del formulario." }, 400)
  }

  const data = parsed.data
  if (data.website_hp.trim().length > 0) {
    return privateJson({ message: "Solicitud rechazada por verificación de seguridad." }, 400)
  }

  const nowMs = Date.now()
  if (typeof data.startedAt === "number" && (nowMs - data.startedAt < 3000 || data.startedAt > nowMs + 60_000)) {
    return privateJson({ message: "Tómate unos segundos para revisar la autorización antes de enviar." }, 400)
  }

  const turnstileCheck = await requireTurnstile(data.turnstileToken ?? null, rawIp)
  if (!turnstileCheck.ok) {
    return privateJson({ message: turnstileCheck.error }, turnstileCheck.status)
  }

  const rutCheck = validateChileanRut(data.companyRut)
  if (!rutCheck.valid) {
    return privateJson({ message: "El RUT de la empresa no es válido (revisa el dígito verificador)." }, 400)
  }

  const normalizedEmail = data.contactEmail.toLowerCase()
  const emailDomain = extractEmailDomain(normalizedEmail)
  if (!isCorporateEmailDomain(emailDomain)) {
    return privateJson(
      { message: "Usa un correo corporativo de tu empresa (no correos gratuitos como Gmail, Hotmail o Yahoo)." },
      400,
    )
  }

  const slug = sanitizePortalSlug(data.portalSlugOrToken)
  if (!slug) {
    return privateJson(
      { message: "El identificador del portal ATS solo puede contener letras, números, guiones o guiones bajos." },
      400,
    )
  }

  const emailHash = crypto.createHash("sha256").update(normalizedEmail).digest("hex").slice(0, 24)
  const emailLimit = await consumePersistent("employerPublish", `ats:${emailHash}`)
  if (!emailLimit.ok) {
    return privateJson({ message: emailLimit.message }, 429)
  }

  const preview = await previewAtsOffers(data.provider, slug, { apiKey: data.apiKey })
  if (!preview.ok) {
    return privateJson({ message: preview.error ?? "No pudimos validar el tablero público del ATS." }, 400)
  }

  const created = await createAtsConnection({
    companyName: data.companyName,
    companyRut: rutCheck.formatted,
    contactName: data.contactName,
    contactRole: data.contactRole,
    contactEmail: normalizedEmail,
    provider: data.provider,
    portalSlugOrToken: slug,
    apiKey: data.apiKey,
    ipPrefix: ipBucketKey,
  })

  if (!created.ok || !created.verificationToken) {
    return privateJson({ message: created.error ?? "No pudimos crear la conexión ATS." }, 502)
  }

  const origin = new URL(request.url).origin || siteConfig.url
  const verifyUrl = `${origin}/empresas/conectar?token=${encodeURIComponent(created.verificationToken)}`
  const mail = await sendAtsVerificationEmail({
    email: normalizedEmail,
    companyName: data.companyName,
    provider: data.provider,
    verifyUrl,
  })

  return privateJson(
    {
      ok: true,
      id: created.id,
      emailSent: mail.sent,
      previewUrl: mail.previewUrl,
      totalOffersDetected: preview.totalFound,
      message: mail.sent
        ? `Solicitud registrada (${preview.totalFound} vacantes detectadas). Enviamos un enlace de confirmación a ${normalizedEmail} para activar la conexión.`
        : `Solicitud registrada (${preview.totalFound} vacantes detectadas). Confirma el enlace de verificación para activar la conexión.`,
    },
    201,
  )
}
