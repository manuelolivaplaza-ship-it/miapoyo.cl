"use client"

import { useMemo, useSyncExternalStore } from "react"
import { CHANGE_EVENT, readRaw, removeRaw, writeRaw } from "@/lib/alerts/store"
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
  } catch { return [] }
}

export function useStoredJobs(owner: string) {
  const raw = useSyncExternalStore(subscribe, localSnapshot, serverSnapshot)
  return useMemo(() => owner ? records(raw).find((record) => record.owner === owner) ?? null : null, [owner, raw])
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
