/**
 * Genera las plantillas DOCX descargables de las guías (originales de MiApoyo).
 *
 *   npx tsx scripts/content/plantillas.ts
 *
 * Salida: public/plantillas/*.docx (nombres estables, referenciados desde content/guias/*.ts).
 * Los textos entre [corchetes] son marcadores para que la persona los reemplace.
 */
import { mkdirSync, writeFileSync } from "node:fs"
import path from "node:path"
import { AlignmentType, BorderStyle, Document, HeadingLevel, Packer, Paragraph, TextRun } from "docx"

const FONT = "Calibri"
const OUT = path.join(process.cwd(), "public", "plantillas")

const run = (text: string, opts: { bold?: boolean; size?: number; italics?: boolean; color?: string } = {}) =>
  new TextRun({ text, font: FONT, size: opts.size ?? 22, bold: opts.bold, italics: opts.italics, color: opts.color })

const p = (text: string, opts: { bold?: boolean; after?: number; align?: (typeof AlignmentType)[keyof typeof AlignmentType] } = {}) =>
  new Paragraph({ children: [run(text, { bold: opts.bold })], spacing: { after: opts.after ?? 80 }, alignment: opts.align })

const name = (text: string) =>
  new Paragraph({ children: [run(text, { bold: true, size: 36 })], spacing: { after: 40 } })

const contact = (text: string) => new Paragraph({ children: [run(text, { size: 20 })], spacing: { after: 160 } })

const h = (text: string) =>
  new Paragraph({
    heading: HeadingLevel.HEADING_2,
    children: [run(text.toUpperCase(), { bold: true, size: 22 })],
    spacing: { before: 240, after: 80 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "000000", space: 2 } },
  })

const bullet = (text: string) =>
  new Paragraph({ children: [run(text)], bullet: { level: 0 }, spacing: { after: 40 } })

const job = (title: string, dates: string) =>
  new Paragraph({
    children: [run(title, { bold: true }), run(`   ${dates}`, { color: "555555" })],
    spacing: { before: 120, after: 40 },
  })

const tip = (text: string) =>
  new Paragraph({ children: [run(text, { italics: true, size: 18, color: "555555" })], spacing: { before: 200 } })

const page = { margin: { top: 1000, bottom: 1000, left: 1200, right: 1200 } }

function doc(children: Paragraph[], title: string) {
  return new Document({
    creator: "MiApoyo",
    title,
    description: "Plantilla original de MiApoyo.cl",
    styles: { default: { document: { run: { font: FONT, size: 22 } } } },
    sections: [{ properties: { page }, children }],
  })
}

const cvCronologico = doc(
  [
    name("[Nombre y apellido]"),
    contact("[Comuna], [Región] · +56 9 [número] · [correo@ejemplo.cl] · [enlace a LinkedIn o portafolio, opcional]"),
    h("Perfil"),
    p("[Dos líneas: tu cargo o área, años de experiencia y lo que sabes hacer mejor. Escríbelo con tus palabras.]"),
    h("Experiencia laboral"),
    job("[Cargo], [Empresa]", "[mes año] a [mes año]"),
    bullet("[Verbo en pasado] + [qué hiciste] + [resultado o cantidad que puedas respaldar]."),
    bullet("[Segundo logro. Si no tienes cifra, describe el alcance: a cuántas personas atendías, qué sistema usabas.]"),
    bullet("[Tercer logro.]"),
    job("[Cargo anterior], [Empresa]", "[mes año] a [mes año]"),
    bullet("[Logro.]"),
    bullet("[Logro.]"),
    h("Educación"),
    job("[Título o carrera], [Institución]", "[año de egreso o titulación]"),
    h("Cursos y certificaciones"),
    bullet("[Nombre del curso], [Institución], [año]"),
    h("Herramientas e idiomas"),
    bullet("[Herramienta o sistema], nivel [básico, intermedio o avanzado]"),
    bullet("[Idioma], nivel [básico, intermedio o avanzado]"),
    h("Referencias"),
    p("[Nombre, cargo y teléfono de una persona que acepte ser contactada, o escribe «Disponibles a solicitud».]"),
    tip(
      "Guía: miapoyo.cl/guias/como-hacer-un-curriculum. Borra este texto, deja el CV en una o dos páginas y guárdalo como PDF con el nombre «CV Nombre Apellido».",
    ),
  ],
  "Plantilla de currículum cronológico (Chile)",
)

const cvSinExperiencia = doc(
  [
    name("[Nombre y apellido]"),
    contact("[Comuna], [Región] · +56 9 [número] · [correo@ejemplo.cl]"),
    h("Perfil"),
    p("[Una o dos líneas: qué estudias o estudiaste, qué tipo de trabajo buscas y una cosa que se te da bien y puedas demostrar.]"),
    h("Educación"),
    job("[Carrera o enseñanza media], [Institución]", "[año de inicio] a [año de egreso o «en curso»]"),
    bullet("[Ramos, proyecto o trabajo final relacionado con el cargo, con una línea de qué hiciste.]"),
    h("Proyectos"),
    job("[Nombre del proyecto]", "[año]"),
    bullet("[Qué hiciste, con qué herramientas y qué resultó. Puede ser un trabajo de ramo, uno personal o de un curso.]"),
    h("Voluntariado y actividades"),
    job("[Actividad u organización]", "[año]"),
    bullet("[Tu responsabilidad concreta: coordinar, atender, recaudar, enseñar.]"),
    h("Habilidades"),
    bullet("[Herramienta o programa] nivel [básico, intermedio o avanzado]"),
    bullet("[Habilidad blanda con un ejemplo breve, por ejemplo: «Atención de público en feria del colegio».]"),
    h("Cursos"),
    bullet("[Nombre del curso], [Institución], [año]"),
    tip(
      "Guía: miapoyo.cl/guias/curriculum-sin-experiencia. Si tienes trabajos informales (cuidado de niños, ventas en feria, reparto), puedes agregar una sección «Experiencia» arriba de Proyectos.",
    ),
  ],
  "Plantilla de currículum sin experiencia (Chile)",
)

const carta = doc(
  [
    new Paragraph({ children: [run("[Nombre y apellido]", { bold: true })], spacing: { after: 20 } }),
    contact("[Correo] · +56 9 [número]"),
    p("[Ciudad], [día] de [mes] de [año]", { after: 200 }),
    p("[Nombre de quien recibe, si lo conoces]", { after: 20 }),
    p("[Cargo en el área de selección o «Equipo de Selección»], [Empresa]", { after: 200 }),
    p("Asunto: Postulación a [nombre exacto del cargo]", { bold: true, after: 200 }),
    p("Estimado/a [Nombre]:"),
    p(
      "[Párrafo 1. Qué cargo postulas, dónde viste el aviso y por qué te interesa esta empresa en concreto. Una o dos frases.]",
      { after: 140 },
    ),
    p(
      "[Párrafo 2. Dos o tres cosas de tu experiencia o estudios que responden a lo que pide el aviso, cada una con un hecho concreto. No repitas el CV completo.]",
      { after: 140 },
    ),
    p(
      "[Párrafo 3. Qué puedes aportar en los primeros meses y tu disponibilidad para una entrevista. Cierra con una frase simple.]",
      { after: 200 },
    ),
    p("Quedo atento/a a su respuesta."),
    p("Saludos cordiales,", { after: 200 }),
    p("[Nombre y apellido]"),
    tip("Guía: miapoyo.cl/guias/carta-de-presentacion. Una página como máximo. Cambia el contenido en cada postulación."),
  ],
  "Plantilla de carta de presentación",
)

const cartaRenuncia = doc(
  [
    p("[Ciudad], [día] de [mes] de [año]", { after: 200 }),
    p("Señor/a [Nombre del empleador o representante legal]", { after: 20 }),
    p("[Razón social de la empresa]", { after: 20 }),
    p("RUT: [RUT de la empresa]", { after: 20 }),
    p("Presente", { after: 200 }),
    p("Asunto: Renuncia voluntaria al cargo de [nombre del cargo]", { bold: true, after: 200 }),
    p("De mi consideración:", { after: 140 }),
    p(
      "Por medio de la presente, comunico a usted mi decisión irrevocable de presentar mi renuncia voluntaria al cargo de [nombre del cargo] que desempeño en [razón social de la empresa] desde el [fecha de inicio del contrato], en conformidad con lo dispuesto en el artículo 159 N° 2 del Código del Trabajo.",
      { after: 140 },
    ),
    p(
      "Mi último día de prestación de servicios será el [último día trabajado], dando cumplimiento al aviso previo de 30 días establecido en la ley.",
      { after: 140 },
    ),
    p(
      "Agradezco la oportunidad laboral brindada durante este período y manifiesto mi disposición para realizar una entrega ordenada de mis funciones y pendientes antes de la fecha indicada.",
      { after: 200 },
    ),
    p("Atentamente,", { after: 280 }),
    p("________________________________________", { after: 40 }),
    p("[Nombre completo del trabajador/a]", { bold: true, after: 20 }),
    p("RUT: [RUT del trabajador/a]", { after: 20 }),
    p("Teléfono / Correo: [+56 9 número · correo@ejemplo.cl]", { after: 200 }),
    tip(
      "Guía: miapoyo.cl/guias/carta-de-renuncia. Para que tenga validez legal frente al empleador (art. 177 del Código del Trabajo), ratifica tu firma ante un ministro de fe: en la Inspección del Trabajo (presencial o en Mi DT con ClaveÚnica) o en una notaría.",
    ),
  ],
  "Plantilla de carta de renuncia voluntaria (Chile)",
)

const files: [string, Document][] = [
  ["plantilla-curriculum-chile.docx", cvCronologico],
  ["plantilla-curriculum-sin-experiencia.docx", cvSinExperiencia],
  ["plantilla-carta-de-presentacion.docx", carta],
  ["plantilla-carta-de-renuncia.docx", cartaRenuncia],
]

async function main() {
  mkdirSync(OUT, { recursive: true })
  for (const [file, d] of files) {
    writeFileSync(path.join(OUT, file), await Packer.toBuffer(d))
    console.log("generado", path.join("public", "plantillas", file))
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
