"use client"

import { useEffect, useState } from "react"
import type { SearchCatalog } from "./catalog-model"

let inFlight: Promise<SearchCatalog> | null = null
let snapshot: { value: SearchCatalog; until: number } | null = null

export function requestCatalog() {
  if (snapshot && snapshot.until > Date.now()) return Promise.resolve(snapshot.value)
  if (inFlight) return inFlight
  inFlight = fetch("/api/empleos/catalogo", { cache: "no-store" }).then(async (response) => {
    if (!response.ok) throw new Error("catalogo")
    const value = (await response.json()) as SearchCatalog
    snapshot = { value, until: Date.now() + 60_000 }
    return value
  }).finally(() => { inFlight = null })
  return inFlight
}

export function useCatalog(active = true) {
  const [value, setValue] = useState<SearchCatalog | null>(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    if (!active) return
    let current = true
    const poll = () => {
      requestCatalog().then((catalog) => {
        if (!current) return
        setValue(catalog)
        setError(false)
      }).catch(() => { if (current) setError(true) })
    }
    poll()
    const timer = window.setInterval(poll, 5 * 60_000)
    window.addEventListener("focus", poll)
    return () => {
      current = false
      window.clearInterval(timer)
      window.removeEventListener("focus", poll)
    }
  }, [active])
  return { catalog: value, error }
}
