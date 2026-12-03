// Acciones de diseño que el asistente del editor puede aplicar sobre el CV de Reactive Resume.
// Las usa tanto la IA (como salida estructurada validada con zod) como el intérprete local de
// órdenes. Cada acción aplicada devuelve su inversa, para poder deshacerla desde el chat.
import { z } from "zod"
import type { ResumeData } from "@reactive-resume/schema/resume/data"
import { current, isDraft } from "immer"
import { getFont } from "@reactive-resume/fonts"
import { templateSchema } from "@reactive-resume/schema/templates"

export const sectionIds = [
  "summary", "profiles", "experience", "education", "projects", "skills", "languages",
  "interests", "awards", "certifications", "publications", "volunteer", "references",
] as const
export type SectionId = (typeof sectionIds)[number]
const sectionId = z.enum(sectionIds)

export const sectionNames: Record<SectionId, string> = {
  summary: "Resumen", profiles: "Perfiles", experience: "Experiencia", education: "Formación académica",
  projects: "Proyectos", skills: "Habilidades", languages: "Idiomas", interests: "Intereses", awards: "Premios",
  certifications: "Certificaciones", publications: "Publicaciones", volunteer: "Voluntariado", references: "Referencias",
}

const color = z.string().max(40).describe("Color en formato #rrggbb o rgba(r, g, b, a).")

export const assistantOpSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("template"), template: templateSchema }),
  z.object({ type: z.literal("colors"), primary: color.optional(), text: color.optional(), background: color.optional() }),
  z.object({
    type: z.literal("typography"),
    target: z.enum(["body", "heading", "both"]),
    fontFamily: z.string().max(80).optional(),
    fontSize: z.number().min(6).max(36).optional(),
    lineHeight: z.number().min(0.8).max(3).optional(),
  }),
  z.object({
    type: z.literal("page"),
    marginX: z.number().min(0).max(60).optional(),
    marginY: z.number().min(0).max(60).optional(),
    gapX: z.number().min(0).max(30).optional(),
    gapY: z.number().min(0).max(30).optional(),
    format: z.enum(["a4", "letter"]).optional(),
    locale: z.enum(["es-ES", "en-US"]).optional(),
    hideIcons: z.boolean().optional(),
  }),
  z.object({ type: z.literal("layout"), sidebarWidth: z.number().min(10).max(50).optional(), fullWidth: z.boolean().optional() }),
  z.object({ type: z.literal("moveSection"), section: sectionId, column: z.enum(["main", "sidebar"]), position: z.number().int().min(0).max(20).optional() }),
  z.object({ type: z.literal("sectionVisibility"), section: sectionId, hidden: z.boolean() }),
  z.object({ type: z.literal("sectionTitle"), section: sectionId, title: z.string().max(60) }),
  z.object({ type: z.literal("sectionColumns"), section: sectionId, columns: z.number().int().min(1).max(4) }),
  z.object({ type: z.literal("picture"), hidden: z.boolean().optional(), size: z.number().min(32).max(200).optional(), borderRadius: z.number().min(0).max(100).optional() }),
  z.object({ type: z.literal("level"), style: z.enum(["hidden", "circle", "square", "rectangle", "rectangle-full", "progress-bar"]) }),
])
export type AssistantOp = z.infer<typeof assistantOpSchema>

/** Operación interna (no la propone la IA): repone una parte del CV tal como estaba, para deshacer. */
type Restore = { type: "restore"; target: RestoreTarget; value: unknown }
type RestoreTarget = "template" | "colors" | "typography" | "page" | "layout" | "level" | "picture" | `section:${SectionId}`
export type AppliedOp = AssistantOp | Restore

// ---------- Colores ----------

export function toRgba(value: string): string | null {
  const text = value.trim()
  const hex = text.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i)
  if (hex) {
    const raw = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join("") : hex[1]
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(raw.slice(i, i + 2), 16))
    return `rgba(${r}, ${g}, ${b}, 1)`
  }
  const rgba = text.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*(0|1|0?\.\d+))?\s*\)$/i)
  if (rgba) {
    const [r, g, b] = rgba.slice(1, 4).map(Number)
    if ([r, g, b].some((n) => n > 255)) return null
    return `rgba(${r}, ${g}, ${b}, ${rgba[4] ?? 1})`
  }
  return null
}

// ---------- Aplicar ----------

const sectionOf = (draft: ResumeData, id: SectionId) => (id === "summary" ? draft.summary : draft.sections[id])

function read(draft: ResumeData, target: RestoreTarget): unknown {
  const meta = draft.metadata
  const clone = (value: unknown) => structuredClone(isDraft(value) ? current(value) : value)
  if (target.startsWith("section:")) return clone(sectionOf(draft, target.slice(8) as SectionId))
  const value = { template: meta.template, colors: meta.design.colors, typography: meta.typography, page: meta.page, layout: meta.layout, level: meta.design.level, picture: draft.picture }[target as Exclude<RestoreTarget, `section:${string}`>]
  return clone(value)
}

function write(draft: ResumeData, target: RestoreTarget, value: unknown) {
  const meta = draft.metadata
  if (target.startsWith("section:")) {
    const id = target.slice(8) as SectionId
    if (id === "summary") draft.summary = value as ResumeData["summary"]
    else (draft.sections as Record<string, unknown>)[id] = value
    return
  }
  switch (target) {
    case "template": meta.template = value as ResumeData["metadata"]["template"]; break
    case "colors": meta.design.colors = value as ResumeData["metadata"]["design"]["colors"]; break
    case "typography": meta.typography = value as ResumeData["metadata"]["typography"]; break
    case "page": meta.page = value as ResumeData["metadata"]["page"]; break
    case "layout": meta.layout = value as ResumeData["metadata"]["layout"]; break
    case "level": meta.design.level = value as ResumeData["metadata"]["design"]["level"]; break
    case "picture": draft.picture = value as ResumeData["picture"]; break
  }
}

function targetOf(op: AssistantOp): RestoreTarget {
  switch (op.type) {
    case "template": case "colors": case "typography": case "page": case "layout": case "picture": return op.type
    case "level": return "level"
    case "moveSection": return "layout"
    case "sectionVisibility": case "sectionTitle": case "sectionColumns": return `section:${op.section}`
  }
}

/** Cambia el borrador (immer). Devuelve false si la acción no tenía nada válido que aplicar. */
function mutate(draft: ResumeData, op: AssistantOp): boolean {
  const meta = draft.metadata
  switch (op.type) {
    case "template":
      meta.template = op.template
      return true
    case "colors": {
      let changed = false
      for (const key of ["primary", "text", "background"] as const) {
        const value = op[key] && toRgba(op[key])
        if (value) { meta.design.colors[key] = value; changed = true }
      }
      return changed
    }
    case "typography": {
      const family = op.fontFamily && getFont(op.fontFamily) ? op.fontFamily : undefined
      if (!family && op.fontSize === undefined && op.lineHeight === undefined) return false
      for (const target of op.target === "both" ? (["body", "heading"] as const) : [op.target]) {
        if (family) meta.typography[target].fontFamily = family
        if (op.fontSize !== undefined) meta.typography[target].fontSize = Math.round(op.fontSize * 2) / 2
        if (op.lineHeight !== undefined) meta.typography[target].lineHeight = Math.round(op.lineHeight * 100) / 100
      }
      return true
    }
    case "page": {
      let changed = false
      for (const key of ["marginX", "marginY", "gapX", "gapY", "format", "locale", "hideIcons"] as const) {
        if (op[key] === undefined) continue
        ;(meta.page as Record<string, unknown>)[key] = op[key]
        changed = true
      }
      return changed
    }
    case "layout": {
      if (op.sidebarWidth === undefined && op.fullWidth === undefined) return false
      if (op.sidebarWidth !== undefined) meta.layout.sidebarWidth = Math.round(op.sidebarWidth)
      if (op.fullWidth !== undefined) {
        for (const page of meta.layout.pages) {
          page.fullWidth = op.fullWidth
          // A una columna, todo pasa a la principal para que ninguna sección quede fuera de la hoja.
          if (op.fullWidth) { page.main.push(...page.sidebar); page.sidebar = [] }
        }
      }
      return true
    }
    case "moveSection": {
      const page = meta.layout.pages[0]
      if (!page) return false
      for (const each of meta.layout.pages) {
        each.main = each.main.filter((id) => id !== op.section)
        each.sidebar = each.sidebar.filter((id) => id !== op.section)
      }
      if (op.column === "sidebar") page.fullWidth = false
      const list = page[op.column]
      list.splice(Math.min(op.position ?? list.length, list.length), 0, op.section)
      return true
    }
    case "sectionVisibility":
      sectionOf(draft, op.section).hidden = op.hidden
      return true
    case "sectionTitle":
      sectionOf(draft, op.section).title = op.title.trim()
      return true
    case "sectionColumns":
      sectionOf(draft, op.section).columns = op.columns
      return true
    case "picture": {
      let changed = false
      for (const key of ["hidden", "size", "borderRadius"] as const) {
        if (op[key] === undefined) continue
        ;(draft.picture as Record<string, unknown>)[key] = op[key]
        changed = true
      }
      return changed
    }
    case "level":
      meta.design.level.type = op.style
      return true
  }
}

/** Aplica acciones sobre el borrador (immer) y devuelve las que las deshacen, en el orden correcto. */
export function applyOps(draft: ResumeData, ops: AppliedOp[]): AppliedOp[] {
  const inverses: AppliedOp[] = []
  for (const op of ops) {
    if (op.type === "restore") {
      inverses.push({ type: "restore", target: op.target, value: read(draft, op.target) })
      write(draft, op.target, structuredClone(op.value))
      continue
    }
    const target = targetOf(op)
    const before = read(draft, target)
    if (mutate(draft, op)) inverses.push({ type: "restore", target, value: before })
  }
  return inverses.reverse()
}

// ---------- Describir ----------

export type OpChange = { label: string; detail: string; swatch?: string; panel: string }

const fmt = (value: number) => String(Math.round(value * 10) / 10).replace(".", ",")

/** Texto de cada cambio para el chat (con el valor anterior) y el panel lateral donde se ve. */
export function describeOps(before: ResumeData, ops: AssistantOp[]): OpChange[] {
  const meta = before.metadata
  return ops.flatMap((op): OpChange[] => {
    switch (op.type) {
      case "template":
        return [{ label: "Plantilla", detail: cap(meta.template) + " → " + cap(op.template), panel: "template" }]
      case "colors":
        return (["primary", "text", "background"] as const).filter((key) => op[key] && toRgba(op[key])).map((key) => ({
          label: { primary: "Color principal", text: "Color del texto", background: "Color de fondo" }[key],
          detail: "actualizado", swatch: toRgba(op[key] as string) ?? undefined, panel: "design",
        }))
      case "typography": {
        const name = { body: "Texto", heading: "Títulos", both: "Texto y títulos" }[op.target]
        const current = meta.typography[op.target === "both" ? "body" : op.target]
        const out: OpChange[] = []
        if (op.fontFamily && getFont(op.fontFamily)) out.push({ label: name + ": tipografía", detail: current.fontFamily + " → " + op.fontFamily, panel: "typography" })
        if (op.fontSize !== undefined) out.push({ label: name + ": tamaño", detail: fmt(current.fontSize) + " → " + fmt(op.fontSize) + " pt", panel: "typography" })
        if (op.lineHeight !== undefined) out.push({ label: name + ": interlineado", detail: fmt(current.lineHeight) + " → " + fmt(op.lineHeight), panel: "typography" })
        return out
      }
      case "page": {
        const out: OpChange[] = []
        if (op.marginX !== undefined || op.marginY !== undefined) out.push({ label: "Márgenes", detail: `${fmt(op.marginX ?? meta.page.marginX)} × ${fmt(op.marginY ?? meta.page.marginY)} pt`, panel: "page" })
        if (op.gapX !== undefined || op.gapY !== undefined) out.push({ label: "Espacio entre secciones", detail: `${fmt(op.gapX ?? meta.page.gapX)} × ${fmt(op.gapY ?? meta.page.gapY)} pt`, panel: "page" })
        if (op.format) out.push({ label: "Tamaño de hoja", detail: op.format === "a4" ? "A4" : "Carta", panel: "page" })
        if (op.locale) out.push({ label: "Idioma de los títulos", detail: op.locale === "en-US" ? "Inglés" : "Español", panel: "page" })
        if (op.hideIcons !== undefined) out.push({ label: "Íconos", detail: op.hideIcons ? "ocultos" : "visibles", panel: "page" })
        return out
      }
      case "layout": {
        const out: OpChange[] = []
        if (op.sidebarWidth !== undefined) out.push({ label: "Ancho de la barra lateral", detail: fmt(meta.layout.sidebarWidth) + " → " + fmt(op.sidebarWidth) + " %", panel: "layout" })
        if (op.fullWidth !== undefined) out.push({ label: "Columnas", detail: op.fullWidth ? "una columna" : "dos columnas", panel: "layout" })
        return out
      }
      case "moveSection":
        return [{ label: sectionNames[op.section], detail: op.column === "main" ? "a la columna principal" : "a la barra lateral", panel: "layout" }]
      case "sectionVisibility":
        return [{ label: sectionNames[op.section], detail: op.hidden ? "oculta" : "visible", panel: op.section }]
      case "sectionTitle":
        return [{ label: "Título de " + sectionNames[op.section], detail: "«" + op.title + "»", panel: op.section }]
      case "sectionColumns":
        return [{ label: sectionNames[op.section], detail: op.columns + (op.columns === 1 ? " columna" : " columnas"), panel: op.section }]
      case "picture": {
        const out: OpChange[] = []
        if (op.hidden !== undefined) out.push({ label: "Foto", detail: op.hidden ? "oculta" : "visible", panel: "picture" })
        if (op.size !== undefined) out.push({ label: "Tamaño de la foto", detail: fmt(before.picture.size) + " → " + fmt(op.size) + " pt", panel: "picture" })
        if (op.borderRadius !== undefined) out.push({ label: "Bordes de la foto", detail: fmt(op.borderRadius) + " pt", panel: "picture" })
        return out
      }
      case "level":
        return [{ label: "Nivel de habilidades", detail: levelNames[op.style], panel: "design" }]
    }
  })
}

const levelNames = { hidden: "sin nivel", circle: "círculos", square: "cuadrados", rectangle: "rectángulos", "rectangle-full": "barras llenas", "progress-bar": "barra de progreso" } as const

const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** Resumen compacto del diseño actual (contexto para la IA). */
export function designSummary(data: ResumeData) {
  const { metadata: meta } = data
  const page = meta.layout.pages[0]
  return {
    template: meta.template,
    colors: meta.design.colors,
    typography: meta.typography,
    page: meta.page,
    layout: { sidebarWidth: meta.layout.sidebarWidth, fullWidth: page?.fullWidth ?? true, main: page?.main ?? [], sidebar: page?.sidebar ?? [] },
    sections: Object.fromEntries(sectionIds.map((id) => {
      const section = id === "summary" ? data.summary : data.sections[id]
      return [id, { title: section.title, hidden: section.hidden, columns: section.columns, items: id === "summary" ? undefined : data.sections[id].items.length }]
    })),
    picture: { hidden: data.picture.hidden, hasPhoto: Boolean(data.picture.url), size: data.picture.size },
    level: meta.design.level.type,
  }
}
