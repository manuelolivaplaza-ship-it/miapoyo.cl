import { readFileSync, writeFileSync } from "node:fs"
import path from "node:path"
import { createClient } from "@supabase/supabase-js"
import encajeConfig from "../../data/config/encaje.json"

// Ajusta los pesos del puntaje de encaje con las señales de feedback (miapoyo_fit_feedback):
// guardar y clic en postular son positivas; «no me interesa» es negativa. Ajusta una regresión
// logística sobre los componentes (0–1) del puntaje, con coeficientes no negativos, y mezcla el
// resultado con los pesos actuales (feedback.blend). Con menos de feedback.minSignals señales no
// propone nada.
//
// Uso:
//   npm run encaje:ajustar-pesos                 (lee Supabase con la service role y solo muestra)
//   npm run encaje:ajustar-pesos -- --aplicar    (además escribe data/config/encaje.json)
//   npm run encaje:ajustar-pesos -- --archivo señales.json   (filas exportadas, sin Supabase)

type Component = "skills" | "occupation" | "seniority" | "location" | "salary" | "education"
const COMPONENTS: Component[] = ["skills", "occupation", "seniority", "location", "salary", "education"]

interface Row {
  signal: "guardar" | "no_me_interesa" | "postular"
  components: Partial<Record<Component, number>>
}

const args = process.argv.slice(2)
const apply = args.includes("--aplicar")
const fileArg = args.indexOf("--archivo")

async function loadRows(): Promise<Row[]> {
  if (fileArg >= 0) {
    return JSON.parse(readFileSync(path.resolve(process.cwd(), args[fileArg + 1]), "utf8")) as Row[]
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !key) throw new Error("Falta NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY (o usa --archivo).")
  const supabase = createClient(url, key, { auth: { persistSession: false } })
  const rows: Row[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from("miapoyo_fit_feedback")
      .select("signal, components")
      .order("id")
      .range(from, from + 999)
    if (error) throw new Error(error.message)
    rows.push(...((data ?? []) as Row[]))
    if (!data || data.length < 1000) break
  }
  return rows
}

function fit(rows: Row[]) {
  // Componentes ausentes (-1) se imputan con la media de los presentes.
  const means = COMPONENTS.map((c) => {
    const vals = rows.map((r) => r.components[c]).filter((v): v is number => typeof v === "number" && v >= 0)
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0.5
  })
  const X = rows.map((r) => COMPONENTS.map((c, i) => {
    const v = r.components[c]
    return typeof v === "number" && v >= 0 ? v : means[i]
  }))
  const y = rows.map((r) => (r.signal === "no_me_interesa" ? 0 : 1))
  const w = COMPONENTS.map(() => 1)
  let b = 0
  const lr = 0.5
  const l2 = 0.01
  for (let epoch = 0; epoch < 3000; epoch++) {
    const grad = w.map(() => 0)
    let gb = 0
    for (let n = 0; n < X.length; n++) {
      const z = b + X[n].reduce((acc, x, i) => acc + x * w[i], 0)
      const err = 1 / (1 + Math.exp(-z)) - y[n]
      for (let i = 0; i < w.length; i++) grad[i] += err * X[n][i]
      gb += err
    }
    for (let i = 0; i < w.length; i++) w[i] = Math.max(0, w[i] - lr * (grad[i] / X.length + l2 * w[i]))
    b -= lr * (gb / X.length)
  }
  return w
}

async function main() {
  const rows = (await loadRows()).filter((r) => r.components && typeof r.components === "object")
  const positives = rows.filter((r) => r.signal !== "no_me_interesa").length
  console.log(`Señales: ${rows.length} (${positives} positivas, ${rows.length - positives} negativas).`)
  if (rows.length < encajeConfig.feedback.minSignals || positives === 0 || positives === rows.length) {
    console.log(`Se necesitan al menos ${encajeConfig.feedback.minSignals} señales con ambos tipos para proponer pesos.`)
    return
  }
  const coef = fit(rows)
  const sum = coef.reduce((a, b) => a + b, 0) || 1
  const learned = coef.map((c) => (c / sum) * 100)
  const current = COMPONENTS.map((c) => encajeConfig.weights[c])
  const blend = encajeConfig.feedback.blend
  const mixed = current.map((c, i) => Math.max(encajeConfig.feedback.minWeight, (1 - blend) * c + blend * learned[i]))
  const total = mixed.reduce((a, b) => a + b, 0)
  const proposal = Object.fromEntries(COMPONENTS.map((c, i) => [c, Math.round((mixed[i] / total) * 1000) / 10])) as Record<Component, number>

  console.table(
    COMPONENTS.map((c, i) => ({ componente: c, actual: current[i], aprendido: Math.round(learned[i] * 10) / 10, propuesto: proposal[c] })),
  )
  if (!apply) {
    console.log("Sin cambios (usa --aplicar para escribir data/config/encaje.json).")
    return
  }
  const file = path.resolve(process.cwd(), "data/config/encaje.json")
  const config = JSON.parse(readFileSync(file, "utf8")) as typeof encajeConfig
  config.weights = proposal
  config.version = `${config.version.replace(/\+fb\d+$/, "")}+fb${new Date().toISOString().slice(0, 10).replace(/-/g, "")}`
  writeFileSync(file, `${JSON.stringify(config, null, 2)}\n`, "utf8")
  console.log(`Pesos escritos (versión ${config.version}). Los cachés de puntaje se invalidan solos.`)
}

main().catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})
