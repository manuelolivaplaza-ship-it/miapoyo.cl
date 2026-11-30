/**
 * Descarga los archivos oficiales listados en data/config/descargas.json a data/raw/ine/
 * (carpeta ignorada en git). Solo dominios oficiales autorizados.
 *
 *   npm run data:download
 *
 * Al publicarse un periodo nuevo, actualiza la URL en descargas.json (la página de origen
 * está en `page`), corre la descarga y luego `npm run data:all`.
 */
import fs from "node:fs"
import path from "node:path"

interface Download {
  sourceId: string
  file: string
  url: string
  page: string
}

const ALLOWED_HOSTS = ["www.ine.gob.cl", "ine.gob.cl"]
const list: Download[] = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data/config/descargas.json"), "utf8"))
const outDir = path.join(process.cwd(), "data/raw/ine")
fs.mkdirSync(outDir, { recursive: true })

async function main() {
for (const d of list) {
  const host = new URL(d.url).host
  if (!ALLOWED_HOSTS.includes(host)) throw new Error(`Host no autorizado: ${host}`)
  const res = await fetch(d.url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; data-pipeline)" } })
  const type = res.headers.get("content-type") ?? ""
  if (!res.ok || type.includes("text/html")) {
    console.error(`FALLÓ ${d.file}: HTTP ${res.status} (${type}). Revisa la URL en ${d.page}`)
    process.exitCode = 1
    continue
  }
  const buf = Buffer.from(await res.arrayBuffer())
  fs.writeFileSync(path.join(outDir, d.file), buf)
  console.log(`ok ${d.file} (${(buf.length / 1e6).toFixed(1)} MB)`)
}
}

void main()
