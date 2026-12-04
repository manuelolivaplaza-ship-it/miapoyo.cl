import rawCentroids from "@/data/official/comunas-centroides.json"

export interface ComunaCentroid {
  comuna: string
  regionSlug: string
  lat: number
  lon: number
  capital?: boolean
}

const CENTROIDS = rawCentroids as ComunaCentroid[]

function normComuna(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

const BY_NAME = new Map<string, ComunaCentroid>()
for (const entry of CENTROIDS) {
  BY_NAME.set(normComuna(entry.comuna), entry)
}

export function listComunasForRegion(regionSlug?: string): ComunaCentroid[] {
  const filtered = regionSlug ? CENTROIDS.filter((c) => c.regionSlug === regionSlug) : CENTROIDS
  return [...filtered].sort((a, b) => a.comuna.localeCompare(b.comuna, "es-CL"))
}

export function findComunaCentroid(comuna: string | undefined, regionSlug?: string): ComunaCentroid | null {
  if (comuna) {
    const direct = BY_NAME.get(normComuna(comuna))
    if (direct) return direct
  }
  if (regionSlug) {
    const capital = CENTROIDS.find((c) => c.regionSlug === regionSlug && c.capital)
    if (capital) return capital
  }
  return null
}

export function haversineKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const R = 6371
  const dLat = toRad(b.lat - a.lat)
  const dLon = toRad(b.lon - a.lon)
  const sinLat = Math.sin(dLat / 2)
  const sinLon = Math.sin(dLon / 2)
  const h = sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLon * sinLon
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)))
}

export interface CommuteEstimate {
  distanceKm: number
  minutes: number
  label: string
  isEstimate: true
}

/**
 * Estima distancia y tiempo de traslado urbano aproximado entre la comuna de origen
 * y la comuna (o capital regional) de la oferta. Siempre retorna etiqueta "estimación".
 */
export function estimateCommute(
  originComuna: string | undefined,
  offerComuna: string | undefined,
  offerRegionSlug?: string,
  offerModality?: string,
  originRegionSlug?: string,
): CommuteEstimate | null {
  if (offerModality === "remoto") return null
  if (!originComuna && !originRegionSlug) return null

  const origin = findComunaCentroid(originComuna, originRegionSlug)
  const target = findComunaCentroid(offerComuna, offerRegionSlug)
  if (!origin || !target) return null

  const straightKm = haversineKm(origin, target)
  // Si supera 180 km en línea recta, no es traslado diario comparable.
  if (straightKm > 180) return null

  const distanceKm = Math.round(straightKm * 10) / 10
  // Factor de ruta urbana (~1.3x) a velocidad promedio urbana (~24 km/h), mínimo 10 min dentro de la misma comuna.
  const rawMinutes = straightKm < 1 ? 12 : Math.round(((straightKm * 1.3) / 24) * 60 + 8)
  const minutes = Math.max(10, Math.round(rawMinutes / 5) * 5)

  return {
    distanceKm,
    minutes,
    label: `~${minutes} min (estimación)`,
    isEstimate: true,
  }
}
