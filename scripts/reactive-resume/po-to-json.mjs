// Convierte la traducción oficial de Reactive Resume (es-ES.po) en el catálogo JSON que usa el
// adaptador de Lingui de MiApoyo (vendor/reactive-resume/shims). Uso:
//   node scripts/reactive-resume/po-to-json.mjs
import fs from "node:fs"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "../..")
const source = path.join(root, "vendor/reactive-resume/web/es-ES.po")
const target = path.join(root, "vendor/reactive-resume/shims/es-catalog.json")

const unquote = (line) => JSON.parse(line.trim().replace(/^(msgid|msgstr)\s+/, ""))

const catalog = {}
let current = null
let field = null
const flush = () => {
  // El es-ES.po original trae algún marcador de conflicto de Git pegado a la traducción («<<<<<<< HEAD»).
  const clean = current?.msgstr.split(/<{7}|={7}|>{7}/)[0].trim()
  if (current && current.msgid && clean) catalog[current.msgid] = clean
  current = null
}

for (const raw of fs.readFileSync(source, "utf8").split(/\r?\n/)) {
  const line = raw.trim()
  if (line.startsWith("#~")) continue
  if (line.startsWith("msgid ")) {
    flush()
    current = { msgid: unquote(line), msgstr: "" }
    field = "msgid"
  } else if (line.startsWith("msgstr ")) {
    if (current) current.msgstr = unquote(line)
    field = "msgstr"
  } else if (line.startsWith('"') && current && field) {
    current[field] += JSON.parse(line)
  } else if (!line) {
    flush()
  }
}
flush()

fs.mkdirSync(path.dirname(target), { recursive: true })
fs.writeFileSync(target, JSON.stringify(catalog, null, 0) + "\n")
console.log(`${Object.keys(catalog).length} mensajes → ${path.relative(root, target)}`)
