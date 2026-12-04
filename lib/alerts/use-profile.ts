"use client"

import { useMemo, useSyncExternalStore } from "react"
import type { LocalProfile } from "./types"

const SESSION_CHANGE = "miapoyo:account-change"
const listeners = new Set<() => void>()
let profile: LocalProfile | null | undefined
let version = 0
let pending: Promise<void> | undefined

const getSnapshot = () => profile
const getServerSnapshot = () => undefined

function isLocalProfile(value: unknown): value is LocalProfile {
  return typeof value === "object" && value !== null && typeof (value as { id?: unknown }).id === "string"
}

function setProfileState(next: LocalProfile | null) {
  version += 1
  profile = next
  listeners.forEach((notify) => notify())
}

function refresh() {
  if (pending) return
  const currentVersion = version
  pending = fetch("/api/cuenta", { cache: "no-store" })
    .then(async (response) => {
      if (response.ok) {
        const body = await response.json()
        if (version === currentVersion) {
          setProfileState(isLocalProfile(body?.profile) ? body.profile : null)
        }
      }
    })
    .catch(() => undefined)
    .finally(() => {
      pending = undefined
      if (version === currentVersion && profile === undefined) setProfileState(null)
    })
}

function onStorage(event: StorageEvent) {
  if (event.key !== SESSION_CHANGE) return
  version += 1
  if (pending) void pending.then(refresh)
  else refresh()
}

function subscribe(notify: () => void) {
  if (!listeners.size) {
    window.addEventListener("focus", refresh)
    window.addEventListener("storage", onStorage)
    refresh()
  }
  listeners.add(notify)
  return () => {
    listeners.delete(notify)
    if (!listeners.size) {
      window.removeEventListener("focus", refresh)
      window.removeEventListener("storage", onStorage)
    }
  }
}

export function useProfile(): { ready: boolean; profile: LocalProfile | null } {
  const account = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
  return useMemo(() => ({ ready: account !== undefined, profile: account ?? null }), [account])
}
