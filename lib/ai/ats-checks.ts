import "server-only"
import type { Cargo } from "@/lib/data/schema"
import type { RedactionCounts } from "@/lib/privacy/redact"
import type { AtsCheck } from "./cv-types"
import { cargoTerms, normalize } from "./match"

// Revisión de legibilidad hecha con reglas de texto, sin IA. No imita ningún sistema ATS real
// ni entrega un puntaje: cada punto dice qué buscamos y qué encontramos.

const SECTIONS: { id: string; label: string; re: RegExp; required: boolean }[] = [
  { id: "perfil", label: "Perfil o resumen", re: /^(perfil|perfil profesional|resumen|resumen profesional|objetivo|objetivo profesional|sobre mi|presentacion)\b/, required: false },
  { id: "experiencia", label: "Experiencia", re: /^(experiencia|experiencia laboral|experiencia profesional|trayectoria|trayectoria laboral|historial laboral|antecedentes laborales)\b/, required: true },
  { id: "educacion", label: "Educación", re: /^(educacion|formacion|formacion academica|estudios|antecedentes academicos|educacion y formacion)\b/, required: true },
  { id: "habilidades", label: "Habilidades o herramientas", re: /^(habilidades|competencias|conocimientos|herramientas|skills|conocimientos informaticos|habilidades tecnicas)\b/, required: true },
  { id: "idiomas", label: "Idiomas", re: /^(idiomas|idioma)\b/, required: false },
  { id: "cursos", label: "Cursos y certificaciones", re: /^(cursos|certificaciones|capacitaciones|cursos y certificaciones|capacitacion)\b/, required: false },
]

const MONTH = "(?:ene(?:ro)?|feb(?:rero)?|mar(?:zo)?|abr(?:il)?|may(?:o)?|jun(?:io)?|jul(?:io)?|ago(?:sto)?|sep(?:t|tiembre)?|oct(?:ubre)?|nov(?:iembre)?|dic(?:iembre)?)"
const RE_TEXT_DATE = new RegExp(`\\b${MONTH}\\.?\\s+(?:de\\s+)?(?:19|20)\\d{2}\\b`, "g")
const RE_NUM_DATE = /\b(?:0?[1-9]|1[0-2])\s?[/.-]\s?(?:19|20)\d{2}\b/g
const RE_YEAR = /\b(?:19|20)\d{2}\b/g

function detectDates(norm: string) {
  const text = norm.match(RE_TEXT_DATE)?.length ?? 0
  const rest1 = norm.replace(RE_TEXT_DATE, " ")
  const num = rest1.match(RE_NUM_DATE)?.length ?? 0
  const rest2 = rest1.replace(RE_NUM_DATE, " ")
  const year = rest2.match(RE_YEAR)?.length ?? 0
  return { text, num, year }
}

export interface AtsInput {
  text: string
  counts: RedactionCounts
  cargo: Cargo
  pages: number | null
}

export interface AtsOutput {
  checks: AtsCheck[]
  keywords: { present: string[]; absent: string[]; method: string }
  words: number
}

export function runAtsChecks({ text, counts, cargo, pages }: AtsInput): AtsOutput {
  const checks: AtsCheck[] = []
  const norm = normalize(text)
  const words = text.split(/\s+/).filter(Boolean).length

  // 1. Secciones: una línea corta que empieza con el nombre de la sección.
  const lines = text.split("\n").map((l) => normalize(l).replace(/\s+/g, " "))
  const found = SECTIONS.filter((s) => lines.some((l) => l.length > 0 && l.split(" ").length <= 5 && s.re.test(l)))
  const missingRequired = SECTIONS.filter((s) => s.required && !found.includes(s))
  checks.push({
    id: "secciones",
    label: "Secciones con título claro",
    status: missingRequired.length === 0 ? "ok" : "revisar",
    detail:
      missingRequired.length === 0
        ? `Encontramos: ${found.map((s) => s.label.toLowerCase()).join(", ")}.`
        : `No encontramos un título claro para: ${missingRequired.map((s) => s.label.toLowerCase()).join(", ")}. Un título corto y estándar ayuda a que cualquier programa lea el CV por partes.${found.length ? ` Sí encontramos: ${found.map((s) => s.label.toLowerCase()).join(", ")}.` : ""}`,
  })

  // 2. Datos de contacto, detectados antes de enmascarar.
  const hasEmail = counts.email > 0
  const hasPhone = counts.phone > 0
  checks.push({
    id: "contacto",
    label: "Datos de contacto",
    status: hasEmail && hasPhone ? "ok" : "revisar",
    detail:
      hasEmail && hasPhone
        ? "Detectamos un correo y un teléfono. No los enviamos al modelo."
        : `No detectamos ${[!hasEmail && "un correo", !hasPhone && "un teléfono"].filter(Boolean).join(" ni ")}. Si están en un encabezado o en una imagen, algunos programas no los leen.`,
  })

  // 3. Formato de fechas.
  const d = detectDates(norm)
  const kinds = [d.text > 0, d.num > 0, d.year > 0].filter(Boolean).length
  const totalDates = d.text + d.num + d.year
  let dateStatus: AtsCheck["status"] = "ok"
  let dateDetail = ""
  if (totalDates < 2) {
    dateStatus = "revisar"
    dateDetail = "Casi no encontramos fechas. Cada cargo debería llevar su periodo, por ejemplo «marzo 2022 - actualidad»."
  } else if (kinds > 1) {
    dateStatus = "revisar"
    const parts = [d.text && `mes y año en letras (${d.text})`, d.num && `mes/año en números (${d.num})`, d.year && `solo año (${d.year})`].filter(Boolean)
    dateDetail = `Mezclas formatos de fecha: ${parts.join(", ")}. Elegir uno solo facilita que se lea el orden de tu trayectoria.`
  } else {
    dateDetail = `Usas un solo formato de fecha (${d.text ? "mes y año en letras" : d.num ? "mes/año en números" : "solo año"}).`
  }
  checks.push({ id: "fechas", label: "Formato de fechas", status: dateStatus, detail: dateDetail })

  // 4. Largo: regla editorial de MiApoyo, no una medida de ningún ATS.
  const pagesText = pages ? ` (${pages} ${pages === 1 ? "página" : "páginas"})` : ""
  let lenStatus: AtsCheck["status"] = "ok"
  let lenDetail = `${words} palabras${pagesText}.`
  if (words < 150) {
    lenStatus = "revisar"
    lenDetail += " Es muy corto: probablemente faltan funciones o logros por cargo."
  } else if (words > 1200 || (pages ?? 0) > 3) {
    lenStatus = "revisar"
    lenDetail += " Es largo: deja lo más reciente y lo que se relaciona con el cargo que buscas."
  } else {
    lenDetail += " Está en un rango razonable para un CV."
  }
  lenDetail += " Este rango es un criterio editorial de MiApoyo, no una regla de los programas de selección."
  checks.push({ id: "largo", label: "Largo del documento", status: lenStatus, detail: lenDetail })

  // 5. Palabras clave: nombre del cargo, sinónimos y nombre de su grupo ocupacional.
  const seen = new Set<string>()
  const terms: string[] = []
  for (const t of [...cargoTerms(cargo), cargo.dataGroup.name]) {
    const n = normalize(t)
    if (n && !seen.has(n)) {
      seen.add(n)
      terms.push(t)
    }
  }
  const padded = ` ${norm} `
  const present = terms.filter((t) => padded.includes(` ${normalize(t)} `))
  const absent = terms.filter((t) => !present.includes(t))
  const method = `Buscamos en el texto de tu CV, sin distinguir mayúsculas ni tildes, el nombre del cargo («${cargo.name}»), sus sinónimos y el nombre de su grupo ocupacional INE («${cargo.dataGroup.name}»). Es una coincidencia de texto de MiApoyo. No usa avisos de empleo ni replica ningún sistema real.`
  checks.push({
    id: "palabras-clave",
    label: "Palabras clave del cargo",
    status: present.length > 0 ? "ok" : "revisar",
    detail: `${present.length} de ${terms.length} términos aparecen en tu CV.`,
  })

  return { checks, keywords: { present, absent, method }, words }
}
