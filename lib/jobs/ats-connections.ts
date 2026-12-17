import "server-only"

import crypto from "node:crypto"
import { z } from "zod"
import { encryptSecret, decryptSecret } from "@/lib/security/crypto"
import { plainText, publishDay, slugifyCompany } from "./catalog-normalize"

export const ATS_PROVIDERS = [
  { id: "greenhouse", name: "Greenhouse", placeholder: "ej. nubank", hint: "Slug del tablero en boards.greenhouse.io/tu-empresa" },
  { id: "lever", name: "Lever", placeholder: "ej. spotify", hint: "Slug de tu empresa en jobs.lever.co/tu-empresa" },
  { id: "ashby", name: "Ashby", placeholder: "ej. linear", hint: "Nombre del job board en jobs.ashbyhq.com/tu-empresa" },
  { id: "workable", name: "Workable", placeholder: "ej. workable", hint: "Subdominio en apply.workable.com/tu-empresa" },
  { id: "smartrecruiters", name: "SmartRecruiters", placeholder: "ej. visa", hint: "Identificador en jobs.smartrecruiters.com/tu-empresa" },
  { id: "teamtailor", name: "Teamtailor", placeholder: "ej. teamtailor", hint: "Subdominio en tu-empresa.teamtailor.com" },
  { id: "bamboohr", name: "BambooHR", placeholder: "ej. bamboohr", hint: "Subdominio en tu-empresa.bamboohr.com" },
  { id: "buk", name: "Buk", placeholder: "ej. miempresa", hint: "Subdominio en tu-empresa.buk.cl" },
] as const

export type AtsProviderId = (typeof ATS_PROVIDERS)[number]["id"]

export const atsProviderSchema = z.enum([
  "greenhouse",
  "lever",
  "ashby",
  "workable",
  "smartrecruiters",
  "teamtailor",
  "bamboohr",
  "buk",
])

export const ATS_AUTHORIZATION_VERSION = "2026-12-v1"

export const ATS_AUTHORIZATION_TEXT =
  "Autorizo expresamente a MiApoyo.cl a consultar de forma periódica las vacantes públicas publicadas en nuestro sistema de reclutamiento (ATS), mostrarlas en el catálogo de empleos con atribución a nuestra empresa, utilizar sus requisitos para cálculo de calce, alertas y adaptación de CV, y dirigir a las personas postulantes hacia nuestro portal oficial. Esta autorización puede revocarse en cualquier momento con un clic desde el panel de empresas."

export interface AtsPreviewOffer {
  id: string
  title: string
  location?: string
  datePosted: string
  url: string
}

export interface AtsPreviewResult {
  ok: boolean
  endpoint: string
  totalFound: number
  offers: AtsPreviewOffer[]
  error?: string
}

export interface AtsConnectionRecord {
  id: string
  company_name: string
  company_rut: string
  company_slug: string
  contact_name: string
  contact_role: string
  contact_email: string
  provider: AtsProviderId
  portal_slug_or_token: string
  authorization_version: string
  status: "pending_verification" | "active" | "revoked"
  verified_at: string | null
  revoked_at: string | null
  last_synced_at: string | null
  created_at: string
}

function supabaseAdminConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  return url && key ? { url: url.replace(/\/+$/, ""), key } : null
}

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex")
}

export function sanitizePortalSlug(raw: string): string | null {
  const clean = raw.trim().replace(/^@/, "")
  if (!/^[a-zA-Z0-9_-]{2,80}$/.test(clean)) return null
  return clean
}

export function buildAtsEndpoint(provider: AtsProviderId, slugOrToken: string): { endpoint: string; applyHosts: string[] } | null {
  const slug = sanitizePortalSlug(slugOrToken)
  if (!slug) return null
  const lower = slug.toLowerCase()

  switch (provider) {
    case "greenhouse":
      return {
        endpoint: `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(lower)}/jobs?content=true`,
        applyHosts: ["boards.greenhouse.io", "job-boards.greenhouse.io"],
      }
    case "lever":
      return {
        endpoint: `https://api.lever.co/v0/postings/${encodeURIComponent(lower)}?mode=json`,
        applyHosts: ["jobs.lever.co"],
      }
    case "ashby":
      return {
        endpoint: `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(lower)}`,
        applyHosts: ["jobs.ashbyhq.com"],
      }
    case "workable":
      return {
        endpoint: `https://apply.workable.com/api/v1/widget/accounts/${encodeURIComponent(lower)}`,
        applyHosts: ["apply.workable.com"],
      }
    case "smartrecruiters":
      return {
        endpoint: `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(lower)}/postings`,
        applyHosts: ["jobs.smartrecruiters.com"],
      }
    case "teamtailor":
      return {
        endpoint: `https://${lower}.teamtailor.com/jobs.json`,
        applyHosts: [`${lower}.teamtailor.com`, "jobs.teamtailor.com"],
      }
    case "bamboohr":
      return {
        endpoint: `https://${lower}.bamboohr.com/careers/list`,
        applyHosts: [`${lower}.bamboohr.com`],
      }
    case "buk":
      return {
        endpoint: `https://${lower}.buk.cl/api/v1/chile/selection_processes`,
        applyHosts: [`${lower}.buk.cl`, "app.buk.cl"],
      }
  }
}

export function parseBukSelectionProcesses(payload: unknown, subdomain: string): AtsPreviewOffer[] {
  const obj = (payload && typeof payload === "object" ? payload : {}) as Record<string, unknown>
  const list = Array.isArray(obj.data)
    ? obj.data
    : Array.isArray(obj.selection_processes)
      ? obj.selection_processes
      : Array.isArray(payload)
        ? payload
        : []
  const out: AtsPreviewOffer[] = []
  for (const raw of list as Record<string, unknown>[]) {
    const status = String(raw.status ?? raw.state ?? "open").toLowerCase().trim()
    const isClosed = ["closed", "cerrado", "finished", "finalizado", "draft", "borrador", "cancelled", "cancelado"].includes(status)
    if (isClosed) continue
    if (raw.published === false || raw.is_published === false || raw.active === false) continue

    const id = String(raw.id ?? raw.code ?? "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 100)
    const title = plainText(String(raw.name ?? raw.title ?? raw.position_name ?? "")).slice(0, 180)
    const rawUrl = String(raw.public_url ?? raw.portal_url ?? raw.url ?? "").trim()
    const cleanUrl = rawUrl.startsWith("https://")
      ? rawUrl
      : id
        ? `https://${subdomain}.buk.cl/trabaja-con-nosotros/ofertas/${encodeURIComponent(id)}`
        : `https://${subdomain}.buk.cl/trabaja-con-nosotros`
    if (!id || !title) continue

    const loc = raw.location ?? raw.commune ?? raw.city
    const location = typeof loc === "string" ? plainText(loc).slice(0, 120) : undefined
    out.push({
      id,
      title,
      location,
      datePosted:
        publishDay(String(raw.published_at ?? raw.start_date ?? raw.created_at ?? "")) ??
        new Date().toISOString().slice(0, 10),
      url: cleanUrl,
    })
  }
  return out
}

function parsePreviewItems(provider: AtsProviderId, payload: unknown, subdomain = "empresa"): AtsPreviewOffer[] {
  const obj = (payload && typeof payload === "object" ? payload : {}) as Record<string, unknown>
  const out: AtsPreviewOffer[] = []
  const push = (id: unknown, title: unknown, url: unknown, date: unknown, location?: string) => {
    const cleanId = String(id ?? "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 100)
    const cleanTitle = typeof title === "string" ? plainText(title).slice(0, 180) : ""
    const cleanUrl = typeof url === "string" && url.startsWith("https://") ? url : ""
    if (!cleanId || !cleanTitle || !cleanUrl) return
    out.push({
      id: cleanId,
      title: cleanTitle,
      location: location ? plainText(location).slice(0, 120) : undefined,
      datePosted: publishDay(String(date ?? "")) ?? new Date().toISOString().slice(0, 10),
      url: cleanUrl,
    })
  }

  if (provider === "greenhouse" && Array.isArray(obj.jobs)) {
    for (const j of obj.jobs as Record<string, unknown>[]) {
      const loc = (j.location as Record<string, unknown> | undefined)?.name
      push(j.id, j.title, j.absolute_url, j.updated_at, typeof loc === "string" ? loc : undefined)
    }
  } else if (provider === "lever" && Array.isArray(payload)) {
    for (const j of payload as Record<string, unknown>[]) {
      const cat = (j.categories as Record<string, unknown> | undefined) ?? {}
      const date = typeof j.createdAt === "number" ? new Date(j.createdAt).toISOString() : ""
      push(j.id, j.text, j.hostedUrl ?? j.applyUrl, date, typeof cat.location === "string" ? cat.location : undefined)
    }
  } else if (provider === "ashby" && Array.isArray(obj.jobs)) {
    for (const j of obj.jobs as Record<string, unknown>[]) {
      push(j.id, j.title, j.jobUrl, j.publishedAt, typeof j.location === "string" ? j.location : undefined)
    }
  } else if (provider === "workable") {
    const list = Array.isArray(obj.results) ? obj.results : Array.isArray(obj.jobs) ? obj.jobs : []
    for (const j of list as Record<string, unknown>[]) {
      const loc = (j.location as Record<string, unknown> | undefined) ?? {}
      push(j.shortcode ?? j.id, j.title, j.url, j.published_on, [loc.city, loc.country].filter(Boolean).join(", "))
    }
  } else if (provider === "smartrecruiters" && Array.isArray(obj.content)) {
    for (const j of obj.content as Record<string, unknown>[]) {
      const loc = (j.location as Record<string, unknown> | undefined) ?? {}
      push(j.id, j.name, j.ref, j.releasedDate, [loc.city, loc.country].filter(Boolean).join(", "))
    }
  } else if (provider === "teamtailor" && Array.isArray(obj.data)) {
    for (const j of obj.data as Record<string, unknown>[]) {
      const attrs = (j.attributes as Record<string, unknown> | undefined) ?? {}
      const links = (j.links as Record<string, unknown> | undefined) ?? {}
      push(
        j.id,
        attrs.title,
        links["careersite-job-url"] ?? links.public_url ?? attrs.url,
        attrs["created-at"] ?? attrs.published_at,
        [attrs.city, attrs.country].filter(Boolean).join(", "),
      )
    }
  } else if (provider === "bamboohr" && Array.isArray(obj.result)) {
    for (const j of obj.result as Record<string, unknown>[]) {
      const loc = (j.location as Record<string, unknown> | undefined) ?? {}
      push(
        j.id,
        j.jobOpeningName,
        j.jobOpeningShareUrl,
        j.datePosted,
        [loc.city, loc.state, loc.country].filter(Boolean).join(", "),
      )
    }
  } else if (provider === "buk") {
    return parseBukSelectionProcesses(payload, subdomain)
  }

  return out
}

export async function previewAtsOffers(
  provider: AtsProviderId,
  tokenOrSlug: string,
  opts?: { apiKey?: string },
): Promise<AtsPreviewResult> {
  const built = buildAtsEndpoint(provider, tokenOrSlug)
  if (!built) {
    return {
      ok: false,
      endpoint: "",
      totalFound: 0,
      offers: [],
      error: "El identificador del portal ATS solo puede contener letras, números, guiones o guiones bajos.",
    }
  }

  const subdomain = sanitizePortalSlug(tokenOrSlug)?.toLowerCase() ?? "empresa"
  const headers: Record<string, string> = { Accept: "application/json" }
  if (provider === "buk") {
    const cleanKey = opts?.apiKey?.trim()
    if (!cleanKey) {
      return {
        ok: false,
        endpoint: built.endpoint,
        totalFound: 0,
        offers: [],
        error: "Para conectar Buk debes ingresar una API key de solo lectura del módulo Selección.",
      }
    }
    headers.auth_token = cleanKey
  }

  try {
    let activeEndpoint = built.endpoint
    let res = await fetch(activeEndpoint, {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
      headers,
    })

    if (provider === "buk" && res.status === 404) {
      activeEndpoint = `https://${subdomain}.buk.cl/api/v1/chile/recruitment/selection_processes`
      res = await fetch(activeEndpoint, {
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(8000),
        headers,
      })
    }

    if (!res.ok) {
      return {
        ok: false,
        endpoint: activeEndpoint,
        totalFound: 0,
        offers: [],
        error:
          provider === "buk"
            ? `No pudimos validar la API key en Buk (código ${res.status}). Verifica el subdominio y los permisos de lectura en Selección.`
            : `No pudimos leer el portal ATS (código ${res.status}). Verifica el identificador y que el tablero sea público.`,
      }
    }

    const rawText = await res.text()
    if (rawText.length > 5_000_000) {
      return {
        ok: false,
        endpoint: activeEndpoint,
        totalFound: 0,
        offers: [],
        error: "La respuesta del portal ATS supera el tamaño permitido.",
      }
    }

    const payload = JSON.parse(rawText) as unknown
    const items = parsePreviewItems(provider, payload, subdomain)
    return {
      ok: true,
      endpoint: activeEndpoint,
      totalFound: items.length,
      offers: items.slice(0, 10),
    }
  } catch {
    return {
      ok: false,
      endpoint: built.endpoint,
      totalFound: 0,
      offers: [],
      error: "No fue posible conectar con el ATS en este momento. Verifica el identificador.",
    }
  }
}

export interface CreateAtsConnectionInput {
  employerId?: string | null
  companyName: string
  companyRut: string
  contactName: string
  contactRole: string
  contactEmail: string
  provider: AtsProviderId
  portalSlugOrToken: string
  apiKey?: string
  ipPrefix: string
  autoActivate?: boolean
}

export async function retireMatchingPublicSources(params: {
  provider: AtsProviderId
  portalSlug: string
  companyDomain?: string | null
}): Promise<void> {
  const db = supabaseAdminConfig()
  if (!db) return

  const cleanSlug = sanitizePortalSlug(params.portalSlug)?.toLowerCase()
  if (!cleanSlug) return

  const cleanDomain = params.companyDomain?.trim().toLowerCase().replace(/^www\./, "")
  const orParts = [
    `id.eq.${params.provider}-${cleanSlug}`,
    `and(ats.eq.${params.provider},slug.eq.${cleanSlug})`,
  ]
  if (cleanDomain) {
    orParts.push(`and(ats.eq.${params.provider},dominio_empresa.eq.${cleanDomain})`)
  }

  try {
    const endpoint = new URL(`${db.url}/rest/v1/miapoyo_job_sources`)
    endpoint.searchParams.set("or", `(${orParts.join(",")})`)
    endpoint.searchParams.set("estado", "neq.excluida")
    await fetch(endpoint, {
      method: "PATCH",
      headers: {
        apikey: db.key,
        Authorization: `Bearer ${db.key}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        estado: "excluida",
        motivo_estado: "Reemplazada por conexión ATS autorizada por la empresa",
        updated_at: new Date().toISOString(),
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    })
  } catch {
    // No bloquea la activación del ATS si miapoyo_job_sources no tiene coincidencias.
  }
}

export function decryptAtsApiKey(encrypted: string | null | undefined): string | null {
  if (!encrypted) return null
  try {
    return decryptSecret(encrypted)
  } catch {
    return null
  }
}

export async function createAtsConnection(input: CreateAtsConnectionInput): Promise<{
  ok: boolean
  id?: string
  verificationToken?: string
  status?: "active" | "pending_verification"
  error?: string
}> {
  const db = supabaseAdminConfig()
  if (!db) {
    return { ok: false, error: "La base de datos de conexiones ATS no está configurada." }
  }

  const autoActivate = Boolean(input.autoActivate)
  const rawToken = autoActivate ? undefined : crypto.randomBytes(32).toString("base64url")
  const tokenHash = rawToken ? hashToken(rawToken) : null
  const nowIso = new Date().toISOString()
  const expiresAt = autoActivate ? null : new Date(Date.now() + 24 * 3600_000).toISOString()
  const companySlug = slugifyCompany(input.companyName)
  const encryptedApiKey =
    input.provider === "buk" && input.apiKey?.trim() ? encryptSecret(input.apiKey.trim()) : null

  const row = {
    ...(input.employerId ? { employer_id: input.employerId } : {}),
    company_name: plainText(input.companyName).slice(0, 160),
    company_rut: input.companyRut,
    company_slug: companySlug,
    contact_name: plainText(input.contactName).slice(0, 140),
    contact_role: plainText(input.contactRole).slice(0, 140),
    contact_email: input.contactEmail.trim().toLowerCase(),
    provider: input.provider,
    portal_slug_or_token: input.portalSlugOrToken.trim().toLowerCase(),
    ...(encryptedApiKey ? { encrypted_api_key: encryptedApiKey } : {}),
    authorization_version: ATS_AUTHORIZATION_VERSION,
    authorization_text: ATS_AUTHORIZATION_TEXT,
    ip_prefix: input.ipPrefix,
    verification_token_hash: tokenHash,
    verification_expires_at: expiresAt,
    verified_at: autoActivate ? nowIso : null,
    status: autoActivate ? "active" : "pending_verification",
  }

  try {
    const res = await fetch(`${db.url}/rest/v1/miapoyo_ats_connections`, {
      method: "POST",
      headers: {
        apikey: db.key,
        Authorization: `Bearer ${db.key}`,
        "Content-Type": "application/json",
        Prefer: "return=representation",
      },
      body: JSON.stringify(row),
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    })

    if (!res.ok) {
      return { ok: false, error: "No pudimos registrar la solicitud de conexión ATS." }
    }

    const created = (await res.json()) as { id?: string }[]
    return {
      ok: true,
      id: created[0]?.id,
      verificationToken: rawToken,
      status: autoActivate ? "active" : "pending_verification",
    }
  } catch {
    return { ok: false, error: "Error de conexión al guardar la solicitud ATS." }
  }
}

export async function verifyAtsConnectionToken(token: string): Promise<{
  ok: boolean
  companyName?: string
  provider?: string
  message: string
}> {
  const db = supabaseAdminConfig()
  if (!db) {
    return { ok: false, message: "El servicio de verificación ATS no está configurado." }
  }

  const clean = token.trim()
  if (!clean) {
    return { ok: false, message: "Falta el token de verificación." }
  }

  const tokenHash = hashToken(clean)
  const headers = {
    apikey: db.key,
    Authorization: `Bearer ${db.key}`,
    "Content-Type": "application/json",
  }

  try {
    const findUrl = `${db.url}/rest/v1/miapoyo_ats_connections?verification_token_hash=eq.${encodeURIComponent(tokenHash)}&select=id,company_name,provider,portal_slug_or_token,status,verification_expires_at&limit=1`
    const findRes = await fetch(findUrl, { headers, cache: "no-store", signal: AbortSignal.timeout(5000) })
    if (!findRes.ok) {
      return { ok: false, message: "No pudimos consultar el estado de verificación ATS." }
    }

    const rows = (await findRes.json()) as {
      id: string
      company_name: string
      provider: AtsProviderId
      portal_slug_or_token: string
      status: string
      verification_expires_at: string | null
    }[]

    const record = rows[0]
    if (!record) {
      return { ok: false, message: "El enlace de verificación ATS no es válido o ya fue utilizado." }
    }

    const expiresMs = record.verification_expires_at ? Date.parse(record.verification_expires_at) : NaN
    if (!Number.isFinite(expiresMs) || expiresMs < Date.now()) {
      return { ok: false, message: "El enlace de verificación venció (vigencia de 24 horas). Solicita una nueva conexión." }
    }

    const nowIso = new Date().toISOString()
    const patchUrl = `${db.url}/rest/v1/miapoyo_ats_connections?id=eq.${encodeURIComponent(record.id)}&verification_token_hash=eq.${encodeURIComponent(tokenHash)}`
    const patchRes = await fetch(patchUrl, {
      method: "PATCH",
      headers: { ...headers, Prefer: "return=minimal" },
      body: JSON.stringify({
        status: "active",
        verified_at: nowIso,
        verification_token_hash: null,
        verification_expires_at: null,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    })

    if (!patchRes.ok) {
      return { ok: false, message: "No pudimos activar la conexión ATS en este momento." }
    }

    await retireMatchingPublicSources({
      provider: record.provider,
      portalSlug: record.portal_slug_or_token,
    })

    return {
      ok: true,
      companyName: record.company_name,
      provider: record.provider,
      message: `Conexión ATS activada para ${record.company_name} (${record.provider}). Tus vacantes públicas comenzarán a sincronizarse en el catálogo.`,
    }
  } catch {
    return { ok: false, message: "Error de conexión al verificar el enlace ATS." }
  }
}

export async function fetchActiveAtsFeedsFromDb(): Promise<AtsConnectionRecord[]> {
  const db = supabaseAdminConfig()
  if (!db) return []

  try {
    const endpoint = `${db.url}/rest/v1/miapoyo_ats_connections?status=eq.active&select=id,company_name,company_rut,company_slug,contact_name,contact_role,contact_email,provider,portal_slug_or_token,authorization_version,status,verified_at,revoked_at,last_synced_at,created_at&limit=50`
    const res = await fetch(endpoint, {
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
      headers: {
        apikey: db.key,
        Authorization: `Bearer ${db.key}`,
        Accept: "application/json",
      },
    })
    if (!res.ok) return []
    const rows = (await res.json()) as AtsConnectionRecord[]
    return Array.isArray(rows) ? rows : []
  } catch {
    return []
  }
}

export async function revokeAtsConnection(id: string, email: string): Promise<{ ok: boolean; error?: string }> {
  const db = supabaseAdminConfig()
  if (!db) return { ok: false, error: "Base de datos no configurada." }

  const cleanId = id.trim()
  const cleanEmail = email.trim().toLowerCase()
  if (!cleanId || !cleanEmail) return { ok: false, error: "Faltan datos para revocar la conexión." }

  try {
    const patchUrl = `${db.url}/rest/v1/miapoyo_ats_connections?id=eq.${encodeURIComponent(cleanId)}&contact_email=eq.${encodeURIComponent(cleanEmail)}`
    const res = await fetch(patchUrl, {
      method: "PATCH",
      headers: {
        apikey: db.key,
        Authorization: `Bearer ${db.key}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        status: "revoked",
        revoked_at: new Date().toISOString(),
        encrypted_api_key: null,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    })

    if (!res.ok) return { ok: false, error: "No pudimos revocar la conexión ATS." }
    return { ok: true }
  } catch {
    return { ok: false, error: "Error de conexión al revocar el ATS." }
  }
}

export const EMPLOYER_SESSION_COOKIE = "miapoyo-employer-session"

export interface EmployerSessionPayload {
  email: string
  companySlug: string | null
  employerId?: string | null
  exp: number
}

function employerSessionSecret(): string {
  const secret =
    process.env.EMPLOYER_SESSION_SECRET?.trim() ||
    process.env.GUEST_IDENTITY_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("Falta EMPLOYER_SESSION_SECRET en producción.")
    }
    return "miapoyo-dev-employer-secret"
  }
  return secret
}

export function signEmployerSessionToken(payload: Omit<EmployerSessionPayload, "exp">, ttlSeconds = 7 * 86_400): string {
  const full: EmployerSessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  }
  const encoded = Buffer.from(JSON.stringify(full), "utf8").toString("base64url")
  const sig = crypto.createHmac("sha256", employerSessionSecret()).update(encoded).digest("base64url")
  return `${encoded}.${sig}`
}

export function verifyEmployerSessionToken(token: string | undefined | null): EmployerSessionPayload | null {
  if (!token || !token.includes(".")) return null
  const [encoded, sig] = token.split(".")
  if (!encoded || !sig) return null
  const expected = crypto.createHmac("sha256", employerSessionSecret()).update(encoded).digest("base64url")
  const sigBuf = Buffer.from(sig)
  const expBuf = Buffer.from(expected)
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null
  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as EmployerSessionPayload
    if (!parsed.email || typeof parsed.exp !== "number" || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null
    }
    return parsed
  } catch {
    return null
  }
}

export async function consumeEmployerMagicLinkToken(rawToken: string): Promise<{
  ok: boolean
  email?: string
  companySlug?: string | null
  error?: string
}> {
  const db = supabaseAdminConfig()
  if (!db) return { ok: false, error: "Base de datos no configurada." }
  const clean = rawToken.trim()
  if (!clean) return { ok: false, error: "Token vacío." }

  const tokenHash = hashToken(clean)
  const headers = {
    apikey: db.key,
    Authorization: `Bearer ${db.key}`,
    "Content-Type": "application/json",
  }

  try {
    const findUrl = `${db.url}/rest/v1/miapoyo_employer_sessions?token_hash=eq.${encodeURIComponent(tokenHash)}&select=id,email,company_slug,expires_at,used_at&limit=1`
    const res = await fetch(findUrl, { headers, cache: "no-store", signal: AbortSignal.timeout(5000) })
    if (!res.ok) return { ok: false, error: "No pudimos validar el enlace de acceso." }

    const rows = (await res.json()) as {
      id: string
      email: string
      company_slug: string | null
      expires_at: string
      used_at: string | null
    }[]
    const row = rows[0]
    if (!row || row.used_at) {
      return { ok: false, error: "Este enlace mágico ya fue utilizado o no es válido." }
    }

    const expMs = Date.parse(row.expires_at)
    if (!Number.isFinite(expMs) || expMs < Date.now()) {
      return { ok: false, error: "El enlace mágico venció. Solicita uno nuevo." }
    }

    await fetch(`${db.url}/rest/v1/miapoyo_employer_sessions?id=eq.${encodeURIComponent(row.id)}`, {
      method: "PATCH",
      headers: { ...headers, Prefer: "return=minimal" },
      body: JSON.stringify({ used_at: new Date().toISOString() }),
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    })

    return { ok: true, email: row.email, companySlug: row.company_slug }
  } catch {
    return { ok: false, error: "Error de conexión al validar el enlace mágico." }
  }
}
