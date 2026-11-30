/**
 * Presupuesto de JS de cliente inicial: 150 KB comprimidos (gzip) por ruta.
 *
 *   npm run build && npm run perf:budget
 *
 * Lee .next/diagnostics/route-bundle-stats.json (lo emite `next build` en Next 16) con los chunks
 * del primer render de cada ruta, los comprime con gzip y compara con el presupuesto.
 * Sale con código 1 si alguna ruta lo supera.
 */
import fs from "node:fs"
import path from "node:path"
import zlib from "node:zlib"

const BUDGET_KB = Number(process.env.JS_BUDGET_KB ?? 150)
const ROOT = process.cwd()
const statsFile = path.join(ROOT, ".next/diagnostics/route-bundle-stats.json")

if (!fs.existsSync(statsFile)) {
  console.error("Falta .next/diagnostics/route-bundle-stats.json. Corre `npm run build` primero.")
  process.exit(1)
}

interface RouteStat {
  route: string
  firstLoadChunkPaths: string[]
}

const stats: RouteStat[] = JSON.parse(fs.readFileSync(statsFile, "utf8"))
const gzCache = new Map<string, number>()
const gzipSize = (rel: string) => {
  const file = path.join(ROOT, rel.split("\\").join("/"))
  if (!gzCache.has(file)) gzCache.set(file, zlib.gzipSync(fs.readFileSync(file), { level: 9 }).length)
  return gzCache.get(file)!
}

const rows = stats
  .map((s) => ({
    route: s.route,
    kb: [...new Set(s.firstLoadChunkPaths)].filter((p) => p.endsWith(".js")).reduce((sum, p) => sum + gzipSize(p), 0) / 1024,
  }))
  .sort((a, b) => b.kb - a.kb)

let over = 0
for (const r of rows) {
  const bad = r.kb > BUDGET_KB
  if (bad) over++
  console.log(`${bad ? "SOBRE " : "ok    "} ${r.kb.toFixed(1).padStart(7)} KB  ${r.route}`)
}
console.log(`\nPresupuesto: ${BUDGET_KB} KB gzip por ruta. Rutas sobre el presupuesto: ${over} de ${rows.length}.`)
process.exit(over > 0 ? 1 : 0)
