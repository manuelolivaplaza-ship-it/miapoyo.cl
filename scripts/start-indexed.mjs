// Levanta `next start` con el interruptor de indexación encendido, para auditorías locales
// (Lighthouse SEO, scripts/seo/audit.ts). No usar en staging.
import { spawn } from "node:child_process"

const child = spawn("npx", ["next", "start"], {
  stdio: "inherit",
  shell: true,
  env: { ...process.env, MIAPOYO_INDEXING: "on" },
})
child.on("exit", (code) => process.exit(code ?? 0))
