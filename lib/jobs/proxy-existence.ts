import { readFile } from "node:fs/promises"
import path from "node:path"
import cargosData from "@/data/official/cargos.json"
import comunasData from "@/data/official/comunas.json"
import regionesData from "@/data/official/regiones.json"
import { slugifyCompany } from "@/lib/jobs/catalog-normalize"

export const VALID_REGION_SLUGS = new Set<string>([
  ...(regionesData as Array<{ slug: string }>).map((r) => r.slug),
  "santiago",
])

export const VALID_COMUNA_SLUGS = new Set<string>(
  ((comunasData as { comunas?: Array<{ slug: string }> }).comunas ?? []).map((c) => c.slug),
)

export const VALID_CARGO_SLUGS = new Set<string>((cargosData as Array<{ slug: string }>).map((c) => c.slug))

export const EMPLEOS_STATIC_SEGMENTS = new Set<string>([
  "aviso",
  "avisos",
  "comuna",
  "confirmar-borrador",
  "mis-ofertas",
  "part-time",
  "practica-profesional",
  "publicar",
  "region",
  "remoto",
  "sin-experiencia",
  "verificar",
])

export const EMPRESAS_STATIC_SEGMENTS = new Set<string>([
  "alternativa-a-chiletrabajos",
  "alternativa-a-computrabajo",
  "alternativa-a-laborum",
  "alternativa-a-trabajando",
  "conectar",
  "guias",
  "panel",
  "portales-de-empleo-chile",
  "precios",
  "publicar",
  "registro",
  "retirar",
])

const RESERVED_COMPANY_SLUGS = new Set<string>([
  "panel",
  "publicar",
  "conectar",
  "precios",
  "registro",
  "retirar",
  "guias",
  "portales-de-empleo-chile",
  "alternativa-a-computrabajo",
  "alternativa-a-laborum",
  "alternativa-a-trabajando",
  "alternativa-a-chiletrabajos",
])

const EXCLUDED_COMPANY_SLUGS = new Set<string>([
  "jobicy",
  "himalayas",
  "remoteok",
  "remote-ok",
  "getonboard",
  "get-on-board",
  "miapoyo",
])

const REMOTE_AGGREGATOR_IDS = new Set<string>(["jobicy", "himalayas", "remoteok"])

const SNAPSHOT_TTL_MS = 5 * 60 * 1000
const SUPABASE_TIMEOUT_MS = 2500

interface SnapshotOfferRow {
  id?: string
  sourceId?: string
  company?: string
  companySlug?: string
  employerSlug?: string
  comuna?: string
  comunaSlug?: string
  isInternationalRemote?: boolean
  availability?: string
  datePosted?: string
  validThrough?: string
  lastVerifiedAt?: string
}

interface SnapshotIndex {
  expiresAt: number
  activeAndGraceOfferIds: Set<string>
  eligibleCompanySlugs: Set<string>
  snapshotComunaSlugs: Set<string>
}

let cachedSnapshot: SnapshotIndex | null = null

function isWithinGracePeriod(offer: {
  availability?: string | null
  validThrough?: string | null
  lastVerifiedAt?: string | null
  datePosted?: string | null
}): boolean {
  const today = new Date().toISOString().slice(0, 10)
  const isClosed = offer.availability !== "active" || Boolean(offer.validThrough && offer.validThrough < today)
  if (!isClosed) return true

  const closedReference = offer.validThrough ?? offer.lastVerifiedAt?.slice(0, 10) ?? offer.datePosted
  if (!closedReference) return false
  const closedMs = Date.parse(closedReference)
  if (!Number.isFinite(closedMs)) return false
  const daysSinceClosure = Math.floor((Date.now() - closedMs) / 86_400_000)
  return daysSinceClosure <= 30
}

function isActiveOffer(offer: { availability?: string | null; validThrough?: string | null }): boolean {
  const today = new Date().toISOString().slice(0, 10)
  return offer.availability === "active" && (!offer.validThrough || offer.validThrough >= today)
}

async function getSnapshotIndex(): Promise<SnapshotIndex> {
  const now = Date.now()
  if (cachedSnapshot && cachedSnapshot.expiresAt > now) {
    return cachedSnapshot
  }

  const activeAndGraceOfferIds = new Set<string>()
  const eligibleCompanySlugs = new Set<string>()
  const snapshotComunaSlugs = new Set<string>()

  try {
    const filePath = path.join(process.cwd(), "data/generated/jobs-snapshot.json")
    const raw = await readFile(filePath, "utf8")
    const parsed = JSON.parse(raw) as { offers?: SnapshotOfferRow[] }
    const offers = Array.isArray(parsed.offers) ? parsed.offers : []

    for (const offer of offers) {
      if (!offer.id) continue

      if (isWithinGracePeriod(offer)) {
        activeAndGraceOfferIds.add(offer.id)
      }

      if (isActiveOffer(offer) && !offer.isInternationalRemote) {
        const comunaSlug = offer.comunaSlug ?? (offer.comuna ? slugifyCompany(offer.comuna) : undefined)
        if (comunaSlug) {
          snapshotComunaSlugs.add(comunaSlug)
        }

        if (!offer.sourceId || !REMOTE_AGGREGATOR_IDS.has(offer.sourceId)) {
          const companyName = offer.company?.trim()
          if (companyName && companyName.toLowerCase() !== "get on board") {
            const slug = offer.employerSlug ?? offer.companySlug ?? slugifyCompany(companyName)
            if (slug && !EXCLUDED_COMPANY_SLUGS.has(slug) && !RESERVED_COMPANY_SLUGS.has(slug)) {
              eligibleCompanySlugs.add(slug)
            }
          }
        }
      }
    }
  } catch {
    // Si el snapshot no existe o falla al leer, devolvemos sets vacíos y seguimos con fallback.
  }

  cachedSnapshot = {
    expiresAt: now + SNAPSHOT_TTL_MS,
    activeAndGraceOfferIds,
    eligibleCompanySlugs,
    snapshotComunaSlugs,
  }
  return cachedSnapshot
}

function supabaseRestConfig(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  return url && key ? { url: url.replace(/\/+$/, ""), key } : null
}

async function fetchSupabaseJson<T>(endpoint: string): Promise<T[] | null> {
  const config = supabaseRestConfig()
  if (!config) return null
  try {
    const response = await fetch(`${config.url}/rest/v1/${endpoint}`, {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(SUPABASE_TIMEOUT_MS),
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.key}`,
        Accept: "application/json",
      },
    })
    if (!response.ok || !response.headers.get("content-type")?.includes("json")) return null
    const data: unknown = await response.json()
    return Array.isArray(data) ? (data as T[]) : null
  } catch {
    return null
  }
}

export function isValidRegionSlug(slug: string): boolean {
  return VALID_REGION_SLUGS.has(slug.trim().toLowerCase())
}

export function isValidCargoSlug(slug: string): boolean {
  return VALID_CARGO_SLUGS.has(slug.trim().toLowerCase())
}

export async function isValidComunaSlug(slug: string): Promise<boolean> {
  const normalized = slug.trim().toLowerCase()
  if (!normalized) return false
  if (VALID_COMUNA_SLUGS.has(normalized)) return true
  const snapshot = await getSnapshotIndex()
  return snapshot.snapshotComunaSlugs.has(normalized)
}

export async function offerExistsOrInGrace(id: string): Promise<boolean> {
  const cleanId = id.trim()
  if (!cleanId) return false

  const snapshot = await getSnapshotIndex()
  if (snapshot.activeAndGraceOfferIds.has(cleanId)) {
    return true
  }

  if (!supabaseRestConfig()) return false

  const publicRows = await fetchSupabaseJson<{
    id: string
    availability?: string | null
    valid_through?: string | null
    date_posted?: string | null
  }>(`miapoyo_public_jobs?id=eq.${encodeURIComponent(cleanId)}&select=id,availability,valid_through,date_posted&limit=1`)

  if (publicRows && publicRows.length > 0) {
    const row = publicRows[0]
    if (
      isWithinGracePeriod({
        availability: row.availability,
        validThrough: row.valid_through,
        datePosted: row.date_posted,
      })
    ) {
      return true
    }
  }

  const curatedId = cleanId.startsWith("miapoyo:") ? cleanId.slice("miapoyo:".length) : cleanId
  const curatedRows = await fetchSupabaseJson<{
    id: string
    availability?: string | null
    valid_through?: string | null
    date_posted?: string | null
  }>(
    `miapoyo_curated_offers?id=eq.${encodeURIComponent(curatedId)}&moderation_status=eq.approved&select=id,availability,valid_through,date_posted&limit=1`,
  )

  if (curatedRows && curatedRows.length > 0) {
    const row = curatedRows[0]
    if (
      isWithinGracePeriod({
        availability: row.availability ?? "active",
        validThrough: row.valid_through,
        datePosted: row.date_posted,
      })
    ) {
      return true
    }
  }

  return false
}

export async function companyProfileExists(slug: string): Promise<boolean> {
  const cleanSlug = slug.trim().toLowerCase()
  if (!cleanSlug) return false
  if (RESERVED_COMPANY_SLUGS.has(cleanSlug) || EXCLUDED_COMPANY_SLUGS.has(cleanSlug)) {
    return false
  }

  const snapshot = await getSnapshotIndex()
  if (snapshot.eligibleCompanySlugs.has(cleanSlug)) {
    return true
  }

  if (!supabaseRestConfig()) return false

  const [publicRows, employerRows] = await Promise.all([
    fetchSupabaseJson<{ id: string }>(
      `miapoyo_public_jobs?company_slug=eq.${encodeURIComponent(cleanSlug)}&availability=eq.active&select=id&limit=1`,
    ),
    fetchSupabaseJson<{ slug: string }>(
      `miapoyo_employers?slug=eq.${encodeURIComponent(cleanSlug)}&status=in.(verified,trusted)&select=slug&limit=1`,
    ),
  ])

  if ((publicRows && publicRows.length > 0) || (employerRows && employerRows.length > 0)) {
    return true
  }

  return false
}
