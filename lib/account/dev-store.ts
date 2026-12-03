import "server-only"

import { randomUUID } from "node:crypto"
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { cookies } from "next/headers"
import { supabaseConfigured } from "@/lib/supabase/server"

export const DEV_SESSION_COOKIE = "miapoyo-dev-session"
const DEV_STORE_PATH = join(process.cwd(), ".next", "cache", "miapoyo-dev-accounts.json")

export interface DevResumeRecord {
  resumeData: unknown
  extractedSkills: string[]
  extractedYears: number | null
  updatedAt: string
}

export interface DevUserRecord {
  id: string
  email: string
  createdAt: string
  updatedAt: string
  details: Record<string, unknown>
  resume?: DevResumeRecord | null
}

interface DevStoreFile {
  users: Record<string, DevUserRecord>
}

export function isLocalDevAuthEnabled() {
  return process.env.NODE_ENV === "development" && !supabaseConfigured()
}

function loadStore(): DevStoreFile {
  try {
    if (!existsSync(DEV_STORE_PATH)) return { users: {} }
    const raw = JSON.parse(readFileSync(DEV_STORE_PATH, "utf-8")) as DevStoreFile
    return raw && typeof raw.users === "object" ? raw : { users: {} }
  } catch {
    return { users: {} }
  }
}

function saveStore(store: DevStoreFile) {
  try {
    mkdirSync(dirname(DEV_STORE_PATH), { recursive: true })
    writeFileSync(DEV_STORE_PATH, JSON.stringify(store, null, 2), "utf-8")
  } catch {
    // En desarrollo sin permisos de escritura en caché continúa en sesión actual.
  }
}

export async function getDevSessionUser(): Promise<DevUserRecord | null> {
  if (!isLocalDevAuthEnabled()) return null
  const jar = await cookies()
  const userId = jar.get(DEV_SESSION_COOKIE)?.value
  if (!userId) return null
  const store = loadStore()
  return store.users[userId] ?? null
}

export async function signInOrRegisterDevUser(email: string): Promise<DevUserRecord> {
  const normalized = email.trim().toLowerCase()
  const store = loadStore()
  let record = Object.values(store.users).find((u) => u.email === normalized)
  const now = new Date().toISOString()
  if (!record) {
    record = {
      id: randomUUID(),
      email: normalized,
      createdAt: now,
      updatedAt: now,
      details: {},
    }
    store.users[record.id] = record
    saveStore(store)
  }
  const jar = await cookies()
  jar.set(DEV_SESSION_COOKIE, record.id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  })
  return record
}

export function updateDevUserDetails(userId: string, changes: Record<string, unknown>): DevUserRecord | null {
  const store = loadStore()
  const existing = store.users[userId]
  if (!existing) return null
  const updated: DevUserRecord = {
    ...existing,
    details: { ...existing.details, ...changes },
    updatedAt: new Date().toISOString(),
  }
  store.users[userId] = updated
  saveStore(store)
  return updated
}

export function updateDevUserResume(
  userId: string,
  resume: Omit<DevResumeRecord, "updatedAt"> | null,
): DevResumeRecord | null {
  const store = loadStore()
  const existing = store.users[userId]
  if (!existing) return null
  const nextResume: DevResumeRecord | null = resume
    ? { ...resume, updatedAt: new Date().toISOString() }
    : null
  store.users[userId] = {
    ...existing,
    resume: nextResume,
    updatedAt: new Date().toISOString(),
  }
  saveStore(store)
  return nextResume
}

export async function clearDevSession(deleteAccount = false) {
  const jar = await cookies()
  const userId = jar.get(DEV_SESSION_COOKIE)?.value
  if (deleteAccount && userId) {
    const store = loadStore()
    delete store.users[userId]
    saveStore(store)
  }
  jar.delete(DEV_SESSION_COOKIE)
}
