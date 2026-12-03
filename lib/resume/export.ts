import { documentLines, isReactiveTemplate, templates, type LineKind, type Resume, type ResumeLine } from "./model"

const ptWidth = 595.28
const ptHeight = 841.89

function lineStyle(line: ResumeLine, theme: (typeof templates)[Resume["template"]]) {
  const { kind } = line
  const size = kind === "name" ? theme.name : kind === "role" ? theme.size + 2 : kind === "heading" ? theme.size + 1 :
    kind === "meta" || kind === "contact" ? theme.size - 1 : theme.size
  return {
    size,
    weight: kind === "name" || kind === "heading" || kind === "item" ? "bold" : "regular",
    muted: kind === "contact" || kind === "meta",
    before: kind === "heading" ? theme.gap : kind === "item" ? 4 : 0,
    after: kind === "name" ? 4 : kind === "heading" ? 3 : 2,
  } as const
}

async function pdf(resume: Resume) {
  const { PDFDocument, StandardFonts, grayscale } = await import("pdf-lib")
  const document = await PDFDocument.create()
  const theme = templates[resume.template]
  document.setTitle(resume.basics.name ? "CV - " + resume.basics.name : "Currículum")
  const serif = theme.font === "Georgia"
  const regular = await document.embedFont(serif ? StandardFonts.TimesRoman : StandardFonts.Helvetica)
  const bold = await document.embedFont(serif ? StandardFonts.TimesRomanBold : StandardFonts.HelveticaBold)
  const permitted = new Set(regular.getCharacterSet())
  const printable = (text: string) => [...text.normalize("NFC")].map((char) => {
    if (/\s/u.test(char)) return " "
    if (permitted.has(char.codePointAt(0)!)) return char
    throw new Error("El PDF no admite algún carácter de tu CV. Descarga en Word para conservarlo.")
  }).join("")
  const maxWidth = ptWidth - 2 * theme.margin
  let page = document.addPage([ptWidth, ptHeight])
  let y = ptHeight - theme.margin
  const advance = (height: number) => {
    if (y - height >= theme.margin) return
    page = document.addPage([ptWidth, ptHeight])
    y = ptHeight - theme.margin
  }
  for (const line of documentLines(resume)) {
    const style = lineStyle(line, theme)
    const font = style.weight === "bold" ? bold : regular
    const isBullet = line.kind === "bullet"
    const step = style.size * 1.3
    const inset = isBullet ? 13 : 0
    const width = maxWidth - inset
    const fits = (text: string) => font.widthOfTextAtSize(text, style.size) <= width
    const rows: string[] = []
    for (const paragraph of line.text.split(/\n/)) {
      let current = ""
      for (const word of printable(paragraph).split(/\s+/).filter(Boolean)) {
        const joined = current ? current + " " + word : word
        if (fits(joined)) {
          current = joined
          continue
        }
        if (current) rows.push(current)
        current = ""
        for (const char of word) {
          if (!fits(current + char)) {
            rows.push(current)
            current = ""
          }
          current += char
        }
      }
      if (current) rows.push(current)
    }
    if (!rows.length) continue
    const keep = line.kind === "heading" || line.kind === "item" ? theme.size * 1.6 : 0
    advance(style.before + step + keep)
    y -= style.before
    if (line.kind === "heading" && theme.rule) {
      page.drawLine({ start: { x: theme.margin, y: y + 1 }, end: { x: ptWidth - theme.margin, y: y + 1 }, thickness: 0.45, color: grayscale(0.72) })
      y -= 5
    }
    for (const [index, row] of rows.entries()) {
      advance(step)
      if (isBullet && index === 0) page.drawText("•", { x: theme.margin + 2, y: y - style.size, size: style.size, font })
      page.drawText(row, { x: theme.margin + inset, y: y - style.size, size: style.size, font, color: grayscale(style.muted ? 0.29 : 0.08) })
      y -= step
    }
    y -= style.after
  }
  const bytes = await document.save()
  return new Blob([new Uint8Array(bytes)], { type: "application/pdf" })
}

async function docx(resume: Resume) {
  const { BorderStyle, Document, HeadingLevel, Packer, Paragraph, TextRun } = await import("docx")
  const theme = templates[resume.template]
  const paragraphs = documentLines(resume).map((line) => {
    const style = lineStyle(line, theme)
    const kind = line.kind as LineKind
    return new Paragraph({
      heading: kind === "heading" ? HeadingLevel.HEADING_1 : undefined,
      keepNext: kind === "heading" || kind === "item" || kind === "name",
      spacing: { before: style.before * 20, after: style.after * 20, line: 285 },
      border: kind === "heading" && theme.rule ? { top: { style: BorderStyle.SINGLE, size: 4, color: "BBBBBB", space: 4 } } : undefined,
      bullet: kind === "bullet" ? { level: 0 } : undefined,
      children: line.text.split("\n").map((text, index) => new TextRun({
        text, break: index ? 1 : undefined, font: theme.font, size: style.size * 2,
        bold: style.weight === "bold", color: style.muted ? "474747" : "161616",
        language: { value: resume.language === "es" ? "es-CL" : "en-US" },
      })),
    })
  })
  const margin = theme.margin * 20
  const document = new Document({
    title: resume.basics.name ? "CV - " + resume.basics.name : "Currículum",
    sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: margin, right: margin, bottom: margin, left: margin } } }, children: paragraphs }],
  })
  return Packer.toBlob(document)
}

export function renderResume(resume: Resume, format: "pdf" | "docx") {
  if (format === "pdf" && isReactiveTemplate(resume.template)) return renderReactivePdf(resume)
  return format === "pdf" ? pdf(resume) : docx(resume)
}

let reactiveQueue: Promise<unknown> = Promise.resolve()

export function renderReactivePdf(resume: Resume): Promise<Blob> {
  const next = reactiveQueue.then(async () => {
    // Mismo motor que el editor: plantillas de Reactive Resume (vendor/reactive-resume).
    const [{ createResumePdfBlob }, { toReactiveResume }] = await Promise.all([
      import("@rr-web/libs/resume/pdf-document"), import("./rr-bridge"),
    ])
    return createResumePdfBlob(toReactiveResume(resume, isReactiveTemplate(resume.template) ? resume.template : undefined))
  })
  reactiveQueue = next.catch(() => undefined)
  return next
}
