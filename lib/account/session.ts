import type { LocalProfile } from "@/lib/alerts/types"
import { parseProfile } from "./parse-profile"

const SESSION_CHANGE = "miapoyo:account-change"
const listeners = new Set<() => void>()
let profile: LocalProfile | null | undefined
let version = 0
let pending: Promise<void> | undefined

export const getAccount = () => profile
export const serverAccount = () => undefined

export function setAccount(next: LocalProfile | null, broadcast = false) {
  version += 1
  profile = next
  listeners.forEach((notify) => notify())
  if (broadcast) {
    try { window.localStorage.setItem(SESSION_CHANGE, crypto.randomUUID()) } catch { /* Storage opcional. */ }
  }
}

// Si el servidor devuelve lo mismo, se conserva el objeto: así un refresco al volver a la pestaña no reinicia efectos que dependen del perfil.
function keepIfSame(next: LocalProfile | null) {
  return next && profile && JSON.stringify(next) === JSON.stringify(profile) ? profile : next
}

function refresh() {
  if (pending) return
  const currentVersion = version
  pending = fetch("/api/cuenta", { cache: "no-store" }).then(async (response) => {
    if (response.ok) {
      const body = await response.json()
      if (version === currentVersion) setAccount(keepIfSame(parseProfile(body.profile)))
    }
  }).catch(() => undefined).finally(() => {
    pending = undefined
    if (version === currentVersion && profile === undefined) setAccount(null)
  })
}

function onStorage(event: StorageEvent) {
  if (event.key !== SESSION_CHANGE) return
  version += 1
  if (pending) void pending.then(refresh)
  else refresh()
}

export function subscribeAccount(notify: () => void) {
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

export async function accountRequest<T>(url: string, options?: RequestInit): Promise<T> {
  const headers = new Headers(options?.headers)
  if (profile?.id && !headers.has("x-miapoyo-account")) headers.set("x-miapoyo-account", profile.id)
  const response = await fetch(url, { cache: "no-store", ...options, headers }).catch(() => {
    throw new Error("No pudimos conectar. Revisa tu conexión e intenta de nuevo.")
  })
  const body = await response.json().catch(() => null)
  if (response.status === 401 || response.status === 409) refresh()
  if (!response.ok) throw new Error(body?.message ?? "No pudimos completar la solicitud. Intenta de nuevo.")
  return body as T
}

export async function updateAccountProfile(changes: Partial<Omit<LocalProfile, "id" | "createdAt" | "updatedAt" | "email">>) {
  const owner = profile?.id
  const body = await accountRequest<{ profile: LocalProfile }>("/api/cuenta", {
    method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(changes),
  })
  if (profile?.id === owner) setAccount(body.profile, true)
}
