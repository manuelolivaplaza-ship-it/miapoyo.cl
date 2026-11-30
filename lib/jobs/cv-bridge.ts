import type { Resume } from "@/lib/resume/model"
import type { CatalogOffer } from "./catalog-model"
import { listUnique, salaryLabel } from "./catalog-normalize"

let handoff: { resume: Resume; until: number } | null = null
const listeners = new Set<() => void>()

export function subscribeToOpenResume(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function shareOpenResume(resume: Resume) {
  handoff = { resume, until: Date.now() + 25 * 60_000 }
  const current = handoff
  window.setTimeout(() => { if (handoff === current) forgetOpenResume() }, 25 * 60_000)
  listeners.forEach((listener) => listener())
}

export function peekOpenResume() {
  return handoff && handoff.until > Date.now() ? handoff.resume : null
}

export function forgetOpenResume() {
  if (!handoff) return
  handoff = null
  listeners.forEach((listener) => listener())
}

function monthIndex(value: string, now: Date) {
  const date = value.trim().toLowerCase()
  if (/^(?:actualidad|presente|en curso|present)$/.test(date)) return now.getFullYear() * 12 + now.getMonth()
  const iso = /^(19\d{2}|20\d{2})[-/](0?[1-9]|1[0-2])$/.exec(date)
  const local = /^(0?[1-9]|1[0-2])[-/](19\d{2}|20\d{2})$/.exec(date)
  if (iso) return Number(iso[1]) * 12 + Number(iso[2]) - 1
  if (local) return Number(local[2]) * 12 + Number(local[1]) - 1
  if (/^(?:19|20)\d{2}$/.test(date)) return Number(date) * 12
  return null
}

export function projectResume(resume: Resume, now = new Date()) {
  const worked = new Set<number>()
  const current = now.getFullYear() * 12 + now.getMonth()
  let undated = 0
  for (const experience of resume.experience) {
    const combined = experience.from.split(/\s+(?:-|–|a|hasta)\s+/i)
    const from = monthIndex(combined[0], now)
    const to = monthIndex(experience.to || combined[1] || "", now)
    if (from === null || to === null || to < from || to > current || to - from > 720) {
      undated++
      continue
    }
    for (let month = from; month < to; month++) worked.add(month)
  }
  return {
    roles: listUnique([resume.basics.role, ...resume.experience.map((entry) => entry.title)].map((item) => item.slice(0, 90))).slice(0, 6),
    skills: listUnique(resume.skills.map((item) => item.slice(0, 70))).slice(0, 30),
    years: worked.size && !undated ? Math.round(worked.size / 12 * 10) / 10 : null,
  }
}

export function formatOfferForResume(offer: CatalogOffer) {
  return [
    offer.title, offer.company, offer.coverage || offer.comuna || offer.regionSlug,
    offer.salary ? salaryLabel(offer.salary) : "",
    offer.skills.length ? "Términos identificados en el aviso\n" + offer.skills.join(", ") : "",
    offer.description, "Fuente: " + offer.source.name + "\n" + offer.url,
  ].filter(Boolean).join("\n\n").slice(0, 10_000)
}
