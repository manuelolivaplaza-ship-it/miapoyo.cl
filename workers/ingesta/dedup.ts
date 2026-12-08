import type { AlsoPublishedRef, IngestedJob } from "./types"

const TRACKING_PARAMS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "fbclid",
  "gclid",
  "gh_src",
  "lever-source",
  "source",
  "ref",
  "referer",
])

export function canonicalizeApplyUrl(rawUrl: string): string {
  try {
    const url = new URL(rawUrl.trim())
    url.protocol = "https:"
    url.hostname = url.hostname.toLowerCase()
    url.hash = ""
    for (const key of [...url.searchParams.keys()]) {
      if (TRACKING_PARAMS.has(key.toLowerCase()) || key.toLowerCase().startsWith("utm_")) {
        url.searchParams.delete(key)
      }
    }
    url.searchParams.sort()
    const path = url.pathname.replace(/\/+$/, "") || "/"
    const qs = url.searchParams.toString()
    return `${url.origin}${path}${qs ? `?${qs}` : ""}`
  } catch {
    return rawUrl.trim().toLowerCase()
  }
}

export function normalizeCompanyName(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\b(?:s\.?a\.?|spa|ltda\.?|limitada|e\.?i\.?r\.?l\.?|s\.?a\.?c\.?|inc\.?|llc|corp\.?|gmbh|chile)\b/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

export function normalizeTitleForDedup(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

export function trigramSet(text: string): Set<string> {
  const clean = normalizeTitleForDedup(text)
  const padded = `  ${clean} `
  const trigrams = new Set<string>()
  if (padded.length < 3) {
    if (clean) trigrams.add(clean)
    return trigrams
  }
  for (let i = 0; i <= padded.length - 3; i++) {
    trigrams.add(padded.slice(i, i + 3))
  }
  return trigrams
}

export function trigramJaccard(a: string, b: string): number {
  const setA = trigramSet(a)
  const setB = trigramSet(b)
  if (setA.size === 0 && setB.size === 0) return 1
  if (setA.size === 0 || setB.size === 0) return 0

  let intersection = 0
  for (const item of setA) {
    if (setB.has(item)) intersection++
  }
  const union = setA.size + setB.size - intersection
  return union > 0 ? intersection / union : 0
}

export function sourcePriorityScore(job: IngestedJob): number {
  if (job.nivel === "directo" || job.sourceTipo === "directa") return 6
  if (job.nivel === "autorizado" || job.sourceTipo === "autorizada") return 5
  if (job.isConsultora) return 1
  if (job.sourceTipo === "ats-publico") return 4
  if (job.sourceTipo === "crawler") return 3
  if (job.sourceId === "getonboard" || job.sourceId === "himalayas" || job.sourceId === "remoteok" || job.sourceId === "jobicy" || job.sourceTipo === "api-publica") {
    return 2
  }
  return 2
}

function sameLocationBucket(a: IngestedJob, b: IngestedJob): boolean {
  if (a.comunaSlug && b.comunaSlug) return a.comunaSlug === b.comunaSlug
  if (a.regionSlug && b.regionSlug) return a.regionSlug === b.regionSlug
  if (!a.comunaSlug && !b.comunaSlug && !a.regionSlug && !b.regionSlug) {
    return a.modality === b.modality
  }
  return false
}

function withinDays(dateA: string, dateB: string, maxDays: number): boolean {
  const msA = Date.parse(`${dateA}T12:00:00Z`)
  const msB = Date.parse(`${dateB}T12:00:00Z`)
  if (!Number.isFinite(msA) || !Number.isFinite(msB)) return true
  return Math.abs(msA - msB) <= maxDays * 86_400_000
}

function mergeIntoWinner(winner: IngestedJob, loser: IngestedJob): IngestedJob {
  const refs: AlsoPublishedRef[] = [...winner.alsoPublishedOn]
  const candidates: AlsoPublishedRef[] = [
    { id: loser.sourceId, name: loser.sourceName, url: loser.applyUrl },
    ...loser.alsoPublishedOn,
  ]
  for (const ref of candidates) {
    if (ref.id === winner.sourceId) continue
    if (refs.some((r) => r.id === ref.id || canonicalizeApplyUrl(r.url) === canonicalizeApplyUrl(ref.url))) {
      continue
    }
    if (refs.length < 10) refs.push(ref)
  }

  return {
    ...winner,
    alsoPublishedOn: refs,
    skills: winner.skills.length >= loser.skills.length ? winner.skills : loser.skills,
    salary: winner.salary ?? loser.salary,
    comuna: winner.comuna ?? loser.comuna,
    comunaSlug: winner.comunaSlug ?? loser.comunaSlug,
    regionSlug: winner.regionSlug ?? loser.regionSlug,
  }
}

export interface DeduplicationStats {
  jobs: IngestedJob[]
  duplicatesDroppedBySource: Record<string, number>
  totalDuplicatesMerged: number
}

export function deduplicateJobsWithStats(jobs: IngestedJob[]): DeduplicationStats {
  const sorted = [...jobs].sort((a, b) => {
    const prioDiff = sourcePriorityScore(b) - sourcePriorityScore(a)
    if (prioDiff !== 0) return prioDiff
    return b.datePosted.localeCompare(a.datePosted)
  })

  const accepted: IngestedJob[] = []
  const byCanonicalUrl = new Map<string, number>()
  const byExternalKey = new Map<string, number>()
  const byCompany = new Map<string, number[]>()
  const duplicatesDroppedBySource: Record<string, number> = {}
  let totalDuplicatesMerged = 0

  const recordDup = (loser: IngestedJob) => {
    totalDuplicatesMerged++
    duplicatesDroppedBySource[loser.sourceId] = (duplicatesDroppedBySource[loser.sourceId] ?? 0) + 1
  }

  for (const job of sorted) {
    const canonUrl = canonicalizeApplyUrl(job.applyUrl)
    const extKey = `${job.sourceId}:${job.externalId}`

    const urlMatchIdx = byCanonicalUrl.get(canonUrl)
    if (urlMatchIdx !== undefined) {
      accepted[urlMatchIdx] = mergeIntoWinner(accepted[urlMatchIdx], job)
      recordDup(job)
      continue
    }

    const extMatchIdx = byExternalKey.get(extKey)
    if (extMatchIdx !== undefined) {
      accepted[extMatchIdx] = mergeIntoWinner(accepted[extMatchIdx], job)
      recordDup(job)
      continue
    }

    const normCompany = normalizeCompanyName(job.company)
    const companyIndices = byCompany.get(normCompany) ?? []
    let fuzzyMatchIdx: number | undefined

    for (const idx of companyIndices) {
      const existing = accepted[idx]
      if (!sameLocationBucket(existing, job)) continue
      if (!withinDays(existing.datePosted, job.datePosted, 21)) continue
      if (trigramJaccard(existing.title, job.title) >= 0.9) {
        fuzzyMatchIdx = idx
        break
      }
    }

    if (fuzzyMatchIdx !== undefined) {
      accepted[fuzzyMatchIdx] = mergeIntoWinner(accepted[fuzzyMatchIdx], job)
      recordDup(job)
      continue
    }

    const newIdx = accepted.length
    accepted.push(job)
    byCanonicalUrl.set(canonUrl, newIdx)
    byExternalKey.set(extKey, newIdx)
    companyIndices.push(newIdx)
    byCompany.set(normCompany, companyIndices)
  }

  return { jobs: accepted, duplicatesDroppedBySource, totalDuplicatesMerged }
}

export function deduplicateJobs(jobs: IngestedJob[]): IngestedJob[] {
  return deduplicateJobsWithStats(jobs).jobs
}
