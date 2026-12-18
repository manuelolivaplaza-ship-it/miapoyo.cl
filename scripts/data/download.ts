/**
 * Descarga los archivos oficiales listados en data/config/descargas.json a data/raw/
 * (carpeta ignorada en git). Solo dominios oficiales autorizados.
 *
 *   npm run data:download
 *   npm run data:download -- --source=mifuturo-sies
 *
 * Al publicarse un periodo nuevo, actualiza la URL en descargas.json (la página de origen
 * está en `page`), corre la descarga y luego `npm run data:all` o `npm run data:sies`.
 */
import crypto from "node:crypto"
import fs from "node:fs"
import path from "node:path"

interface Download {
  sourceId: string
  file: string
  url: string
  page: string
}

interface ManifestEntry {
  sourceId: string
  file: string
  url: string
  page: string
  sha256: string
  bytes: number
  downloadedAt: string
}

const ALLOWED_HOSTS = ["www.ine.gob.cl", "ine.gob.cl", "www.mifuturo.cl", "mifuturo.cl"]
const list: Download[] = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data/config/descargas.json"), "utf8"))

function subDirForSource(sourceId: string): string {
  if (sourceId === "mifuturo-sies") return "sies"
  if (sourceId.startsWith("ine-")) return "ine"
  return sourceId.replace(/[^a-z0-9-]/gi, "-")
}

function parseSourceFilter(argv: string[]): string | null {
  for (const arg of argv) {
    if (arg.startsWith("--source=")) return arg.slice("--source=".length).trim() || null
  }
  const idx = argv.indexOf("--source")
  if (idx >= 0 && argv[idx + 1]) return argv[idx + 1].trim()
  return null
}

async function main() {
  const sourceFilter = parseSourceFilter(process.argv.slice(2))
  const targets = sourceFilter ? list.filter((d) => d.sourceId === sourceFilter) : list
  if (targets.length === 0) {
    throw new Error(`No hay descargas configuradas para sourceId="${sourceFilter}"`)
  }

  const today = new Date().toISOString().slice(0, 10)
  const manifestsByDir = new Map<string, Record<string, ManifestEntry>>()

  for (const d of targets) {
    const host = new URL(d.url).host
    if (!ALLOWED_HOSTS.includes(host)) throw new Error(`Host no autorizado: ${host}`)

    const outDir = path.join(process.cwd(), "data/raw", subDirForSource(d.sourceId))
    fs.mkdirSync(outDir, { recursive: true })

    const manifestPath = path.join(outDir, "manifest.json")
    if (!manifestsByDir.has(outDir)) {
      let existing: Record<string, ManifestEntry> = {}
      if (fs.existsSync(manifestPath)) {
        try {
          existing = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as Record<string, ManifestEntry>
        } catch {
          existing = {}
        }
      }
      manifestsByDir.set(outDir, existing)
    }

    const res = await fetch(d.url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; data-pipeline)" } })
    const type = res.headers.get("content-type") ?? ""
    if (!res.ok || type.includes("text/html")) {
      console.error(`FALLÓ ${d.file}: HTTP ${res.status} (${type}). Revisa la URL en ${d.page}`)
      process.exitCode = 1
      continue
    }

    const buf = Buffer.from(await res.arrayBuffer())
    const sha256 = crypto.createHash("sha256").update(buf).digest("hex")
    fs.writeFileSync(path.join(outDir, d.file), buf)

    const manifest = manifestsByDir.get(outDir)!
    const prev = manifest[d.file]
    const downloadedAt = prev && prev.sha256 === sha256 ? prev.downloadedAt : today
    manifest[d.file] = {
      sourceId: d.sourceId,
      file: d.file,
      url: d.url,
      page: d.page,
      sha256,
      bytes: buf.length,
      downloadedAt,
    }
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n")

    console.log(`ok ${subDirForSource(d.sourceId)}/${d.file} (${(buf.length / 1e6).toFixed(2)} MB, sha256:${sha256.slice(0, 8)}...${sha256.slice(-4)})`)
  }
}

void main()
