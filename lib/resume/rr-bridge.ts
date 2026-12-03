// Puente entre el CV de MiApoyo (lib/resume/model) y el de Reactive Resume (ResumeData).
//
// El editor trabaja con ResumeData, que es más rico (perfiles, proyectos, columnas, diseño…).
// Las herramientas de MiApoyo (asistente, revisión, calce con ofertas, Empleos) leen una
// proyección simple de ese CV y, cuando el asistente propone cambios, se escriben de vuelta solo
// los campos que cambió, identificando cada ítem por su id de Reactive Resume.
import type { ResumeData, SectionType } from "@reactive-resume/schema/resume/data"
import type { Template } from "@reactive-resume/schema/templates"
import { defaultResumeData } from "@reactive-resume/schema/resume/default"
import { templateSchema } from "@reactive-resume/schema/templates"
import { blankResume, entrySections, hasEntry, sectionLabels, sections, type Entry, type EntrySection, type Resume, type Section } from "./model"

/** Equivalencias de sección (MiApoyo → Reactive Resume). */
const sectionIds = {
  profile: "summary", experience: "experience", education: "education",
  skills: "skills", courses: "certifications", languages: "languages",
} as const satisfies Record<Section, string>

export type ReactiveResume = {
  id: string
  name: string
  slug: string
  tags: string[]
  data: ResumeData
  isLocked: boolean
}

export type Projection = {
  resume: Resume
  /** Id de Reactive Resume de cada ítem proyectado, en el mismo orden. */
  ids: Record<EntrySection, string[]>
}

// ---------- Texto enriquecido ----------

const htmlEntities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (value) => htmlEntities[value])

export function textToHtml(text: string, list = false) {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  if (!lines.length) return ""
  return list
    ? `<ul>${lines.map((line) => `<li><p>${escapeHtml(line.replace(/^[-•]\s+/, ""))}</p></li>`).join("")}</ul>`
    : lines.map((line) => `<p>${escapeHtml(line)}</p>`).join("")
}

export function htmlToText(html: string) {
  if (!html) return ""
  const marked = html
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\/(p|li|h[1-6]|div|blockquote)>/gi, "\n")
  const text = typeof DOMParser === "undefined"
    ? marked.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    : new DOMParser().parseFromString(marked, "text/html").body.textContent ?? ""
  return text.split("\n").map((line) => line.trim()).filter(Boolean).join("\n")
}

// ---------- CV nuevo ----------

const id = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2))

/**
 * Valores iniciales de MiApoyo sobre los predeterminados de Reactive Resume: plantilla Onyx en una
 * columna, títulos en español de Chile y colores neutros (la paleta de MiApoyo es negro y grises).
 */
export function miapoyoDefaults(): ResumeData {
  const defaults = structuredClone(defaultResumeData)
  return {
    ...defaults,
    metadata: {
      ...defaults.metadata,
      template: "onyx",
      page: { ...defaults.metadata.page, locale: "es-ES" },
      design: {
        ...defaults.metadata.design,
        colors: { primary: "rgba(23, 23, 23, 1)", text: "rgba(23, 23, 23, 1)", background: "rgba(255, 255, 255, 1)" },
      },
    },
  }
}

export function reactiveTemplate(value: string | null | undefined): Template | undefined {
  const parsed = templateSchema.safeParse(value)
  return parsed.success ? parsed.data : undefined
}

export function wrapReactiveResume(data: ResumeData, name?: string): ReactiveResume {
  const title = name?.trim() || data.basics.name.trim() || "Mi currículum"
  return { id: "local", name: title, slug: "", tags: [], data, isLocked: false }
}

// ---------- MiApoyo → Reactive Resume ----------

function website(value: string) {
  const label = value.trim()
  if (!label) return { label, url: "" }
  try {
    const url = new URL(/^[\w+.-]+:/.test(label) ? label : `https://${label}`)
    if (url.protocol === "http:" || url.protocol === "https:") return { label, url: url.href }
  } catch { /* Se muestra como texto. */ }
  return { label, url: "" }
}

const period = ({ from, to }: Entry) => [from.trim(), to.trim()].filter(Boolean).join(" - ")
const emptyLink = { url: "", label: "", inlineLink: false }
const newItem = () => ({ id: id(), hidden: false })

/** Convierte un CV de MiApoyo (respuestas guiadas, importación, ofertas) en datos de Reactive Resume. */
export function toReactiveResume(resume: Resume, template?: Template): ResumeData {
  const base = miapoyoDefaults()
  const { name, role, email, phone, location, url } = resume.basics
  const site = website(url)
  const main = resume.order.map((section) => sectionIds[section])
  return {
    ...base,
    basics: {
      ...base.basics,
      name: name.trim(), headline: role.trim(), email: email.trim(), phone: phone.trim(), location: location.trim(),
      website: site,
      customFields: site.label && !site.url ? [{ id: id(), icon: "", text: site.label, link: "" }] : [],
    },
    summary: { ...base.summary, content: textToHtml(resume.profile) },
    sections: {
      ...base.sections,
      experience: {
        ...base.sections.experience,
        items: resume.experience.filter(hasEntry).map((entry) => ({
          ...newItem(), company: entry.organization.trim() || entry.title.trim() || " ", position: entry.title.trim(),
          location: "", period: period(entry), website: emptyLink, description: textToHtml(entry.description, true), roles: [],
        })),
      },
      education: {
        ...base.sections.education,
        items: resume.education.filter(hasEntry).map((entry) => ({
          ...newItem(), school: entry.organization.trim() || entry.title.trim() || " ", degree: entry.title.trim(),
          area: "", grade: "", location: "", period: period(entry), website: emptyLink, description: textToHtml(entry.description),
        })),
      },
      skills: {
        ...base.sections.skills,
        items: resume.skills.map((skill) => skill.trim()).filter(Boolean).map((skill) => ({
          ...newItem(), name: skill, icon: "", iconColor: "", proficiency: "", level: 0, keywords: [],
        })),
      },
      certifications: {
        ...base.sections.certifications,
        items: resume.courses.filter(hasEntry).map((entry) => ({
          ...newItem(), title: entry.title.trim() || " ", issuer: entry.organization.trim(),
          date: period(entry), website: emptyLink, description: textToHtml(entry.description),
        })),
      },
      languages: {
        ...base.sections.languages,
        items: resume.languages.filter(hasEntry).map((entry) => ({
          ...newItem(), language: entry.title.trim() || " ", level: 0,
          fluency: [entry.organization.trim(), entry.description.trim()].filter(Boolean).join(" · "),
        })),
      },
    },
    metadata: {
      ...base.metadata,
      template: template ?? reactiveTemplate(resume.template) ?? base.metadata.template,
      layout: {
        ...base.metadata.layout,
        pages: [{ fullWidth: true, main: [...main, "profiles", "projects", "volunteer", "awards", "interests", "publications", "references"], sidebar: [] }],
      },
      page: { ...base.metadata.page, locale: resume.language === "en" ? "en-US" : "es-ES" },
    },
  }
}

// ---------- Reactive Resume → MiApoyo ----------

const builtinOrder = (data: ResumeData): Section[] => {
  const reverse = Object.fromEntries(Object.entries(sectionIds).map(([section, rrId]) => [rrId, section])) as Record<string, Section>
  const seen = data.metadata.layout.pages.flatMap((page) => [...page.main, ...page.sidebar]).map((rrId) => reverse[rrId]).filter(Boolean)
  const unique = [...new Set(seen)]
  return [...unique, ...sections.filter((section) => !unique.includes(section))]
}

/** Proyección simple del CV de Reactive Resume para las herramientas de MiApoyo. */
export function fromReactiveResume(data: ResumeData): Projection {
  const visible = <T extends { hidden: boolean }>(items: T[]) => items.filter((item) => !item.hidden)
  const experience = visible(data.sections.experience.items)
  const education = visible(data.sections.education.items)
  const courses = visible(data.sections.certifications.items)
  const languages = visible(data.sections.languages.items)
  const resume: Resume = {
    ...blankResume(),
    basics: {
      name: data.basics.name, role: data.basics.headline, email: data.basics.email, phone: data.basics.phone,
      location: data.basics.location, url: data.basics.website.url || data.basics.website.label,
    },
    profile: data.summary.hidden ? "" : htmlToText(data.summary.content),
    experience: experience.map((item) => ({
      title: item.position || item.roles[0]?.position || "", organization: item.company.trim(), from: item.period, to: "",
      description: htmlToText(item.description),
    })),
    education: education.map((item) => ({
      title: [item.degree, item.area].filter(Boolean).join(", "), organization: item.school.trim(), from: item.period, to: "",
      description: htmlToText(item.description),
    })),
    skills: visible(data.sections.skills.items).map((item) => item.name),
    courses: courses.map((item) => ({ title: item.title.trim(), organization: item.issuer, from: item.date, to: "", description: htmlToText(item.description) })),
    languages: languages.map((item) => ({ title: item.language.trim(), organization: item.fluency, from: "", to: "", description: "" })),
    template: blankResume().template,
    language: data.metadata.page.locale.toLowerCase().startsWith("en") ? "en" : "es",
    order: builtinOrder(data),
  }
  return {
    resume,
    ids: {
      experience: experience.map((item) => item.id), education: education.map((item) => item.id),
      courses: courses.map((item) => item.id), languages: languages.map((item) => item.id),
    },
  }
}

// ---------- Cambios del asistente → Reactive Resume ----------

const key = (entry: Entry) => (entry.title + "\u0000" + entry.organization).toLowerCase()

/**
 * Escribe en el CV de Reactive Resume (borrador de immer) lo que cambió entre la proyección base y la
 * propuesta del asistente. Solo toca los campos que el asistente puede editar.
 */
export function applyProposal(draft: ResumeData, base: Projection, next: Resume) {
  if (next.basics.role !== base.resume.basics.role) draft.basics.headline = next.basics.role
  if (next.profile !== base.resume.profile) draft.summary.content = textToHtml(next.profile)
  if (next.language !== base.resume.language) draft.metadata.page.locale = next.language === "en" ? "en-US" : "es-ES"

  for (const section of entrySections) {
    const rrSection = sectionIds[section] as Extract<SectionType, "experience" | "education" | "certifications" | "languages">
    const before = base.resume[section]
    const ids = base.ids[section]
    // Cada ítem propuesto se reconoce por su posición o, si el asistente reordenó, por título y organización.
    const matched = next[section].map((entry, index) => {
      const sameIndex = before[index] && key(before[index]) === key(entry) ? index : -1
      const byKey = sameIndex >= 0 ? sameIndex : before.findIndex((item) => key(item) === key(entry))
      return { entry, at: byKey >= 0 ? byKey : index }
    })
    const items = draft.sections[rrSection].items as { id: string }[]

    for (const { entry, at } of matched) {
      const original = before[at]
      const target = items.find((item) => item.id === ids[at]) as Record<string, unknown> | undefined
      if (!original || !target) continue
      if (entry.description !== original.description) {
        if (section === "languages") target.fluency = [entry.organization, entry.description].filter(Boolean).join(" · ")
        else target.description = textToHtml(entry.description, section === "experience")
      }
      if (entry.title !== original.title) {
        if (section === "experience") target.position = entry.title
        else if (section === "education") target.degree = entry.title
        else if (section === "courses") target.title = entry.title
        else target.language = entry.title
      }
      if (section !== "languages" && (entry.from !== original.from || entry.to !== original.to)) {
        const value = [entry.from.trim(), entry.to.trim()].filter(Boolean).join(" - ")
        if (section === "courses") target.date = value
        else target.period = value
      }
      if (section === "languages" && entry.organization !== original.organization) {
        target.fluency = [entry.organization, entry.description].filter(Boolean).join(" · ")
      }
    }

    // Reordenamiento propuesto (por ejemplo, «adaptar a la oferta» pone primero lo que calza).
    const order = matched.map(({ at }) => ids[at]).filter(Boolean)
    if (order.length === ids.length && order.some((value, index) => value !== ids[index])) {
      const visible = order.map((value) => items.find((item) => item.id === value)).filter(Boolean) as { id: string }[]
      const rest = items.filter((item) => !order.includes(item.id))
      draft.sections[rrSection].items = [...visible, ...rest] as never
    }
  }
}

export { sectionLabels }
