// Genera public/vendor/pdf-icons/regular.json: nombre del ícono -> trazado SVG (peso "regular", viewBox 0 0 256 256)
// a partir de phosphor-icons-react-pdf. Las plantillas PDF y el selector de íconos leen este JSON en vez de
// empaquetar los 1.512 íconos en sus 6 pesos. Uso (después de actualizar phosphor-icons-react-pdf):
//   node scripts/reactive-resume/pdf-icons.mjs
import fs from "node:fs"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "../..")
const dist = path.join(root, "node_modules/phosphor-icons-react-pdf/dist")
const target = path.join(root, "public/vendor/pdf-icons/regular.json")

const index = fs.readFileSync(path.join(dist, "Icon.es.js"), "utf8")

// import { AcornIcon as te } from "./icons/Acorn.es.js";
const fileByLocal = new Map()
for (const match of index.matchAll(/import \{ \w+ as ([\w$]+) \} from "\.\/icons\/([\w-]+)\.es\.js";/g)) {
  fileByLocal.set(match[1], match[2])
}

// Mapa nombre -> componente: `acorn: te,` o `"address-book": ne,`
const mapStart = index.lastIndexOf("= {")
const mapBody = index.slice(mapStart, index.indexOf("}", mapStart))
const entries = [...mapBody.matchAll(/^\s*(?:"([\w-]+)"|([\w$]+)):\s*([\w$]+),?$/gm)].map((match) => [match[1] ?? match[2], match[3]])

const regularTemplate = /viewBox: "0 0 256 256",\s*fill: r,\s*width: i,\s*height: i,\s*\.\.\.a,\s*children: \/\* @__PURE__ \*\/ e\(t, \{ d: "([^"]+)" \}\)/

const icons = {}
for (const [name, local] of entries) {
  const file = fileByLocal.get(local)
  if (!file) throw new Error(`Sin archivo para el ícono ${name} (${local})`)
  const source = fs.readFileSync(path.join(dist, "regular", `${file}.es.js`), "utf8")
  const match = source.match(regularTemplate)
  // El script asume un único <Path> con el mismo <Svg> que el componente original; si cambia, hay que revisar Icon.
  if (!match || (source.match(/\bd: "/g) ?? []).length !== 1) throw new Error(`Formato inesperado en regular/${file}.es.js`)
  icons[name] = match[1]
}

if (Object.keys(icons).length < 1500) throw new Error(`Solo se leyeron ${Object.keys(icons).length} íconos`)

const sorted = Object.fromEntries(Object.entries(icons).sort(([a], [b]) => a.localeCompare(b)))
fs.mkdirSync(path.dirname(target), { recursive: true })
fs.writeFileSync(target, JSON.stringify(sorted))
console.log(`${Object.keys(sorted).length} íconos -> ${path.relative(root, target)} (${(fs.statSync(target).size / 1024).toFixed(0)} KB)`)
