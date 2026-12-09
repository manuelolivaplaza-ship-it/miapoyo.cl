import "server-only"

import fs from "node:fs/promises"
import path from "node:path"
import empresasContratandoJson from "@/data/config/empresas-contratando.json"

export interface HiringCompanyEntry {
  slug: string
  nombre: string
  sector: string
  region?: string
  url_vacantes: string
  plataforma: string
  origen_enlace: string
  verificado_en: string
  estado: "visible" | "oculto" | "retirado"
  fallos_consecutivos?: number
}

function normalizeHost(raw: string): string {
  return raw.trim().toLowerCase().replace(/^www\./, "").replace(/\.$/, "")
}

async function loadExcludedHosts(): Promise<Set<string>> {
  const excluded = new Set<string>()

  try {
    const raw = await fs.readFile(path.join(process.cwd(), "data/config/removed-urls.json"), "utf8")
    const parsed = JSON.parse(raw) as unknown[]
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        const d = typeof item === "string" ? item : (item as { domain?: string })?.domain
        if (typeof d === "string" && d.trim() && !d.includes("://")) {
          excluded.add(normalizeHost(d))
        }
      }
    }
  } catch {
    // Archivo ausente o invalido
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const serviceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()

  if (supabaseUrl && serviceKey) {
    try {
      const endpoint = new URL(`${supabaseUrl.replace(/\/+$/, "")}/rest/v1/miapoyo_source_optouts`)
      endpoint.searchParams.set("select", "domain,status,expires_at")
      endpoint.searchParams.set("status", "in.(pending,confirmed)")
      endpoint.searchParams.set("limit", "1000")
      const res = await fetch(endpoint, {
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(3000),
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          Accept: "application/json",
        },
      })
      if (res.ok) {
        const rows = (await res.json()) as Array<{ domain?: string; status?: string; expires_at?: string }>
        const now = Date.now()
        for (const r of rows) {
          if (!r.domain) continue
          if (r.status === "pending" && r.expires_at) {
            const exp = Date.parse(r.expires_at)
            if (Number.isFinite(exp) && exp <= now) continue
          }
          excluded.add(normalizeHost(r.domain))
        }
      }
    } catch {
      // No interrumpe si falla consulta de opt-out
    }
  }

  return excluded
}

function matchesExcludedHost(url: string, excluded: Set<string>): boolean {
  if (excluded.size === 0) return false
  try {
    const host = normalizeHost(new URL(url).hostname)
    for (const dom of excluded) {
      if (host === dom || host.endsWith(`.${dom}`)) return true
    }
  } catch {
    return false
  }
  return false
}

export async function getVisibleHiringCompanies(): Promise<HiringCompanyEntry[]> {
  const excluded = await loadExcludedHosts()
  const list = Array.isArray(empresasContratandoJson) ? (empresasContratandoJson as HiringCompanyEntry[]) : []
  return list
    .filter((entry) => {
      if (entry.estado !== "visible") return false
      if (matchesExcludedHost(entry.url_vacantes, excluded)) return false
      if (matchesExcludedHost(entry.origen_enlace, excluded)) return false
      return true
    })
    .map((entry) => ({
      ...entry,
      url_vacantes: /trabajando\.c/i.test(entry.url_vacantes || "") ? "" : entry.url_vacantes,
    }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es-CL"))
}
