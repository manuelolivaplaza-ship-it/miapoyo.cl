export const DEFAULT_CATALOG_MAX_AGE_DAYS = 90
export const DEFAULT_CATALOG_MAX_RUN_AGE_HOURS = 72

export function getCatalogMaxAgeDays(): number {
  const raw = Number(process.env.CATALOG_MAX_AGE_DAYS)
  if (!Number.isFinite(raw) || raw < 1) return DEFAULT_CATALOG_MAX_AGE_DAYS
  return Math.min(365, Math.floor(raw))
}

export function getCatalogMaxRunAgeHours(): number {
  const raw = Number(process.env.CATALOG_MAX_RUN_AGE_HOURS)
  if (!Number.isFinite(raw) || raw < 1) return DEFAULT_CATALOG_MAX_RUN_AGE_HOURS
  return Math.min(720, Math.floor(raw))
}

// Un solo formateador: crearlo en cada llamada costaba milisegundos por oferta en el radar.
const santiagoDayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Santiago",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
})

function santiagoTodayIso(now: Date): string {
  return santiagoDayFormat.format(now)
}

export function daysBetweenIsoDates(olderIso: string, newerIso: string): number | null {
  const a = Date.parse(`${olderIso.slice(0, 10)}T12:00:00Z`)
  const b = Date.parse(`${newerIso.slice(0, 10)}T12:00:00Z`)
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null
  return Math.floor((b - a) / 86_400_000)
}

export function isRecentWithinDays(datePosted: string, now: Date, days = 7): boolean {
  if (!datePosted || !/^\d{4}-\d{2}-\d{2}/.test(datePosted)) return false
  const todayIso = santiagoTodayIso(now)
  const diff = daysBetweenIsoDates(datePosted, todayIso)
  return diff !== null && diff >= 0 && diff <= days
}

export interface PresenceVisibilityInput {
  availability?: string
  datePosted?: string
  firstSeenAt?: string
  validThrough?: string
  lastVerifiedAt?: string
  sourceId?: string
  id?: string
}

export interface PresenceVisibilityOptions {
  now: Date
  maxAgeDays?: number
  maxRunAgeHours?: number
  isDirectOffer?: boolean
}

/**
 * Vigencia por presencia en origen (v8 §1.1):
 * (a) sigue presente en su fuente en la última corrida exitosa (`availability !== "closed"`);
 * (b) esa corrida tiene <= 72 h (`lastVerifiedAt` dentro de `maxRunAgeHours`);
 * (c) no pasó su `validThrough`;
 * (d) `datePosted` (o `firstSeenAt` si no hay `datePosted` confiable) es de <= `CATALOG_MAX_AGE_DAYS` (90 días).
 */
export function isOfferVisibleByPresence(
  offer: PresenceVisibilityInput,
  opts: PresenceVisibilityOptions,
): boolean {
  if (offer.availability === "closed") return false

  const now = opts.now
  const todayIso = santiagoTodayIso(now)
  const maxAgeDays = opts.maxAgeDays ?? getCatalogMaxAgeDays()
  const maxRunAgeHours = opts.maxRunAgeHours ?? getCatalogMaxRunAgeHours()

  const isDirect =
    Boolean(opts.isDirectOffer) ||
    offer.sourceId === "publicacion-directa" ||
    offer.sourceId === "miapoyo" ||
    Boolean(offer.id?.startsWith("publicacion-directa:"))

  if (!isDirect) {
    if (!offer.lastVerifiedAt) return false
    const verifiedMs = Date.parse(offer.lastVerifiedAt)
    if (!Number.isFinite(verifiedMs)) return false
    const ageHours = (now.getTime() - verifiedMs) / 3_600_000
    if (ageHours > maxRunAgeHours) return false
  }

  if (offer.validThrough && /^\d{4}-\d{2}-\d{2}$/.test(offer.validThrough) && offer.validThrough < todayIso) {
    return false
  }

  const rawDate =
    offer.datePosted && /^\d{4}-\d{2}-\d{2}$/.test(offer.datePosted) && offer.datePosted <= todayIso
      ? offer.datePosted
      : offer.firstSeenAt?.slice(0, 10)

  if (!rawDate || !/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) return false
  if (rawDate > todayIso) return false

  const ageDays = daysBetweenIsoDates(rawDate, todayIso)
  if (ageDays === null || ageDays < 0 || ageDays > maxAgeDays) return false

  return true
}

/**
 * Formatea la antigüedad exacta en días ("publicado hoy", "publicado hace 1 día", "publicado hace N días")
 * sin colapsar a meses después de 30 días (v8 §1.2).
 */
export function formatPostedDaysAgoEs(datePosted: string, nowMs = Date.now()): string {
  if (!datePosted || !nowMs) return ""
  const targetIso = datePosted.slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(targetIso)) return ""
  const nowIso = santiagoTodayIso(new Date(nowMs))
  const diff = daysBetweenIsoDates(targetIso, nowIso)
  if (diff === null) return ""
  if (diff <= 0) return "publicado hoy"
  if (diff === 1) return "publicado hace 1 día"
  return `publicado hace ${diff} días`
}
