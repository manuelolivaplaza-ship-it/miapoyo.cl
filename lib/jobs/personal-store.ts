"use client"

import { useMemo, useSyncExternalStore } from "react"
import { z } from "zod"
import { CHANGE_EVENT, readRaw, removeRaw, writeRaw } from "@/lib/alerts/store"
import { offerSnapshotSchema, type ApplicationStatus, type OfferSnapshot } from "@/lib/platform/types"
import { JOB_SEARCH_KEY, personalJobsSchema, type PersonalJobs, type SearchProfile } from "./catalog-model"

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
      const parsed = personalJobsSchema.safeParse(value)
      return parsed.success ? [parsed.data] : []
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

export const localKanbanItemSchema = z.object({
  offerId: z.string().min(1).max(160),
  status: z.enum(["guardada", "postule", "entrevista", "oferta", "descartada"]),
  snapshot: offerSnapshotSchema,
  notes: z.string().max(1000).default(""),
  followUpAt: z.string().nullable().default(null),
  contact: z.string().max(160).default(""),
  offeredSalary: z.number().int().min(0).max(50_000_000).nullable().default(null),
  appliedAt: z.string().nullable().default(null),
  updatedAt: z.string(),
})

export type LocalKanbanItem = z.infer<typeof localKanbanItemSchema>

const localKanbanSnapshot = () => readRaw(LOCAL_KANBAN_KEY)

function parseLocalKanban(raw: string | null): Record<string, LocalKanbanItem> {
  if (!raw) return {}
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== "object") return {}
    const out: Record<string, LocalKanbanItem> = {}
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      const res = localKanbanItemSchema.safeParse(v)
      if (res.success) out[k] = res.data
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
