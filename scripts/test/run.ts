import { spawnSync } from "node:child_process"
import { createRequire } from "node:module"
import path from "node:path"

// Uso: npm test (tsx scripts/test/run.ts)
const require = createRequire(import.meta.url)
const tsxCli = require.resolve("tsx/cli")

const suites = [
  "scripts/test/match.ts",
  "scripts/test/job-search.ts",
  "scripts/test/calculators.ts",
  "scripts/test/ingesta.ts",
  "scripts/test/ingesta-v7.ts",
  "scripts/test/ai-security.ts",
  "scripts/test/seo.ts",
  "scripts/test/encaje.ts",
  "scripts/test/v8.ts",
  "scripts/test/v8c.ts",
  "scripts/test/empresas.ts",
  "scripts/test/logos.ts",
  "scripts/test/v9.ts",
  "scripts/test/v11.ts",
  "scripts/test/job-posting-validate.ts",
  "scripts/test/v12.ts",
]

for (const suite of suites) {
  const absPath = path.resolve(process.cwd(), suite)
  console.log(`\n==> Ejecutando ${suite}...`)
  const res = spawnSync(process.execPath, [tsxCli, "--conditions=react-server", absPath], {
    stdio: "inherit",
    env: process.env,
  })
  if (res.error) {
    console.error(`Error al ejecutar ${suite}:`, res.error)
    process.exit(1)
  }
  if (res.status !== 0) {
    console.error(`Fallo en ${suite} (código ${res.status ?? 1}).`)
    process.exit(res.status ?? 1)
  }
}

console.log("\nTodas las suites de prueba pasaron correctamente.")
