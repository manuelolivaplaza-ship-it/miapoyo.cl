import type { z } from "zod"
import { getAccount } from "@/lib/account/session"
import { forgetOpenResume } from "@/lib/jobs/cv-bridge"
import { forgetSearchReturn } from "@/lib/jobs/search-return"
import {
  inboxItemSchema,
  jobAlertSchema,
  type InboxItem,
  type JobAlert,
} from "./types"

// Persistencia local (localStorage). Todo acceso va en try/catch: el almacenamiento
// puede estar bloqueado (modo privado, política del navegador) o lleno.
// TODO: cuando haya base de datos y cuentas, una implementación de `AlertStore` en el servidor reemplaza a `localAlertStore`.

export const STORAGE_KEYS = {
  alerts: "miapoyo:alertas:v1",
  inbox: "miapoyo:avisos:v1",
} as const

export const CHANGE_EVENT = "miapoyo:local-change"

function storageKey(key: string) {
  if (key !== STORAGE_KEYS.alerts && key !== STORAGE_KEYS.inbox) return key
  const owner = getAccount()?.id
  return owner ? `${key}:${owner}` : null
}

export function readRaw(key: string): string | null {
  const scoped = storageKey(key)
  try {
    return scoped ? window.localStorage.getItem(scoped) : null
  } catch {
    return null
  }
}

function emit() {
  try {
    window.dispatchEvent(new Event(CHANGE_EVENT))
  } catch {
    // sin ventana: nada que avisar
  }
}

export function writeRaw(key: string, value: string): boolean {
  const scoped = storageKey(key)
  if (!scoped) return false
  try {
    window.localStorage.setItem(scoped, value)
    emit()
    return true
  } catch {
    return false
  }
}

export function removeRaw(key: string) {
  const scoped = storageKey(key)
  if (!scoped) return
  try {
    window.localStorage.removeItem(scoped)
  } catch {
    // ignorar
  }
  emit()
}

export function parseList<T>(raw: string | null | undefined, schema: z.ZodType<T>): T[] {
  if (!raw) return []
  try {
    const data: unknown = JSON.parse(raw)
    if (!Array.isArray(data)) return []
    return data.flatMap((item) => {
      const parsed = schema.safeParse(item)
      return parsed.success ? [parsed.data] : []
    })
  } catch {
    return []
  }
}

export const parseAlerts = (raw: string | null | undefined) => parseList(raw, jobAlertSchema as z.ZodType<JobAlert>)
export const parseInbox = (raw: string | null | undefined) => parseList(raw, inboxItemSchema as z.ZodType<InboxItem>)

/** Contrato que cumplirá también la implementación de servidor. */
export interface AlertStore {
  get(id: string): Promise<JobAlert | null>
  list(): Promise<JobAlert[]>
  save(alert: JobAlert): Promise<void>
  delete(id: string): Promise<void>
}

export interface InboxStore {
  list(): Promise<InboxItem[]>
  save(item: InboxItem): Promise<void>
  delete(id: string): Promise<void>
}

function upsert<T extends { id: string }>(items: T[], item: T): T[] {
  const i = items.findIndex((x) => x.id === item.id)
  if (i === -1) return [item, ...items]
  const next = items.slice()
  next[i] = item
  return next
}

export const localAlertStore: AlertStore = {
  async get(id) {
    return parseAlerts(readRaw(STORAGE_KEYS.alerts)).find((a) => a.id === id) ?? null
  },
  async list() {
    return parseAlerts(readRaw(STORAGE_KEYS.alerts))
  },
  async save(alert) {
    const next = upsert(parseAlerts(readRaw(STORAGE_KEYS.alerts)), alert)
    if (!writeRaw(STORAGE_KEYS.alerts, JSON.stringify(next))) throw new Error("storage-unavailable")
  },
  async delete(id) {
    const next = parseAlerts(readRaw(STORAGE_KEYS.alerts)).filter((a) => a.id !== id)
    writeRaw(STORAGE_KEYS.alerts, JSON.stringify(next))
    // Las coincidencias de una alerta borrada no tienen sentido sin ella.
    const inbox = parseInbox(readRaw(STORAGE_KEYS.inbox)).filter((i) => i.alertId !== id)
    writeRaw(STORAGE_KEYS.inbox, JSON.stringify(inbox))
  },
}

export const localInboxStore: InboxStore = {
  async list() {
    return parseInbox(readRaw(STORAGE_KEYS.inbox))
  },
  async save(item) {
    const next = upsert(parseInbox(readRaw(STORAGE_KEYS.inbox)), item)
    if (!writeRaw(STORAGE_KEYS.inbox, JSON.stringify(next))) throw new Error("storage-unavailable")
  },
  async delete(id) {
    writeRaw(
      STORAGE_KEYS.inbox,
      JSON.stringify(parseInbox(readRaw(STORAGE_KEYS.inbox)).filter((i) => i.id !== id)),
    )
  },
}

export function clearOpenWorkspace() {
  forgetOpenResume()
  forgetSearchReturn()
}

export function newId(): string {
  try {
    return crypto.randomUUID()
  } catch {
    return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
  }
}

export function exportLocalData() {
  return {
    alertas: parseAlerts(readRaw(STORAGE_KEYS.alerts)),
    avisos: parseInbox(readRaw(STORAGE_KEYS.inbox)),
  }
}

export function clearLocalData() {
  clearOpenWorkspace()
  for (const key of Object.values(STORAGE_KEYS)) removeRaw(key)
}
