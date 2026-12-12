import crypto from "node:crypto"
import { z } from "zod"
import { acceptsMutation, privateJson } from "@/lib/account/server"
import { clientIp, consumePersistent } from "@/lib/ai/rate-limit"
import * as turnstileModule from "@/lib/ai/turnstile"
import { cargos, getRegion } from "@/lib/data/official"
import { contracts, httpsUrl, modalities, schedules } from "@/lib/jobs/catalog-model"
import { cargoForTitle, codeForTitle, detectSkills, listUnique, plainText, publishDay } from "@/lib/jobs/catalog-normalize"
import { createVerificationToken, detectScamSignals } from "@/lib/jobs/moderation"
import { extractEmailDomain, isCorporateEmailDomain, validateChileanRut } from "@/lib/jobs/scam-filter"
import { sendEmployerVerificationEmail } from "@/lib/jobs/verification-email"
import { siteConfig } from "@/lib/site"

const prohibitedHost = /(?:^|\.)(?:computrabajo\.(?:com|cl)|laborum\.(?:com|cl)|linkedin\.com|chiletrabajos\.cl|trabajando\.(?:com|cl)|indeed\.(?:com|cl)|getonbrd\.com|getonboard\.com)$/i

const MIN_FILL_MS = 4000

const publishSchema = z.object({
  title: z.string().trim().min(3, "Ingresa el nombre del cargo.").max(180),
  company: z.string().trim().min(2, "Ingresa el nombre de la empresa.").max(160),
  employerRut: z.string().trim().max(20).optional().default(""),
  employerEmail: z.string().trim().email("Ingresa un correo válido.").max(160),
  employerWebsite: z.string().trim().max(300).optional().default(""),
  employerIndustry: z.string().trim().max(100).optional().default(""),
  employerSize: z.string().trim().max(60).optional().default(""),
  regionSlug: z.string().trim().max(60).optional().default(""),
  comuna: z.string().trim().max(140).optional().default(""),
  modality: z.enum(modalities),
  schedule: z.enum(schedules),
  contract: z.enum(contracts),
  weeklyHours: z.number().int().min(1).max(60).nullable().optional(),
  salaryMin: z.number().int().min(100_000).max(50_000_000).nullable().optional(),
  salaryMax: z.number().int().min(100_000).max(50_000_000).nullable().optional(),
  salaryBasis: z.enum(["liquido", "bruto"]).default("liquido"),
  minYears: z.number().int().min(0).max(40).nullable().optional(),
  skills: z.array(z.string().trim().min(1).max(70)).max(24).optional().default([]),
  inclusionLaw21015: z.boolean().optional().default(false),
  noExperience: z.boolean().optional().default(false),
  firstJob: z.boolean().optional().default(false),
  url: z.string().trim().max(900),
  description: z.string().trim().min(80, "La descripción debe tener al menos 80 caracteres.").max(5000),
  termsAccepted: z.literal(true, { error: "Debes aceptar los términos para empleadores." }),
  website_hp: z.string().optional().default(""),
  company_fax: z.string().optional().default(""),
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

async function checkTurnstile(token: string | null | undefined, ip: string): Promise<Response | null> {
  const mod = turnstileModule as {
    requireTurnstile?: (token: string | null | undefined, ip: string) => Promise<unknown>
    verifyTurnstile: (token: string | null, ip: string) => Promise<boolean>
  }
  if (typeof mod.requireTurnstile === "function") {
    const res = await mod.requireTurnstile(token ?? null, ip)
    if (res instanceof Response) return res
    if (typeof res === "boolean" && !res) {
      return privateJson({ message: "No pudimos validar la verificación anti-bots. Intenta de nuevo." }, 403)
    }
    if (typeof res === "object" && res !== null && "ok" in res && !(res as { ok: boolean }).ok) {
      const msg = (res as { message?: string }).message ?? "No pudimos validar la verificación anti-bots."
      return privateJson({ message: msg }, 403)
    }
    return null
  }
  if (process.env.TURNSTILE_SECRET_KEY?.trim()) {
    const ok = await mod.verifyTurnstile(token ?? null, ip)
    if (!ok) {
      return privateJson({ message: "No pudimos validar la verificación anti-bots. Intenta de nuevo." }, 403)
    }
  }
  return null
}

export async function POST(request: Request) {
  if (!acceptsMutation(request)) {
    return privateJson({ message: "Solicitud no permitida." }, 403)
  }

  const rawIp = clientIp(request)
  const ipBucketKey = ipPrefix64(rawIp)
  const ipLimit = await consumePersistent("employerPublish", ipBucketKey)
  if (!ipLimit.ok) {
    return privateJson({ message: ipLimit.message }, 429)
  }

  const parsed = publishSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Revisa los campos del formulario."
    return privateJson({ message: firstIssue }, 400)
  }

  const data = parsed.data

  // Honeypot anti-bots: rechazar si cualquier campo trampa viene con texto.
  if (data.website_hp.trim().length > 0 || data.company_fax.trim().length > 0) {
    return privateJson({ message: "Solicitud rechazada por verificación de seguridad." }, 400)
  }

  // Tiempo mínimo de llenado (al menos 4 segundos).
  const nowMs = Date.now()
  if (typeof data.startedAt !== "number" || nowMs - data.startedAt < MIN_FILL_MS || data.startedAt > nowMs + 60_000) {
    return privateJson(
      { message: "Tómate unos segundos para revisar el formulario antes de enviarlo." },
      400,
    )
  }

  const turnstileError = await checkTurnstile(data.turnstileToken, rawIp)
  if (turnstileError) return turnstileError

  const normalizedEmail = data.employerEmail.toLowerCase()
  const emailHash = crypto.createHash("sha256").update(normalizedEmail).digest("hex").slice(0, 24)
  const emailLimit = await consumePersistent("employerPublish", `email:${emailHash}`)
  if (!emailLimit.ok) {
    return privateJson({ message: emailLimit.message }, 429)
  }

  const applyUrl = httpsUrl(data.url)
  if (!applyUrl || prohibitedHost.test(applyUrl.hostname)) {
    return privateJson(
      { message: "La URL de postulación debe ser HTTPS y apuntar al sitio oficial de la empresa o su sistema de postulación." },
      400,
    )
  }

  if (data.employerWebsite) {
    const webUrl = httpsUrl(data.employerWebsite)
    if (!webUrl) {
      return privateJson({ message: "El sitio web de la empresa debe comenzar con https://." }, 400)
    }
  }

  if (data.regionSlug && !getRegion(data.regionSlug)) {
    return privateJson({ message: "La región seleccionada no es válida." }, 400)
  }

  if (data.modality !== "remoto" && !data.regionSlug) {
    return privateJson({ message: "Selecciona una región para ofertas presenciales o híbridas." }, 400)
  }

  if (data.salaryMin && data.salaryMax && data.salaryMin > data.salaryMax) {
    return privateJson({ message: "El sueldo mínimo no puede ser mayor que el máximo." }, 400)
  }

  const emailDomain = extractEmailDomain(normalizedEmail)
  const rutCheck = data.employerRut ? validateChileanRut(data.employerRut) : { valid: false, formatted: "" }
  if (data.employerRut && !rutCheck.valid) {
    return privateJson({ message: "El RUT ingresado no es válido (revisa el dígito verificador)." }, 400)
  }
  if (!rutCheck.valid && !isCorporateEmailDomain(emailDomain)) {
    return privateJson(
      { message: "Ingresa un RUT de empresa chileno válido o un correo con dominio corporativo propio." },
      400,
    )
  }

  const title = plainText(data.title).slice(0, 180)
  const company = plainText(data.company).slice(0, 160)
  const description = plainText(data.description).slice(0, 5000)

  const salary =
    data.salaryMin || data.salaryMax
      ? {
          min: data.salaryMin ?? undefined,
          max: data.salaryMax ?? undefined,
          currency: "CLP",
          period: "mes" as const,
          basis: data.salaryBasis,
        }
      : undefined

  const signals = detectScamSignals({
    title,
    description,
    company,
    email: normalizedEmail,
    rut: rutCheck.valid ? rutCheck.formatted : "",
    companyWebsite: data.employerWebsite || undefined,
    salary,
    schedule: data.schedule,
  })

  if (signals.riskScore >= 60) {
    return privateJson(
      { message: signals.flags[0] ?? "El aviso no cumple las políticas de seguridad." },
      400,
    )
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!supabaseUrl || !serviceKey) {
    return privateJson({ message: "El servicio de publicación no está configurado en este entorno." }, 503)
  }

  const tax = cargos.map((c) => ({ slug: c.slug, name: c.name, synonyms: c.synonyms, ciuoCode: c.ciuo.code }))
  const cargo = cargoForTitle(title, tax)
  const ciuoCode = cargo?.ciuoCode ?? codeForTitle(title) ?? null
  const detectedSkills = listUnique([...data.skills.map(plainText), ...detectSkills(description)]).slice(0, 24)
  const nowDate = new Date()
  const today = publishDay(nowDate.toISOString()) ?? nowDate.toISOString().slice(0, 10)
  const validThrough = new Date(nowDate.getTime() + 30 * 86_400_000).toISOString().slice(0, 10)
  const id = `publicacion-directa:${crypto.randomUUID().slice(0, 12)}`

  const verification = createVerificationToken()

  const row = {
    id,
    title,
    company,
    cargo_slug: cargo?.slug ?? null,
    ciuo_code: ciuoCode,
    region_slug: data.regionSlug || null,
    comuna: data.comuna ? plainText(data.comuna).slice(0, 140) : null,
    modality: data.modality,
    schedule: data.schedule,
    contract: data.contract,
    salary: salary ?? null,
    min_years: data.minYears ?? null,
    skills: detectedSkills,
    availability: "pending",
    moderation_status: "pending_verification",
    verification_token_hash: verification.tokenHash,
    verification_expires_at: verification.expiresAt,
    corporate_domain_match: signals.corporateDomainMatch,
    rut_valid: signals.rutValid,
    description,
    date_posted: today,
    valid_through: validThrough,
    url: applyUrl.href,
    // El formulario público pide el enlace de postulación de la empresa: se postula allí.
    apply_mode: "external",
    terms_url: "https://miapoyo.cl/terminos#empleadores",
    source_name: "Publicación directa MiApoyo",
    aggregates: true,
    employer_rut: rutCheck.valid ? rutCheck.formatted : null,
    employer_email_domain: emailDomain,
    verified_employer: false,
    weekly_hours: data.weeklyHours ?? null,
    inclusion_ley_21015: data.inclusionLaw21015,
    no_experience: data.noExperience,
    first_job: data.firstJob,
    language: "es",
    full_description_allowed: true,
    employer_industry: data.employerIndustry ? plainText(data.employerIndustry).slice(0, 100) : null,
    employer_size: data.employerSize ? plainText(data.employerSize).slice(0, 60) : null,
    employer_website: data.employerWebsite || null,
  }

  try {
    const res = await fetch(`${supabaseUrl.replace(/\/+$/, "")}/rest/v1/miapoyo_curated_offers`, {
      method: "POST",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify(row),
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    })

    if (!res.ok) {
      return privateJson({ message: "No pudimos guardar el aviso en este momento. Intenta de nuevo." }, 502)
    }

    const origin = new URL(request.url).origin || siteConfig.url
    const verifyUrl = `${origin}/empleos/verificar?token=${encodeURIComponent(verification.token)}`
    const emailResult = await sendEmployerVerificationEmail({
      email: normalizedEmail,
      company,
      title,
      verifyUrl,
    })

    return privateJson(
      {
        ok: true,
        id,
        status: "pending_verification",
        emailSent: emailResult.sent,
        previewUrl: emailResult.previewUrl,
        message: emailResult.sent
          ? `Aviso recibido. Enviamos un enlace de confirmación a ${normalizedEmail} (vigente por 24 horas) para pasarlo a moderación.`
          : "Aviso recibido. Confirma el correo de verificación para pasarlo a revisión de moderación.",
      },
      201,
    )
  } catch {
    return privateJson({ message: "Error de conexión al guardar el aviso. Intenta de nuevo." }, 502)
  }
}
