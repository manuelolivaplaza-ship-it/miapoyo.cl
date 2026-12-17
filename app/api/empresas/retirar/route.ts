import crypto from "node:crypto"
import dns from "node:dns/promises"
import { revalidatePath, revalidateTag } from "next/cache"
import { z } from "zod"
import { clearCatalogCache } from "@/lib/jobs/catalog"
import { canonicalOfferUrl } from "@/lib/jobs/catalog-normalize"
import { extractEmailDomain, isCorporateEmailDomain } from "@/lib/jobs/scam-filter"
import { notifyGoogleIndexing } from "@/lib/seo/google-indexing"
import { siteConfig } from "@/lib/site"

const domainSchema = z
  .string()
  .trim()
  .min(3)
  .max(180)
  .transform((raw) => {
    let clean = raw.toLowerCase()
    clean = clean.replace(/^https?:\/\//, "")
    clean = clean.split("/")[0] ?? ""
    clean = clean.split(":")[0] ?? ""
    clean = clean.replace(/^www\./, "").replace(/\.$/, "")
    return clean
  })
  .refine((value) => /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(value), {
    message: "Ingresa un dominio válido, por ejemplo empresa.cl.",
  })

const optoutRequestSchema = z.object({
  domain: domainSchema,
  contactEmail: z.string().trim().email("Ingresa un correo electrónico válido.").max(180),
  method: z.enum(["email", "dns", "file"]).default("email"),
  hideName: z.boolean().default(false),
  scope: z.enum(["all", "logo"]).default("all"),
})

function supabaseAdminConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  return url && key ? { url: url.replace(/\/+$/, ""), key } : null
}

function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex")
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  return crypto.timingSafeEqual(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"))
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")
}

async function sendOptoutVerificationEmail(input: {
  email: string
  domain: string
  verifyUrl: string
  scope: "all" | "logo"
}): Promise<{ sent: boolean; previewUrl?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim()
  const from = process.env.RESEND_FROM_EMAIL?.trim() || "MiApoyo <noreply@miapoyo.cl>"

  if (!apiKey) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`[miapoyo][optout] Enlace de verificación para ${input.email} (${input.domain}, ${input.scope}): ${input.verifyUrl}`)
      return { sent: false, previewUrl: input.verifyUrl }
    }
    return { sent: false }
  }

  const safeDomain = escapeHtml(input.domain)
  const safeUrl = escapeHtml(input.verifyUrl)
  const isLogoOnly = input.scope === "logo"
  const subject = isLogoOnly
    ? `Confirma el retiro del logo de ${input.domain} en MiApoyo.cl`
    : `Confirma el retiro de avisos para ${input.domain} en MiApoyo.cl`
  const heading = isLogoOnly
    ? "Confirma el retiro del logo en MiApoyo.cl"
    : "Confirma el retiro de avisos en MiApoyo.cl"
  const bodyCopy = isLogoOnly
    ? `Recibimos una solicitud para retirar el logo asociado al dominio <strong>${safeDomain}</strong> manteniendo sus avisos publicados con monograma. Mientras confirmas este enlace, el logo ya quedó oculto de forma preventiva durante 7 días.`
    : `Recibimos una solicitud para retirar los avisos de empleo asociados al dominio <strong>${safeDomain}</strong>. Mientras confirmas este enlace, tus avisos ya quedaron ocultos de forma preventiva durante 7 días.`

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [input.email],
        subject,
        html: `
          <div style="font-family: system-ui, -apple-system, sans-serif; color: #121210; max-width: 560px; margin: 0 auto; padding: 24px;">
            <h1 style="font-size: 20px; margin: 0 0 12px;">${heading}</h1>
            <p style="font-size: 14px; line-height: 1.6; color: #3f3f46; margin: 0 0 16px;">
              ${bodyCopy}
            </p>
            <p style="margin: 0 0 24px;">
              <a href="${safeUrl}" style="display: inline-block; background: #121210; color: #ffffff; text-decoration: none; padding: 12px 22px; border-radius: 9999px; font-size: 14px; font-weight: 600;">
                Confirmar retiro permanente
              </a>
            </p>
            <p style="font-size: 12px; line-height: 1.5; color: #71717a; margin: 0;">
              Si no realizaste esta solicitud, puedes ignorar este mensaje.
            </p>
          </div>
        `.trim(),
        text: [
          heading,
          ``,
          isLogoOnly
            ? `Recibimos una solicitud para retirar el logo de ${input.domain} (manteniendo los avisos).`
            : `Recibimos una solicitud para retirar los avisos asociados a ${input.domain}.`,
          `Para confirmar el retiro permanente, abre este enlace (válido por 7 días):`,
          input.verifyUrl,
        ].join("\n"),
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    })
    return { sent: res.ok }
  } catch {
    return { sent: false }
  }
}

async function markLogoExcluded(config: { url: string; key: string }, domain: string) {
  const nowIso = new Date().toISOString()
  const headers = {
    apikey: config.key,
    Authorization: `Bearer ${config.key}`,
    "Content-Type": "application/json",
  }

  try {
    const patchLogos = new URL(`${config.url}/rest/v1/miapoyo_company_logos`)
    patchLogos.searchParams.set("domain", `eq.${domain}`)
    await fetch(patchLogos, {
      method: "PATCH",
      headers,
      body: JSON.stringify({
        excluded: true,
        excluded_at: nowIso,
        logo_url_96: null,
        logo_url_192: null,
        source: "monogram",
        updated_at: nowIso,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    })
  } catch {
    // tabla puede no existir aún si la migración no se ha aplicado
  }

  try {
    const patchEmp = new URL(`${config.url}/rest/v1/miapoyo_employers`)
    patchEmp.searchParams.set("primary_domain", `eq.${domain}`)
    await fetch(patchEmp, {
      method: "PATCH",
      headers,
      body: JSON.stringify({
        logo_url: null,
        logo_url_192: null,
        logo_updated_at: null,
        updated_at: nowIso,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    })
  } catch {
    // columnas opcionales
  }
}

async function closeDirectOffersAndNotify(config: { url: string; key: string }, domain: string) {
  try {
    const queryUrl = new URL(`${config.url}/rest/v1/miapoyo_curated_offers`)
    queryUrl.searchParams.set("availability", "eq.active")
    queryUrl.searchParams.set("verified_employer", "eq.true")
    queryUrl.searchParams.set("source_id", "in.(publicacion-directa,miapoyo)")
    queryUrl.searchParams.set("or", `(employer_email_domain.eq.${domain},employer_website.ilike.*${domain}*)`)
    queryUrl.searchParams.set("select", "id")
    queryUrl.searchParams.set("limit", "200")

    const res = await fetch(queryUrl, {
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.key}`,
        Accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    })
    if (!res.ok) return
    const rows = (await res.json()) as Array<{ id: string }>
    if (!Array.isArray(rows) || rows.length === 0) return

    const idsFilter = rows.map((r) => `"${r.id}"`).join(",")
    await fetch(`${config.url}/rest/v1/miapoyo_curated_offers?id=in.(${idsFilter})`, {
      method: "PATCH",
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        availability: "closed",
        workflow_status: "closed",
        closed_reason: "retiro_empresa",
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    }).catch(() => undefined)

    for (const row of rows.slice(0, 100)) {
      await notifyGoogleIndexing(canonicalOfferUrl(row.id, siteConfig.url), "URL_DELETED").catch(() => undefined)
    }
  } catch {
    // No bloquea la confirmación del retiro.
  }
}

async function markSourceRetired(config: { url: string; key: string }, domain: string) {
  try {
    const endpoint = new URL(`${config.url}/rest/v1/miapoyo_job_sources`)
    endpoint.searchParams.set("dominio_empresa", `eq.${domain}`)
    await fetch(endpoint, {
      method: "PATCH",
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        estado: "retirada",
        motivo_estado: "Retiro solicitado y verificado por la empresa",
        updated_at: new Date().toISOString(),
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    })
  } catch {
    // No bloquea la confirmación si no existe una fila en miapoyo_job_sources.
  }
}

function invalidateCatalog() {
  clearCatalogCache()
  revalidateTag("jobs-catalog", "max")
  revalidatePath("/empleos")
  revalidatePath("/empresas")
  revalidatePath("/fuentes")
}

export async function POST(request: Request) {
  const config = supabaseAdminConfig()
  if (!config) {
    return Response.json(
      { error: "El servicio de retiro automático no está configurado en este entorno." },
      { status: 503 },
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: "Solicitud JSON inválida." }, { status: 400 })
  }

  const parsed = optoutRequestSchema.safeParse(body)
  if (!parsed.success) {
    const firstError = parsed.error.issues[0]?.message ?? "Datos inválidos."
    return Response.json({ error: firstError }, { status: 400 })
  }

  const { domain, contactEmail, method, hideName, scope } = parsed.data

  if (method === "email") {
    const emailDomain = extractEmailDomain(contactEmail)
    if (
      !emailDomain ||
      !isCorporateEmailDomain(emailDomain) ||
      (emailDomain !== domain && !emailDomain.endsWith("." + domain))
    ) {
      return Response.json(
        { error: `El correo debe pertenecer al dominio ${domain} (por ejemplo, equipo@${domain}).` },
        { status: 400 },
      )
    }
  }

  // No degradar un opt-out total ya confirmado a retiro solo de logo
  try {
    const existingRes = await fetch(
      `${config.url}/rest/v1/miapoyo_source_optouts?domain=eq.${encodeURIComponent(domain)}&select=status,scope&limit=1`,
      {
        headers: { apikey: config.key, Authorization: `Bearer ${config.key}`, Accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(3000),
      },
    )
    if (existingRes.ok) {
      const existingRows = (await existingRes.json()) as Array<{ status?: string; scope?: string }>
      if (existingRows[0]?.status === "confirmed" && existingRows[0]?.scope === "all" && scope === "logo") {
        return Response.json(
          { error: `El dominio ${domain} ya tiene un retiro total confirmado.` },
          { status: 409 },
        )
      }
    }
  } catch {
    // continuar si aún no existe columna scope
  }

  const rawToken = crypto.randomBytes(32).toString("hex")
  const tokenHash = sha256Hex(rawToken)
  const expiresAt = new Date(Date.now() + 7 * 86_400_000).toISOString()

  const upsertUrl = new URL(`${config.url}/rest/v1/miapoyo_source_optouts`)
  upsertUrl.searchParams.set("on_conflict", "domain")

  const basePayload = {
    domain,
    contact_email: contactEmail.toLowerCase(),
    verification_method: method,
    token_hash: tokenHash,
    expires_at: expiresAt,
    verified_at: null,
    hide_name: scope === "logo" ? false : hideName,
    status: "pending",
  }

  let upsertRes = await fetch(upsertUrl, {
    method: "POST",
    headers: {
      apikey: config.key,
      Authorization: `Bearer ${config.key}`,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=representation",
    },
    body: JSON.stringify({ ...basePayload, scope }),
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  })

  if (!upsertRes.ok && scope === "all") {
    upsertRes = await fetch(upsertUrl, {
      method: "POST",
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.key}`,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=representation",
      },
      body: JSON.stringify(basePayload),
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    })
  }

  if (!upsertRes.ok) {
    return Response.json({ error: "No pudimos registrar la solicitud en este momento." }, { status: 500 })
  }

  invalidateCatalog()

  if (method === "email") {
    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim()?.replace(/\/+$/, "") || siteConfig.url
    const verifyUrl = `${baseUrl}/empresas/retirar?token=${rawToken}&domain=${encodeURIComponent(domain)}&alcance=${scope}`
    const emailResult = await sendOptoutVerificationEmail({
      email: contactEmail,
      domain,
      verifyUrl,
      scope,
    })

    return Response.json({
      ok: true,
      status: "pending",
      method: "email",
      domain,
      scope,
      emailSent: emailResult.sent,
      ...(emailResult.previewUrl ? { previewUrl: emailResult.previewUrl } : {}),
    })
  }

  if (method === "dns") {
    return Response.json({
      ok: true,
      status: "pending",
      method: "dns",
      domain,
      scope,
      txtHost: `_miapoyo.${domain}`,
      txtValue: `miapoyo-optout=${rawToken}`,
      token: rawToken,
    })
  }

  return Response.json({
    ok: true,
    status: "pending",
    method: "file",
    domain,
    scope,
    fileUrl: `https://${domain}/.well-known/miapoyo-optout.txt`,
    fileContent: rawToken,
    token: rawToken,
  })
}

export async function GET(request: Request) {
  const config = supabaseAdminConfig()
  if (!config) {
    return Response.json({ error: "Servicio no configurado." }, { status: 503 })
  }

  const url = new URL(request.url)
  const rawDomain = url.searchParams.get("domain") ?? ""
  const token = url.searchParams.get("token")?.trim() ?? ""
  const action = url.searchParams.get("action")?.trim() ?? "email"

  const parsedDomain = domainSchema.safeParse(rawDomain)
  if (!parsedDomain.success || !token || !/^[a-f0-9]{64}$/i.test(token)) {
    return Response.json({ error: "Parámetros de verificación inválidos." }, { status: 400 })
  }

  const domain = parsedDomain.data
  const fetchRow = async (withScope: boolean) => {
    const selectUrl = new URL(`${config.url}/rest/v1/miapoyo_source_optouts`)
    selectUrl.searchParams.set("domain", `eq.${domain}`)
    selectUrl.searchParams.set(
      "select",
      withScope ? "domain,status,token_hash,expires_at,verification_method,scope" : "domain,status,token_hash,expires_at,verification_method",
    )
    selectUrl.searchParams.set("limit", "1")
    return fetch(selectUrl, {
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.key}`,
        Accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    })
  }

  let selectRes = await fetchRow(true)
  if (!selectRes.ok) selectRes = await fetchRow(false)

  if (!selectRes.ok) {
    return Response.json({ error: "No pudimos consultar la solicitud." }, { status: 500 })
  }

  const rows = (await selectRes.json()) as Array<{
    domain: string
    status: string
    token_hash: string | null
    expires_at: string | null
    verification_method: string
    scope?: string
  }>
  const row = rows[0]
  if (!row) {
    return Response.json({ error: "No encontramos una solicitud para este dominio." }, { status: 404 })
  }
  const scope: "all" | "logo" = row.scope === "logo" ? "logo" : "all"

  if (row.status === "confirmed") {
    return Response.json({ ok: true, status: "confirmed", domain, scope, alreadyConfirmed: true })
  }

  if (!row.token_hash || !row.expires_at || Date.parse(row.expires_at) <= Date.now()) {
    return Response.json({ error: "El enlace o código de verificación expiró. Solicita uno nuevo." }, { status: 410 })
  }

  if (!timingSafeHexEqual(sha256Hex(token), row.token_hash)) {
    return Response.json({ error: "El código de verificación no es válido." }, { status: 403 })
  }

  if (action === "dns") {
    let matched = false
    for (const host of [`_miapoyo.${domain}`, domain]) {
      try {
        const records = await dns.resolveTxt(host)
        for (const chunks of records) {
          const joined = chunks.join("")
          if (joined.includes(`miapoyo-optout=${token}`) || joined.includes(token)) {
            matched = true
            break
          }
        }
        if (matched) break
      } catch {
        // Intenta el siguiente host.
      }
    }
    if (!matched) {
      return Response.json(
        { error: `Aún no detectamos el registro TXT en _miapoyo.${domain}. Espera unos minutos y vuelve a intentar.` },
        { status: 422 },
      )
    }
  } else if (action === "file") {
    try {
      const fileRes = await fetch(`https://${domain}/.well-known/miapoyo-optout.txt`, {
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      })
      const body = fileRes.ok ? await fileRes.text() : ""
      if (!body.includes(token)) {
        return Response.json(
          { error: `No encontramos el código en https://${domain}/.well-known/miapoyo-optout.txt.` },
          { status: 422 },
        )
      }
    } catch {
      return Response.json(
        { error: `No pudimos leer https://${domain}/.well-known/miapoyo-optout.txt.` },
        { status: 422 },
      )
    }
  }

  const patchUrl = new URL(`${config.url}/rest/v1/miapoyo_source_optouts`)
  patchUrl.searchParams.set("domain", `eq.${domain}`)
  const patchRes = await fetch(patchUrl, {
    method: "PATCH",
    headers: {
      apikey: config.key,
      Authorization: `Bearer ${config.key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      status: "confirmed",
      verified_at: new Date().toISOString(),
      token_hash: null,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(4000),
  })

  if (!patchRes.ok) {
    return Response.json({ error: "No pudimos confirmar el retiro en la base de datos." }, { status: 500 })
  }

  if (scope === "all") {
    await markSourceRetired(config, domain)
    await closeDirectOffersAndNotify(config, domain)
  }
  await markLogoExcluded(config, domain)
  invalidateCatalog()

  return Response.json({ ok: true, status: "confirmed", domain, scope })
}
