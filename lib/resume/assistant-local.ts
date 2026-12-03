// Intérprete local de órdenes de diseño para el asistente del editor (sin IA).
// Reconoce pedidos frecuentes en español ("usa colores azules", "títulos más grandes",
// "pasa a dos columnas", "que quepa en una página") y los convierte en acciones de
// assistant-ops con valores absolutos calculados desde el CV actual.
import type { ResumeData } from "@reactive-resume/schema/resume/data"
import { fontList } from "@reactive-resume/fonts"
import { templateSchema, type Template } from "@reactive-resume/schema/templates"
import { sectionIds, sectionNames, type AssistantOp, type SectionId } from "./assistant-ops"

const normalize = (text: string) => text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")

const colorNames: [RegExp, string][] = [
  [/azul (marino|oscuro)|marino/, "#1e3a8a"], [/celeste|turquesa|cian/, "#0e7490"], [/azul/, "#1d4ed8"],
  [/verde (oscuro|bosque)/, "#14532d"], [/verde/, "#15803d"], [/burdeo|vino|granate/, "#7f1d1d"], [/rojo/, "#b91c1c"],
  [/morado|violeta|lila|purpura/, "#6d28d9"], [/rosa|rosado|fucsia/, "#be185d"], [/naranj[ao]/, "#c2410c"],
  [/amarillo|dorado|mostaza/, "#a16207"], [/cafe|marron/, "#78350f"], [/gris/, "#525252"], [/negro/, "#171717"], [/blanco/, "#ffffff"],
]

const sectionWords: [RegExp, SectionId][] = [
  [/resumen|perfil profesional|extracto/, "summary"], [/perfiles|redes/, "profiles"], [/experiencia/, "experience"],
  [/formacion|educacion|estudios/, "education"], [/proyectos/, "projects"], [/habilidades|competencias/, "skills"],
  [/idiomas/, "languages"], [/intereses|hobbies|pasatiempos/, "interests"], [/premios|reconocimientos/, "awards"],
  [/certificaciones|cursos/, "certifications"], [/publicaciones/, "publications"], [/voluntariado/, "volunteer"],
  [/referencias/, "references"],
]

const styleTemplates: [RegExp, string][] = [
  [/creativ|llamativ|colorid/, "azurill"], [/clasic|formal|sobri|tradicional|ejecutiv/, "bronzor"],
  [/minimal|sencill|simple|limpi/, "onyx"], [/modern|actual|fresc/, "gengar"], [/compact|denso/, "ditto"],
]

const fontStyles: [RegExp, string][] = [
  [/(letra|fuente|tipografia).*(serif|clasic|elegante)|serif/, "Merriweather"],
  [/(letra|fuente|tipografia).*(modern|sans|limpi)/, "Inter"],
]

export type LocalResult = { ops: AssistantOp[]; reply: string }

const round = (value: number) => Math.round(value * 2) / 2
const has = (text: string, pattern: RegExp) => pattern.test(text)

export function interpretLocal(message: string, data: ResumeData): LocalResult | null {
  const text = normalize(message)
  const ops: AssistantOp[] = []
  const notes: string[] = []
  const meta = data.metadata
  const bigger = has(text, /(mas )?(grande|grandes|agranda|aumenta|sube|mayor)/) && !has(text, /mas pequen|mas chic|reduc|achic/)
  const smaller = has(text, /(pequen|chic|reduc|achic|disminu|baja el tamano|menor)/)
  const negative = has(text, /\b(quita|oculta|esconde|elimina|saca|sin)\b/)

  // Plantilla por nombre o por estilo.
  const named = templateSchema.options.find((template) => text.includes(template))
  const byStyle = !named && has(text, /plantilla|diseno|estilo|look/) ? styleTemplates.find(([pattern]) => pattern.test(text))?.[1] : undefined
  if (named || byStyle) ops.push({ type: "template", template: (named ?? byStyle) as Template })

  // Colores.
  const hex = message.match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/i)?.[0]
  const colorValue = hex ?? colorNames.find(([pattern]) => pattern.test(text))?.[1]
  if (colorValue && has(text, /color|colores|tono|acento|fondo|titulo|texto|letra|azul|verde|rojo|morado|rosa|naranj|gris|negro|celeste|burdeo|cafe|dorado|turquesa|marino|#/)) {
    if (has(text, /fondo/)) ops.push({ type: "colors", background: colorValue })
    else if (has(text, /(color del texto|color de (la )?letra|texto en|letra en)/)) ops.push({ type: "colors", text: colorValue })
    else ops.push({ type: "colors", primary: colorValue })
  }

  // Tipografía: familia.
  // La familia debe aparecer como palabra completa («intereses» no es la tipografía Inter).
  const isWord = (name: string) => {
    const index = text.indexOf(name)
    if (index < 0) return false
    const before = text[index - 1] ?? " "
    const after = text[index + name.length] ?? " "
    return !/[a-z0-9]/.test(before) && !/[a-z0-9]/.test(after)
  }
  const family = fontList.find((font) => font.family.length > 3 && isWord(normalize(font.family)))?.family
    ?? fontStyles.find(([pattern]) => pattern.test(text))?.[1]
  const typoTarget = has(text, /titul|encabezad|nombre/) ? "heading" : has(text, /texto|cuerpo|parrafo/) ? "body" : "both"
  if (family) ops.push({ type: "typography", target: typoTarget, fontFamily: family })

  // Tamaño de letra.
  const explicitSize = text.match(/(\d{1,2}(?:[.,]\d)?)\s*(pt|puntos)/)?.[1]
  if (has(text, /tamano|letra|fuente|texto|titul|encabezad/) && (bigger || smaller || explicitSize) && !has(text, /foto|imagen|margen|barra/)) {
    const target = has(text, /titul|encabezad/) ? "heading" : "body"
    const current = meta.typography[target].fontSize
    const size = explicitSize ? Number(explicitSize.replace(",", ".")) : round(bigger ? current * (target === "heading" ? 1.2 : 1.1) : current / (target === "heading" ? 1.2 : 1.1))
    ops.push({ type: "typography", target, fontSize: Math.min(36, Math.max(6, size)) })
  }

  // Interlineado.
  if (has(text, /interlineado|espacio entre (las )?lineas/)) {
    const value = meta.typography.body.lineHeight + (smaller || has(text, /menos|junt|compact/) ? -0.15 : 0.15)
    ops.push({ type: "typography", target: "body", lineHeight: Math.min(2.4, Math.max(1, value)) })
  }

  // Márgenes.
  if (has(text, /margen|margenes|borde de la hoja/)) {
    const delta = has(text, /angost|estrech|menos|reduc|pequen|chic/) ? -4 : 6
    ops.push({ type: "page", marginX: Math.max(4, meta.page.marginX + delta), marginY: Math.max(4, meta.page.marginY + delta) })
  }

  // Una página / más compacto.
  if (has(text, /una (sola )?pagina|quepa|compact|mas corto en espacio|menos espacio/)) {
    ops.push({ type: "page", marginX: Math.max(8, meta.page.marginX - 4), marginY: Math.max(8, meta.page.marginY - 4), gapY: Math.max(2, meta.page.gapY - 2) })
    ops.push({ type: "typography", target: "body", fontSize: Math.max(8, round(meta.typography.body.fontSize - 0.5)), lineHeight: Math.max(1.2, meta.typography.body.lineHeight - 0.1) })
    notes.push("Ajusté márgenes, espacios y texto para ganar espacio. Si aún no cabe, conviene acortar descripciones.")
  }

  // Columnas.
  if (has(text, /una (sola )?columna/)) ops.push({ type: "layout", fullWidth: true })
  else if (has(text, /dos columnas|barra lateral|columna lateral/) && !has(text, /ancho|angost|estrech/)) {
    const page = meta.layout.pages[0]
    if (page?.fullWidth || !page?.sidebar.length) {
      ops.push({ type: "layout", fullWidth: false })
      for (const section of ["skills", "languages", "certifications", "interests"] as const) ops.push({ type: "moveSection", section, column: "sidebar" })
    } else {
      notes.push("Tu CV ya está en dos columnas. Puedes pedirme mover una sección a la barra lateral o hacerla más ancha.")
    }
  }
  if (has(text, /barra lateral|columna lateral/) && has(text, /ancha|angost|estrech|grande|pequen/)) {
    const delta = has(text, /angost|estrech|pequen/) ? -5 : 5
    ops.push({ type: "layout", sidebarWidth: Math.min(50, Math.max(10, meta.layout.sidebarWidth + delta)) })
  }

  // Foto.
  if (has(text, /foto|imagen|retrato/)) {
    if (negative) ops.push({ type: "picture", hidden: true })
    else if (bigger || smaller) ops.push({ type: "picture", hidden: false, size: Math.min(200, Math.max(32, data.picture.size + (bigger ? 16 : -16))) })
    else if (has(text, /redond|circul/)) ops.push({ type: "picture", borderRadius: 100 })
    else if (has(text, /muestra|agrega|pon|ver/)) ops.push({ type: "picture", hidden: false })
  }

  // Íconos.
  if (has(text, /icono/)) ops.push({ type: "page", hideIcons: negative })

  // Tamaño de hoja.
  if (has(text, /tamano carta|hoja carta|formato carta|\bcarta\b/)) ops.push({ type: "page", format: "letter" })
  else if (has(text, /\ba4\b/)) ops.push({ type: "page", format: "a4" })

  // Idioma de los títulos (el contenido se traduce con el flujo de redacción).
  if (has(text, /titulos? en ingles/)) ops.push({ type: "page", locale: "en-US" })
  else if (has(text, /titulos? en espanol/)) ops.push({ type: "page", locale: "es-ES" })

  // Mostrar u ocultar secciones.
  if (!has(text, /foto|imagen|icono/)) {
    for (const [pattern, section] of sectionWords) {
      if (!pattern.test(text)) continue
      if (has(text, /\b(oculta|esconde|quita|saca|elimina)\b/)) ops.push({ type: "sectionVisibility", section, hidden: true })
      else if (has(text, /\b(muestra|mostrar|vuelve a mostrar)\b/)) ops.push({ type: "sectionVisibility", section, hidden: false })
      else if (has(text, /(a|en) la barra lateral|al costado/)) ops.push({ type: "moveSection", section, column: "sidebar" })
      else if (has(text, /columna principal|al centro/)) ops.push({ type: "moveSection", section, column: "main" })
      else if (has(text, /primero|arriba|al inicio/)) ops.push({ type: "moveSection", section, column: "main", position: 0 })
    }
  }

  // Niveles de habilidades.
  if (has(text, /nivel|barras de progreso/)) {
    if (has(text, /barra/)) ops.push({ type: "level", style: "progress-bar" })
    else if (has(text, /circul|punto/)) ops.push({ type: "level", style: "circle" })
    else if (negative) ops.push({ type: "level", style: "hidden" })
  }

  if (!ops.length) return notes.length ? { ops, reply: notes.join(" ") } : null
  return { ops, reply: ["Listo. Apliqué estos cambios en tu CV y en el panel lateral.", ...notes].join(" ") }
}

export const localExamples = [
  "Usa colores azules", "Títulos más grandes", "Pasa a dos columnas", "Que quepa en una página",
  "Plantilla más moderna", "Oculta la foto", "Letra Merriweather", "Márgenes más amplios",
]

export { sectionIds, sectionNames }
