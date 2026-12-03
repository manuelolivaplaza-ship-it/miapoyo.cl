import { z } from "zod"

export const sections = ["profile", "experience", "education", "skills", "courses", "languages"] as const
export type Section = (typeof sections)[number]
export const entrySections = ["experience", "education", "courses", "languages"] as const
export type EntrySection = (typeof entrySections)[number]
export const methods = ["ia", "importar", "manual"] as const
export type Method = (typeof methods)[number]

export const sectionLabels = {
  es: { profile: "Perfil profesional", experience: "Experiencia", education: "Educación", skills: "Habilidades", courses: "Cursos y certificaciones", languages: "Idiomas" },
  en: { profile: "Professional profile", experience: "Experience", education: "Education", skills: "Skills", courses: "Courses and certifications", languages: "Languages" },
} satisfies Record<string, Record<Section, string>>

export const templates = {
  onyx: { label: "Clásica una columna", detail: "Una columna · estructura ATS", font: "Arial", name: 25, size: 10.5, margin: 42, gap: 13, rule: false },
  bronzor: { label: "Ejecutiva centrada", detail: "Encabezado centrado · clásica", font: "Georgia", name: 24, size: 10.5, margin: 42, gap: 12, rule: true },
  clasica: { label: "Clásica", detail: "Serif y divisores", font: "Georgia", name: 27, size: 11, margin: 48, gap: 12, rule: true },
  moderna: { label: "Moderna", detail: "Sans serif y más aire", font: "Arial", name: 30, size: 11, margin: 52, gap: 15, rule: false },
  compacta: { label: "Compacta", detail: "Más contenido por página", font: "Arial", name: 23, size: 10, margin: 40, gap: 8, rule: true },
} as const

export const defaultResumeTemplate = "onyx"

export function isReactiveTemplate(template: keyof typeof templates): template is "onyx" | "bronzor" {
  return template === "onyx" || template === "bronzor"
}

const short = z.string().max(180)
const prose = z.string().max(1800)
export const basicsSchema = z.object({ name: short, role: short, email: short, phone: short, location: short, url: short })
export const entrySchema = z.object({ title: short, organization: short, from: short, to: short, description: prose })
export const contentSchema = z.object({
  basics: basicsSchema,
  profile: prose,
  experience: z.array(entrySchema).max(16),
  education: z.array(entrySchema).max(16),
  skills: z.array(short).max(36),
  courses: z.array(entrySchema).max(16),
  languages: z.array(entrySchema).max(16),
})

export const resumeSchema = contentSchema.extend({
  template: z.enum(Object.keys(templates) as [keyof typeof templates, ...(keyof typeof templates)[]]),
  language: z.enum(["es", "en"]),
  order: z.array(z.enum(sections)).length(sections.length).refine((order) => new Set(order).size === sections.length),
})

export type Basics = z.infer<typeof basicsSchema>
export type Entry = z.infer<typeof entrySchema>
export type ResumeContent = z.infer<typeof contentSchema>
export type Resume = z.infer<typeof resumeSchema>

export const blankBasics: Basics = { name: "", role: "", email: "", phone: "", location: "", url: "" }
export const blankEntry: Entry = { title: "", organization: "", from: "", to: "", description: "" }

export function blankResume(): Resume {
  return { basics: { ...blankBasics }, profile: "", experience: [], education: [], skills: [], courses: [], languages: [], template: defaultResumeTemplate, language: "es", order: [...sections] }
}

export const guideSchema = z.object({
  basics: basicsSchema,
  answers: z.object({
    profile: prose, experience: prose, education: prose, skills: prose, courses: prose, languages: prose,
  }),
})

export type Guide = z.infer<typeof guideSchema>
export const blankGuide: Guide = {
  basics: { ...blankBasics }, answers: { profile: "", experience: "", education: "", skills: "", courses: "", languages: "" },
}

export const guideQuestions: Record<Section, { question: string; hint: string; placeholder: string }> = {
  profile: { question: "¿Cómo resumirías tu perfil?", hint: "Cuenta qué haces y qué te gustaría aportar en tu próximo cargo.", placeholder: "Por ejemplo, qué tipo de trabajo sabes hacer y dónde lo aprendiste." },
  experience: { question: "¿Dónde has trabajado o hecho proyectos?", hint: "Una línea por experiencia: cargo | empresa o proyecto | periodo | qué hiciste.", placeholder: "Cargo | empresa | periodo | actividad o logro comprobable" },
  education: { question: "¿Qué estudiaste o estás estudiando?", hint: "Una línea por estudio: título o programa | institución | año.", placeholder: "Programa | institución | año o En curso" },
  skills: { question: "¿Qué herramientas o habilidades manejas?", hint: "Escribe solo las que puedes explicar o demostrar. Sepáralas con comas.", placeholder: "Excel, atención a clientes, control de inventario" },
  courses: { question: "¿Qué cursos o certificaciones tienes?", hint: "Una línea por curso: nombre | institución | año.", placeholder: "Curso | institución | año" },
  languages: { question: "¿Qué idiomas manejas y a qué nivel?", hint: "Una línea por idioma: idioma | nivel.", placeholder: "Inglés | Intermedio" },
}

export const entryFields = {
  experience: { title: "Cargo o proyecto", organization: "Empresa u organización", from: "Inicio o periodo", to: "Término", description: "Funciones y logros" },
  education: { title: "Título o programa", organization: "Institución", from: "Inicio o año", to: "Término", description: "Detalle" },
  courses: { title: "Curso o certificación", organization: "Institución", from: "Año", to: "Vigencia hasta", description: "Detalle" },
  languages: { title: "Idioma", organization: "Nivel", from: "Fecha de certificación", to: "Vigencia hasta", description: "Detalle" },
} satisfies Record<EntrySection, Record<keyof Entry, string>>

export function hasEntry(entry: Entry) {
  return Object.values(entry).some((value) => value.trim())
}

export function hasContent(resume: Resume) {
  return Object.values(resume.basics).some((value) => value.trim()) || resume.profile.trim() !== "" ||
    resume.skills.some((value) => value.trim()) || entrySections.some((section) => resume[section].some(hasEntry))
}

export function moveSection(order: Section[], source: Section, target: Section) {
  const index = order.indexOf(target)
  if (source === target || index < 0 || !order.includes(source)) return order
  const next = order.filter((section) => section !== source)
  next.splice(index, 0, source)
  return next
}

export function fileBase(name: string) {
  const slug = name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 65).replace(/-$/, "")
  return slug ? "cv-" + slug : "curriculum"
}

export type LineKind = "name" | "role" | "contact" | "heading" | "item" | "meta" | "text" | "bullet"
export type ResumeLine = { kind: LineKind; text: string }

export function documentLines(resume: Resume): ResumeLine[] {
  const lines: ResumeLine[] = []
  const add = (kind: LineKind, text: string) => { if (text.trim()) lines.push({ kind, text: text.trim() }) }
  const { name, role, email, phone, location, url } = resume.basics
  add("name", name)
  add("role", role)
  add("contact", [email, phone, location, url].filter((value) => value.trim()).join(" · "))
  for (const section of resume.order) {
    const start = lines.length
    if (section === "profile") {
      add("text", resume.profile)
    } else if (section === "skills") {
      add("text", resume.skills.filter((skill) => skill.trim()).join(" · "))
    } else {
      for (const entry of resume[section].filter(hasEntry)) {
        add("item", [entry.title, entry.organization].filter((value) => value.trim()).join(" | "))
        add("meta", [entry.from, entry.to].filter((value) => value.trim()).join(" - "))
        for (const item of entry.description.split(/\n/)) add(section === "experience" ? "bullet" : "text", item.replace(/^\s*[-•]\s+/, ""))
      }
    }
    if (start < lines.length) lines.splice(start, 0, { kind: "heading", text: sectionLabels[resume.language][section] })
  }
  return lines
}
