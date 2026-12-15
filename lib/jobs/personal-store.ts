"use client"

import { useMemo, useSyncExternalStore } from "react"
import { CHANGE_EVENT, readRaw, removeRaw, writeRaw } from "@/lib/alerts/store"
import type { ApplicationStatus, OfferSnapshot } from "@/lib/platform/types"
import type { PersonalJobs, SearchProfile } from "./catalog-model"

const JOB_SEARCH_KEY = "miapoyo:busqueda-empleo:v1"
const OFFER_ID_PATTERN = /^[a-z0-9-]{2,40}:[a-zA-Z0-9_-]{1,100}$/
const APPLICATION_STATUSES = new Set<string>(["guardada", "postule", "entrevista", "oferta", "descartada"])
const SAVED_JOB_STATUSES = new Set<string>(["guardada", "postule", "entrevista", "descartada"])
const MODALITIES = new Set<string>(["presencial", "hibrido", "remoto"])
const SCHEDULES = new Set<string>(["completa", "parcial", "turnos", "4x3", "7x7", "practica"])
const SENIORITIES = new Set<string>(["inicial", "intermedia", "avanzada"])
const LOCATION_MODES = new Set<string>(["local", "remoto", "ambas"])
const SALARY_PERIODS = new Set<string>(["mes", "ano", "hora", "dia", "semana"])

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v)
}

function isHttpsUrl(v: unknown): v is string {
  if (typeof v !== "string" || v.length > 900) return false
  try {
    const url = new URL(v)
    return url.protocol === "https:" && !url.username && !url.password && !url.port
  } catch {
    return false
  }
}

function asTrimmedList(v: unknown, maxItems: number, minLen: number, maxLen: number): string[] | null {
  if (!Array.isArray(v) || v.length > maxItems) return null
  const out: string[] = []
  for (const item of v) {
    if (typeof item !== "string") return null
    const trimmed = item.trim()
    if (trimmed.length < minLen || trimmed.length > maxLen) return null
    out.push(trimmed)
  }
  return out
}

function parseSalary(v: unknown): OfferSnapshot["salary"] | undefined {
  if (v === undefined) return undefined
  if (!isRecord(v)) return undefined
  const isAmount = (n: unknown): n is number =>
    typeof n === "number" && Number.isInteger(n) && n > 0 && n <= 100_000_000_000
  const min = v.min !== undefined ? (isAmount(v.min) ? v.min : null) : undefined
  const max = v.max !== undefined ? (isAmount(v.max) ? v.max : null) : undefined
  if (min === null || max === null || (!min && !max) || (min && max && min > max)) return undefined
  if (typeof v.currency !== "string" || !/^[A-Z]{3}$/.test(v.currency)) return undefined
  if (typeof v.period !== "string" || !SALARY_PERIODS.has(v.period)) return undefined
  const basis =
    v.basis === undefined ? undefined : v.basis === "liquido" || v.basis === "bruto" ? v.basis : undefined
  if (v.basis !== undefined && !basis) return undefined
  return {
    ...(min !== undefined ? { min } : {}),
    ...(max !== undefined ? { max } : {}),
    currency: v.currency,
    period: v.period as NonNullable<OfferSnapshot["salary"]>["period"],
    ...(basis !== undefined ? { basis } : {}),
  }
}

function parseOfferSnapshot(v: unknown): OfferSnapshot | null {
  if (!isRecord(v)) return null
  if (typeof v.id !== "string" || !OFFER_ID_PATTERN.test(v.id)) return null
  if (typeof v.title !== "string" || v.title.trim().length < 1 || v.title.trim().length > 180) return null
  if (typeof v.company !== "string" || v.company.trim().length > 160) return null
  if (typeof v.sourceName !== "string" || v.sourceName.trim().length < 1 || v.sourceName.trim().length > 80) return null
  if (!isHttpsUrl(v.url)) return null

  const skills = v.skills === undefined ? [] : asTrimmedList(v.skills, 24, 1, 70)
  if (!skills) return null

  let requiredSkills: string[] | undefined
  if (v.requiredSkills !== undefined) {
    const parsed = asTrimmedList(v.requiredSkills, 24, 1, 70)
    if (!parsed) return null
    requiredSkills = parsed
  }

  if (v.excerpt !== undefined && (typeof v.excerpt !== "string" || v.excerpt.length > 1200)) return null
  if (v.cargoSlug !== undefined && (typeof v.cargoSlug !== "string" || v.cargoSlug.length > 90)) return null
  if (v.regionSlug !== undefined && (typeof v.regionSlug !== "string" || v.regionSlug.length > 60)) return null
  if (v.datePosted !== undefined && (typeof v.datePosted !== "string" || v.datePosted.length > 30)) return null
  if (v.modality !== undefined && (typeof v.modality !== "string" || !MODALITIES.has(v.modality))) return null
  if (v.schedule !== undefined && (typeof v.schedule !== "string" || !SCHEDULES.has(v.schedule))) return null
  if (v.seniority !== undefined && (typeof v.seniority !== "string" || !SENIORITIES.has(v.seniority))) return null

  const salary = v.salary !== undefined ? parseSalary(v.salary) : undefined
  if (v.salary !== undefined && !salary) return null

  return {
    id: v.id,
    title: v.title.trim(),
    company: v.company.trim(),
    ...(v.cargoSlug !== undefined ? { cargoSlug: v.cargoSlug } : {}),
    ...(v.regionSlug !== undefined ? { regionSlug: v.regionSlug } : {}),
    ...(v.modality !== undefined ? { modality: v.modality as OfferSnapshot["modality"] } : {}),
    ...(v.schedule !== undefined ? { schedule: v.schedule as OfferSnapshot["schedule"] } : {}),
    ...(v.seniority !== undefined ? { seniority: v.seniority as OfferSnapshot["seniority"] } : {}),
    ...(salary !== undefined ? { salary } : {}),
    skills,
    ...(requiredSkills !== undefined ? { requiredSkills } : {}),
    excerpt: typeof v.excerpt === "string" ? v.excerpt : "",
    ...(v.datePosted !== undefined ? { datePosted: v.datePosted } : {}),
    sourceName: v.sourceName.trim(),
    url: v.url,
  }
}

function parseSearchProfile(v: unknown): SearchProfile | null {
  if (!isRecord(v)) return null
  const roles = asTrimmedList(v.roles, 6, 1, 90)
  const skills = asTrimmedList(v.skills, 30, 1, 70)
  if (!roles || !skills) return null
  if (typeof v.region !== "string" || v.region.length > 50) return null
  if (typeof v.comuna !== "string" || v.comuna.trim().length > 85) return null
  if (typeof v.locationMode !== "string" || !LOCATION_MODES.has(v.locationMode)) return null
  if (typeof v.schedule !== "string" || (v.schedule !== "" && !SCHEDULES.has(v.schedule))) return null
  if (
    v.minSalary !== null &&
    (typeof v.minSalary !== "number" || !Number.isInteger(v.minSalary) || v.minSalary < 0 || v.minSalary > 50_000_000)
  ) {
    return null
  }
  if (v.years !== null && (typeof v.years !== "number" || !Number.isFinite(v.years) || v.years < 0 || v.years > 60)) {
    return null
  }
  if (typeof v.alerts !== "boolean") return null
  return {
    roles,
    region: v.region,
    comuna: v.comuna.trim(),
    locationMode: v.locationMode as SearchProfile["locationMode"],
    schedule: v.schedule as SearchProfile["schedule"],
    minSalary: v.minSalary,
    years: v.years,
    skills,
    alerts: v.alerts,
  }
}

function parsePersonalJobs(v: unknown): PersonalJobs | null {
  if (!isRecord(v) || typeof v.owner !== "string") return null
  const profile = parseSearchProfile(v.profile)
  if (!profile) return null
  if (!isRecord(v.applications)) return null
  const applications: PersonalJobs["applications"] = {}
  for (const [key, entry] of Object.entries(v.applications)) {
    if (
      !isRecord(entry) ||
      typeof entry.status !== "string" ||
      !SAVED_JOB_STATUSES.has(entry.status) ||
      typeof entry.title !== "string" ||
      typeof entry.company !== "string" ||
      typeof entry.source !== "string" ||
      !isHttpsUrl(entry.url)
    ) {
      return null
    }
    applications[key] = {
      status: entry.status as PersonalJobs["applications"][string]["status"],
      title: entry.title,
      company: entry.company,
      source: entry.source,
      url: entry.url,
    }
  }
  if (!Array.isArray(v.seen) || v.seen.length > 750 || v.seen.some((s) => typeof s !== "string")) return null
  if (!Array.isArray(v.notifications) || v.notifications.length > 40) return null
  const notifications: PersonalJobs["notifications"] = []
  for (const n of v.notifications) {
    if (
      !isRecord(n) ||
      typeof n.id !== "string" ||
      !OFFER_ID_PATTERN.test(n.id) ||
      typeof n.title !== "string" ||
      typeof n.company !== "string" ||
      typeof n.score !== "number" ||
      !Number.isInteger(n.score) ||
      n.score < 80 ||
      n.score > 100 ||
      typeof n.foundAt !== "string" ||
      typeof n.read !== "boolean"
    ) {
      return null
    }
    notifications.push({
      id: n.id,
      title: n.title,
      company: n.company,
      score: n.score,
      foundAt: n.foundAt,
      read: n.read,
    })
  }
  if (v.matchVersion !== undefined && (typeof v.matchVersion !== "number" || !Number.isInteger(v.matchVersion))) {
    return null
  }
  return {
    owner: v.owner,
    profile,
    applications,
    seen: v.seen as string[],
    notifications,
    ...(v.matchVersion !== undefined ? { matchVersion: v.matchVersion } : {}),
  }
}

function parseLocalKanbanItem(v: unknown): LocalKanbanItem | null {
  if (!isRecord(v)) return null
  if (typeof v.offerId !== "string" || v.offerId.length < 1 || v.offerId.length > 160) return null
  if (typeof v.status !== "string" || !APPLICATION_STATUSES.has(v.status)) return null
  const snapshot = parseOfferSnapshot(v.snapshot)
  if (!snapshot) return null
  const notes = v.notes === undefined ? "" : v.notes
  if (typeof notes !== "string" || notes.length > 1000) return null
  const followUpAt = v.followUpAt === undefined ? null : v.followUpAt
  if (followUpAt !== null && typeof followUpAt !== "string") return null
  const contact = v.contact === undefined ? "" : v.contact
  if (typeof contact !== "string" || contact.length > 160) return null
  const offeredSalary = v.offeredSalary === undefined ? null : v.offeredSalary
  if (
    offeredSalary !== null &&
    (typeof offeredSalary !== "number" ||
      !Number.isInteger(offeredSalary) ||
      offeredSalary < 0 ||
      offeredSalary > 50_000_000)
  ) {
    return null
  }
  const appliedAt = v.appliedAt === undefined ? null : v.appliedAt
  if (appliedAt !== null && typeof appliedAt !== "string") return null
  if (typeof v.updatedAt !== "string") return null

  return {
    offerId: v.offerId,
    status: v.status as ApplicationStatus,
    snapshot,
    notes,
    followUpAt,
    contact,
    offeredSalary,
    appliedAt,
    updatedAt: v.updatedAt,
  }
}

function subscribe(callback: () => void) {
  window.addEventListener(CHANGE_EVENT, callback)
  window.addEventListener("storage", callback)
  return () => {
    window.removeEventListener(CHANGE_EVENT, callback)
    window.removeEventListener("storage", callback)
  }
}

const localSnapshot = () => readRaw(JOB_SEARCH_KEY)
const serverSnapshot = () => null
export const accountKey = (email: string | undefined) => email?.trim().toLowerCase() ?? ""

function records(raw: string | null) {
  try {
    const data: unknown = JSON.parse(raw ?? "[]")
    if (!Array.isArray(data)) return []
    return data.flatMap((value) => {
      const parsed = parsePersonalJobs(value)
      return parsed ? [parsed] : []
    })
  } catch {
    return []
  }
}

export function useStoredJobs(owner: string) {
  const raw = useSyncExternalStore(subscribe, localSnapshot, serverSnapshot)
  return useMemo(() => (owner ? records(raw).find((record) => record.owner === owner) ?? null : null), [owner, raw])
}

export function readStoredJobsFor(owner: string) {
  return owner ? records(localSnapshot()).find((record) => record.owner === owner) ?? null : null
}

export function initialJobs(owner: string, profile: SearchProfile): PersonalJobs {
  return { owner, profile, applications: {}, seen: [], notifications: [] }
}

export function updateStoredJobs(owner: string, update: (state: PersonalJobs | null) => PersonalJobs | null) {
  if (!owner) return false
  const data = records(localSnapshot())
  const current = data.find((item) => item.owner === owner) ?? null
  const next = update(current)
  if (next === current) return true
  const remaining = data.filter((item) => item.owner !== owner)
  if (next) remaining.unshift(next)
  if (remaining.length) return writeRaw(JOB_SEARCH_KEY, JSON.stringify(remaining))
  removeRaw(JOB_SEARCH_KEY)
  return localSnapshot() === null
}

// --- Kanban local-first (funciona sin cuenta) ---

export const LOCAL_KANBAN_KEY = "miapoyo:kanban-local:v1"

export interface LocalKanbanItem {
  offerId: string
  status: ApplicationStatus
  snapshot: OfferSnapshot
  notes: string
  followUpAt: string | null
  contact: string
  offeredSalary: number | null
  appliedAt: string | null
  updatedAt: string
}

const localKanbanSnapshot = () => readRaw(LOCAL_KANBAN_KEY)

function parseLocalKanban(raw: string | null): Record<string, LocalKanbanItem> {
  if (!raw) return {}
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== "object") return {}
    const out: Record<string, LocalKanbanItem> = {}
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      const item = parseLocalKanbanItem(v)
      if (item) out[k] = item
    }
    return out
  } catch {
    return {}
  }
}

export function readLocalKanban(): Record<string, LocalKanbanItem> {
  return parseLocalKanban(localKanbanSnapshot())
}

export function useLocalKanban(): Record<string, LocalKanbanItem> {
  const raw = useSyncExternalStore(subscribe, localKanbanSnapshot, serverSnapshot)
  return useMemo(() => parseLocalKanban(raw), [raw])
}

export function upsertLocalKanbanItem(params: {
  offerId: string
  status?: ApplicationStatus
  snapshot: OfferSnapshot
  notes?: string
  followUpAt?: string | null
  contact?: string
  offeredSalary?: number | null
}): LocalKanbanItem {
  const map = readLocalKanban()
  const prev = map[params.offerId]
  const nextStatus = params.status ?? prev?.status ?? "guardada"
  const nowIso = new Date().toISOString()
  const appliedAt =
    nextStatus === "postule" ? (prev?.appliedAt ?? nowIso) : (prev?.appliedAt ?? null)

  const item: LocalKanbanItem = {
    offerId: params.offerId,
    status: nextStatus,
    snapshot: params.snapshot,
    notes: params.notes !== undefined ? params.notes : (prev?.notes ?? ""),
    followUpAt: params.followUpAt !== undefined ? params.followUpAt : (prev?.followUpAt ?? null),
    contact: params.contact !== undefined ? params.contact : (prev?.contact ?? ""),
    offeredSalary: params.offeredSalary !== undefined ? params.offeredSalary : (prev?.offeredSalary ?? null),
    appliedAt,
    updatedAt: nowIso,
  }
  map[params.offerId] = item
  writeRaw(LOCAL_KANBAN_KEY, JSON.stringify(map))
  return item
}

export function moveLocalKanbanItem(offerId: string, status: ApplicationStatus): LocalKanbanItem | null {
  const map = readLocalKanban()
  const prev = map[offerId]
  if (!prev) return null
  return upsertLocalKanbanItem({
    offerId,
    status,
    snapshot: prev.snapshot,
  })
}

export function removeLocalKanbanItem(offerId: string): boolean {
  const map = readLocalKanban()
  if (!map[offerId]) return false
  delete map[offerId]
  if (Object.keys(map).length === 0) {
    removeRaw(LOCAL_KANBAN_KEY)
    return true
  }
  return writeRaw(LOCAL_KANBAN_KEY, JSON.stringify(map))
}

function csvCell(value: string | number | null | undefined): string {
  const text = value === null || value === undefined ? "" : String(value)
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text
  return `"${safe.replaceAll('"', '""')}"`
}

export function exportKanbanCsv(items: LocalKanbanItem[]): string {
  const headers = [
    "Cargo",
    "Empresa",
    "Estado",
    "Fecha postulación",
    "Recordatorio seguimiento",
    "Contacto",
    "Sueldo ofrecido CLP",
    "Notas",
    "Fuente",
    "URL",
  ]
  const rows = items.map((item) => [
    csvCell(item.snapshot.title),
    csvCell(item.snapshot.company),
    csvCell(item.status),
    csvCell(item.appliedAt ? item.appliedAt.slice(0, 10) : ""),
    csvCell(item.followUpAt ? item.followUpAt.slice(0, 10) : ""),
    csvCell(item.contact),
    csvCell(item.offeredSalary ?? ""),
    csvCell(item.notes),
    csvCell(item.snapshot.sourceName),
    csvCell(item.snapshot.url),
  ])
  return "\uFEFF" + [headers.map(csvCell).join(","), ...rows.map((r) => r.join(","))].join("\r\n")
}
