"use client"

import { useMemo, useSyncExternalStore } from "react"
import { getAccount, serverAccount, subscribeAccount } from "@/lib/account/session"
import { CHANGE_EVENT, parseAlerts, parseInbox, readRaw, STORAGE_KEYS } from "./store"
import type { InboxItem, JobAlert, LocalProfile } from "./types"

function subscribe(onChange: () => void) {
  const unsubscribe = subscribeAccount(onChange)
  window.addEventListener(CHANGE_EVENT, onChange)
  window.addEventListener("storage", onChange)
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange)
    window.removeEventListener("storage", onChange)
    unsubscribe()
  }
}

/** undefined en el servidor y durante la hidratación; luego el valor real (o null). */
function useRaw(key: string): string | null | undefined {
  return useSyncExternalStore(subscribe, () => readRaw(key), () => undefined)
}

export function useProfile(): { ready: boolean; profile: LocalProfile | null } {
  const account = useSyncExternalStore(subscribeAccount, getAccount, serverAccount)
  return useMemo(() => ({ ready: account !== undefined, profile: account ?? null }), [account])
}

export function useAlerts(): { ready: boolean; alerts: JobAlert[] } {
  const raw = useRaw(STORAGE_KEYS.alerts)
  return useMemo(() => ({ ready: raw !== undefined, alerts: parseAlerts(raw) }), [raw])
}

export function useInbox(): { ready: boolean; items: InboxItem[] } {
  const raw = useRaw(STORAGE_KEYS.inbox)
  return useMemo(() => ({ ready: raw !== undefined, items: parseInbox(raw) }), [raw])
}
