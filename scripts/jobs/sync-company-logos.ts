import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { gzipSync } from "node:zlib"
import { createClient } from "@supabase/supabase-js"
import empresasContratandoJson from "../../data/config/empresas-contratando.json"
import { slugifyCompany } from "../../lib/jobs/catalog-normalize"
import { getDefaultSeedSources } from "../../lib/jobs/seed-sources"
import { fetchFromSourceAdapter, fetchHimalayas } from "../../workers/ingesta/adapters"
import {
  buildLogoInputsFromSnapshot,
  computeLogoCoverageReport,
  syncCompanyLogos,
} from "../../workers/ingesta/logos"
import type { SnapshotPayload } from "../../workers/ingesta/types"

const SNAPSHOT_PATH = resolve(process.cwd(), "data/generated/jobs-snapshot.json")
const PUBLIC_LOGOS_DIR = resolve(process.cwd(), "public/company-logos")

async function collectApiExtras() {
  const extras = new Map<string, { apiLogoUrl?: string; companyWebsite?: string }>()
  const sources = getDefaultSeedSources({ includePublicApis: true }).filter((s) =>
    ["getonboard", "jobicy", "himalayas"].includes(s.id),
  )

  for (const src of sources) {
    try {
      const res = src.id === "himalayas" ? await fetchHimalayas({ bypassCache: true }) : await fetchFromSourceAdapter(src)
      if (res.status !== "ok") continue
      for (const job of res.jobs) {
        const companyName = job.company?.trim()
        const slug = companyName ? slugifyCompany(companyName) || "" : ""
        if (!slug || slug === "get-on-board") continue
        if (!job.companyLogoUrl && !job.companyWebsite) continue
        const prev = extras.get(slug) ?? {}
        extras.set(slug, {
          apiLogoUrl: prev.apiLogoUrl || job.companyLogoUrl,
          companyWebsite: prev.companyWebsite || job.companyWebsite,
        })
      }
    } catch (err) {
      console.warn(`[logos:sync] No se pudo consultar ${src.id}: ${err instanceof Error ? err.message : String(err)}`)
    }
  }
  return extras
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1))
  return sorted[idx]
}

async function main() {
  if (!existsSync(SNAPSHOT_PATH)) {
    throw new Error(`No existe ${SNAPSHOT_PATH}`)
  }

  const localPublic = process.argv.includes("--local-public") || !process.env.SUPABASE_SERVICE_ROLE_KEY
  const forceRefresh = process.argv.includes("--force")

  const snap = JSON.parse(readFileSync(SNAPSHOT_PATH, "utf8")) as SnapshotPayload
  const sources = getDefaultSeedSources({ includePublicApis: true })

  console.log(`[logos:sync] Snapshot: ${snap.offers.length} avisos. Consultando APIs públicas para metadata de logos...`)
  const apiExtras = await collectApiExtras()
  console.log(`[logos:sync] Metadata API obtenida para ${apiExtras.size} empresas.`)

  const snapshotInputs = buildLogoInputsFromSnapshot(snap.offers, sources, apiExtras)
  const snapshotSlugs = new Set(snapshotInputs.map((i) => i.companySlug))

  // Agregar empresas del directorio empresas-contratando.json que no estén en el snapshot
  const hiringList = Array.isArray(empresasContratandoJson)
    ? (empresasContratandoJson as Array<{
        slug: string
        nombre: string
        url_vacantes: string
        plataforma: string
        estado: string
      }>)
    : []
  for (const h of hiringList) {
    if (h.estado !== "visible" || !h.slug || snapshotSlugs.has(h.slug)) continue
    snapshotInputs.push({
      companySlug: h.slug,
      companyName: h.nombre,
      sourceId: `dir-${h.plataforma.toLowerCase()}`,
      ats: h.plataforma.toLowerCase(),
      applyUrl: h.url_vacantes,
      sourceEndpoint: h.url_vacantes,
    })
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  const supabase =
    !localPublic && supabaseUrl && serviceKey
      ? createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
      : null

  const { companyLogos, excludedLogoDomains, stats } = await syncCompanyLogos(snapshotInputs, {
    supabase,
    localPublic,
    forceRefresh,
    concurrency: 6,
  })

  // Guardar solo entradas del snapshot en snapshot.companyLogos + directorio si tienen logo
  const nextPayload: SnapshotPayload = {
    ...snap,
    companyLogos,
    ...(excludedLogoDomains.length > 0 ? { excludedLogoDomains } : {}),
  }
  const json = JSON.stringify(nextPayload)
  const gzipBytes = gzipSync(Buffer.from(json, "utf8")).length
  writeFileSync(SNAPSHOT_PATH, json, "utf8")

  const coverage = computeLogoCoverageReport(snap.offers, companyLogos)

  // Medir tamaños reales de los WebP generados
  const sizes96: number[] = []
  const sizes192: number[] = []
  for (const [slug, entry] of Object.entries(companyLogos)) {
    if (entry.url96.startsWith("/company-logos/")) {
      const f96 = resolve(PUBLIC_LOGOS_DIR, `${slug}-96.webp`)
      const f192 = resolve(PUBLIC_LOGOS_DIR, `${slug}-192.webp`)
      if (existsSync(f96)) sizes96.push(statSync(f96).size)
      if (existsSync(f192)) sizes192.push(statSync(f192).size)
    }
  }
  sizes96.sort((a, b) => a - b)
  sizes192.sort((a, b) => a - b)

  console.log("\n=== COBERTURA DE LOGOS (BASE 263 EMPRESAS) ===")
  console.log(
    JSON.stringify(
      {
        stats,
        coverage,
        snapshotGzipBytes: gzipBytes,
        webp96: {
          count: sizes96.length,
          maxBytes: sizes96[sizes96.length - 1] ?? 0,
          p95Bytes: percentile(sizes96, 95),
        },
        webp192: {
          count: sizes192.length,
          maxBytes: sizes192[sizes192.length - 1] ?? 0,
          p95Bytes: percentile(sizes192, 95),
        },
      },
      null,
      2,
    ),
  )
}

main().catch((err) => {
  console.error("[logos:sync] Error fatal:", err)
  process.exit(1)
})
