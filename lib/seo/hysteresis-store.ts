import "server-only"

import { evaluateHysteresisIndexing, INDEXING_THRESHOLDS } from "./indexing"

export interface HysteresisRecord {
  path: string
  first_above_threshold_at: string | null
  last_above_threshold_at: string | null
  currently_indexed: boolean
  updated_at: string
}

function supabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  return url && key ? { url: url.replace(/\/+$/, ""), key } : null
}

export async function loadHysteresisMap(paths?: string[]): Promise<Map<string, HysteresisRecord>> {
  const map = new Map<string, HysteresisRecord>()
  const db = supabaseConfig()
  if (!db) return map

  try {
    const endpoint = new URL(`${db.url}/rest/v1/miapoyo_indexing_hysteresis`)
    endpoint.searchParams.set("select", "path,first_above_threshold_at,last_above_threshold_at,currently_indexed,updated_at")
    if (paths && paths.length > 0 && paths.length <= 100) {
      endpoint.searchParams.set("path", `in.(${paths.map((p) => `"${p}"`).join(",")})`)
    } else {
      endpoint.searchParams.set("limit", "2000")
    }
    const res = await fetch(endpoint, {
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
      headers: {
        apikey: db.key,
        Authorization: `Bearer ${db.key}`,
        Accept: "application/json",
      },
    })
    if (!res.ok) return map
    const rows = (await res.json()) as HysteresisRecord[]
    if (Array.isArray(rows)) {
      for (const r of rows) {
        if (r?.path) map.set(r.path, r)
      }
    }
  } catch {
    // Fallback sin base de datos
  }
  return map
}

export async function evaluateAndPersistFacetHysteresis(input: {
  path: string
  activeCount: number
  threshold: number
  deindexThreshold?: number
  now?: Date
  topEmployerShare?: number
  maxEmployerShare?: number
  forceIndex?: boolean
}): Promise<boolean> {
  const now = input.now ?? new Date()
  const nowIso = now.toISOString()
  const map = await loadHysteresisMap([input.path])
  const prev = map.get(input.path)
  const deindexThreshold = input.deindexThreshold ?? INDEXING_THRESHOLDS.deindexBelowOffers

  const result = evaluateHysteresisIndexing({
    activeCount: input.activeCount,
    threshold: input.threshold,
    deindexThreshold,
    previouslyIndexed: prev?.currently_indexed,
    lastMetThresholdAt: prev?.last_above_threshold_at,
    now,
    topEmployerShare: input.topEmployerShare,
    maxEmployerShare: input.maxEmployerShare,
    forceIndex: input.forceIndex,
  })

  const db = supabaseConfig()
  if (db) {
    const concentrated = result.reason === "employer_concentration"
    const shouldBumpLast =
      !concentrated &&
      (Boolean(input.forceIndex) ||
        input.activeCount >= input.threshold ||
        (Boolean(prev?.currently_indexed) && input.activeCount >= deindexThreshold))
    const row = {
      path: input.path,
      first_above_threshold_at:
        prev?.first_above_threshold_at ?? (!concentrated && input.activeCount >= input.threshold ? nowIso : null),
      last_above_threshold_at: shouldBumpLast ? nowIso : (prev?.last_above_threshold_at ?? null),
      currently_indexed: result.indexable,
      updated_at: nowIso,
    }
    fetch(`${db.url}/rest/v1/miapoyo_indexing_hysteresis?on_conflict=path`, {
      method: "POST",
      headers: {
        apikey: db.key,
        Authorization: `Bearer ${db.key}`,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates",
      },
      body: JSON.stringify(row),
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
    }).catch(() => undefined)
  }

  return result.indexable
}
