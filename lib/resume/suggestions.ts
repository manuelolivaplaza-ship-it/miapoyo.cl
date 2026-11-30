import { z } from "zod"
import { entrySections, sectionLabels, type Resume, type Section } from "./model"
import { hasTerm, offerMatch } from "./score"

const actions = ["shorten", "polish", "tailor", "translate", "unsupported"] as const
export const editPlanSchema = z.object({ action: z.enum(actions), focus: z.array(z.string()).max(20) })
export type EditPlan = z.infer<typeof editPlanSchema>
export type Change = { label: string; before: string; after: string }
export type Proposal = { resume: Resume; changes: Change[]; notice: string | null }

type TextField = { key: string; label: string; text: string; section: Section; index?: number }

export function editableProse(resume: Resume): TextField[] {
  const fields: TextField[] = [
    { key: "profile", label: "Perfil profesional", text: resume.profile, section: "profile" },
    ...entrySections.flatMap((section) => resume[section].map(({ title, description }, index): TextField => ({
      key: section + "." + index, label: title || sectionLabels.es[section], text: description, section, index,
    }))),
  ]
  return fields.filter(({ text }) => text.trim())
}

export function inferEdit(instruction: string, hasOffer: boolean): EditPlan {
  let action: EditPlan["action"] = "unsupported"
  if (/\b(ingl[eé]s|english|trad[uú]c)/i.test(instruction)) action = "translate"
  else if (/\b(oferta|aviso|ad[aá]pt|aj[uú]st|calce)/i.test(instruction) || (hasOffer && /\b(adec|enfoc)/i.test(instruction))) action = "tailor"
  else if (/\b(corto|corta|acorta|resume|sintet|abrevi|breve|recorta|compact)/i.test(instruction)) action = "shorten"
  else if (/\b(mejora|redacta|corrige|revis|pul[eí]|clar|logro|ortograf)/i.test(instruction)) action = "polish"
  return { action, focus: [] }
}

const polish = (value: string) => value.split("\n").map((line) => {
  const clean = line.trim().replace(/^\s*[-•]\s+/, "").replace(/ {2,}/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/^(?:cabe señalar que |es importante mencionar que )/i, "")
    .replace(/^(?:realicé|efectué) la revisión de /i, "Revisé ")
    .replace(/^(?:realicé|efectué) la preparación de /i, "Preparé ")
    .replace(/^(?:realicé|llevé a cabo) la actualización de /i, "Actualicé ")
    .replace(/^(?:realicé|efectué) el seguimiento de /i, "Hice seguimiento de ")
    .replace(/^fui parte del equipo que /i, "Formé parte del equipo que ")
  if (!clean) return ""
  const sentence = clean.charAt(0).toLocaleUpperCase("es-CL") + clean.slice(1)
  return /[.!?]$/.test(sentence) ? sentence : sentence + "."
}).filter(Boolean).join("\n")

function shorten(text: string) {
  const parts = text.trim().split(/\n+|(?<=[.!?])\s+/).filter(Boolean)
  if (parts.length < 2) return polish(text)
  // Elige oraciones enteras. No corta cifras, negaciones ni frases a la mitad.
  return parts.slice(0, Math.ceil(parts.length / 2)).join("\n")
}

const english = new Map<string, string>([
  ["analista de datos", "Data Analyst"], ["analista financiero", "Financial Analyst"], ["asistente administrativo", "Administrative Assistant"],
  ["administrativo", "Administrative Staff"], ["ejecutivo comercial", "Sales Representative"], ["desarrollador de software", "Software Developer"],
  ["técnico en enfermería", "Nursing Technician"], ["enfermería", "Nursing"],
  ["español", "Spanish"], ["inglés", "English"], ["portugués", "Portuguese"], ["francés", "French"], ["alemán", "German"],
  ["básico", "Basic"], ["intermedio", "Intermediate"], ["avanzado", "Advanced"], ["nativo", "Native"],
  ["actualidad", "Present"], ["en curso", "In progress"], ["atención al cliente", "Customer Service"], ["atención a clientes", "Customer Service"],
  ["control de inventario", "Inventory Control"], ["trabajo en equipo", "Teamwork"], ["análisis de datos", "Data Analysis"],
  ["gestión de proyectos", "Project Management"], ["tablas dinámicas", "Pivot Tables"], ["visualización de datos", "Data Visualization"],
  ["control de gestión", "Management Control"], ["contabilidad", "Accounting"], ["facturación", "Billing"],
  ["reportes", "Reporting"], ["ventas", "Sales"], ["logística", "Logistics"], ["conciliaciones bancarias", "Bank Reconciliations"],
  ["preparé reportes semanales", "I prepared weekly reports"], ["preparé reportes mensuales en excel", "I prepared monthly reports in Excel"],
  ["apoyé el control de inventario", "I supported inventory control"], ["atendí clientes", "I assisted customers"],
])

const stableEnglish = /^(?:[0-9\s/.-]+|Excel|SQL|Python|Power\s?BI|PowerPoint|SAP|CRM|ERP|JavaScript|TypeScript|Tableau|B[12]|C[12]|A[12])$/i
const knownEnglish = new Set([...english.values()].map((value) => value.toLowerCase()))
const frequencies: Record<string, string> = { diarios: "daily", semanales: "weekly", mensuales: "monthly" }

function translateReports(text: string) {
  const match = /^preparé(?: (\d+(?:[,.]\d+)?))? reportes(?: (diarios|semanales|mensuales))?(?: en (excel|sql|python|power bi))?$/.exec(text)
  if (!match) return undefined
  const [, count, frequency, tool] = match
  const toolName = courseTermsForEnglish[tool]
  return ["I prepared", count, frequencies[frequency], "reports", toolName && "in " + toolName].filter(Boolean).join(" ")
}

const courseTermsForEnglish: Record<string, string> = { excel: "Excel", sql: "SQL", python: "Python", "power bi": "Power BI" }

export function applyEdit(resume: Resume, plan: EditPlan, offer: string): Proposal {
  const next: Resume = structuredClone(resume)
  const changes: Change[] = []
  let notice: string | null = null
  const record = (label: string, before: string, after: string) => {
    if (before !== after) changes.push({ label, before, after })
    return after
  }
  if (plan.action === "translate") {
    let pending = 0
    const translate = (value: string) => value.split("\n").map((line) => {
      const clean = line.trim().replace(/[.]$/, "").toLocaleLowerCase("es-CL")
      if (!clean || stableEnglish.test(line.trim()) || knownEnglish.has(clean)) return line
      const known = english.get(clean) ?? translateReports(clean)
      if (!known) { pending++; return line }
      return known + (line.endsWith(".") ? "." : "")
    }).join("\n")
    if (resume.language !== "en") {
      next.language = "en"
      record("Encabezados", "Español", "Inglés")
    }
    next.basics.role = record("Cargo objetivo", next.basics.role, translate(next.basics.role))
    next.profile = record("Perfil profesional", next.profile, translate(next.profile))
    next.skills = next.skills.map(translate)
    record("Habilidades", resume.skills.join(", "), next.skills.join(", "))
    for (const section of entrySections) {
      next[section] = next[section].map((entry) => {
        const after = {
          ...entry, title: translate(entry.title), from: translate(entry.from), to: translate(entry.to),
          organization: section === "languages" ? translate(entry.organization) : entry.organization,
          description: translate(entry.description),
        }
        const summary = (item: typeof entry) => [item.title, item.organization, item.from, item.to, item.description].filter(Boolean).join("\n")
        record(entry.title || sectionLabels.es[section], summary(entry), summary(after))
        return after
      })
    }
    notice = pending ? "Hay frases sin una traducción comprobable. Se conservaron para que las revises en el editor." : null
  } else if (plan.action === "tailor") {
    if (!offer.trim()) return { resume, changes, notice: "Pega la oferta para adaptar el CV a ese aviso." }
    const { present, missing } = offerMatch(resume, offer)
    const rank = (text: string) => present.filter((term) => hasTerm(text, term)).length
    next.skills.sort((a, b) => rank(b) - rank(a))
    record("Orden de habilidades", resume.skills.join(", "), next.skills.join(", "))
    next.experience.sort((a, b) => rank(b.title + " " + b.description) - rank(a.title + " " + a.description))
    record("Orden de experiencias", resume.experience.map(({ title, organization }) => title + " " + organization).join("\n"),
      next.experience.map(({ title, organization }) => title + " " + organization).join("\n"))
    for (const [index, entry] of next.experience.entries()) {
      const bullets = entry.description.split("\n").sort((a, b) => rank(b) - rank(a)).join("\n")
      next.experience[index].description = record(entry.title || "Experiencia", entry.description, bullets)
    }
    notice = missing.length ? "El aviso menciona " + missing.slice(0, 6).join(", ") + ". Agrégalos solo si forman parte de tu experiencia." : null
  } else if (plan.action === "shorten" || plan.action === "polish") {
    const fields = editableProse(resume)
    const focused = plan.focus.length ? fields.filter(({ key }) => plan.focus.includes(key)) : fields
    for (const field of focused) {
      const after = record(field.label, field.text, plan.action === "shorten" ? shorten(field.text) : polish(field.text))
      if (field.section === "profile") next.profile = after
      else if (field.section !== "skills" && field.index !== undefined) next[field.section][field.index].description = after
    }
    if (plan.action === "polish" && !resume.experience.some(({ description }) => /\d/.test(description))) {
      notice = "Puedes añadir el resultado de un logro si cuentas con un dato real que lo respalde."
    }
  } else {
    notice = "Pídeme acortar, pulir un logro, ordenar el CV según una oferta o traducirlo al inglés."
  }
  if (!changes.length && !notice) notice = "Con la información disponible, este ajuste no produce cambios."
  return { resume: next, changes, notice }
}
