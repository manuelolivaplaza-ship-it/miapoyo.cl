import { connection } from "next/server"
import { z } from "zod"
import { acceptsMutation, authenticatedAccount, privateJson } from "@/lib/account/server"
import { logAiError } from "@/lib/ai/client"
import { aiConfigured, ia } from "@/lib/ai/config"
import { cleanText, detectKind, ExtractError, extractText } from "@/lib/ai/extract"
import { clientIp, consumePersistent } from "@/lib/ai/rate-limit"
import { redactPersonalData } from "@/lib/privacy/redact"
import { planResumeEdit, structureResume } from "@/lib/resume/ai"
import { guideSchema, resumeSchema } from "@/lib/resume/model"
import { groundModel, resumeFromGuide, resumeFromText } from "@/lib/resume/source"
import { applyEdit, editableProse, inferEdit } from "@/lib/resume/suggestions"

export const maxDuration = 90

const maxBytes = ia.limits.cvMaxMb * 1024 * 1024
const requests = z.discriminatedUnion("action", [
  z.object({ action: z.literal("guide"), guide: guideSchema, consent: z.literal(true) }),
  z.object({ action: z.literal("edit"), resume: resumeSchema, instruction: z.string().trim().min(1).max(500), offer: z.string().max(10_000), focus: z.string().max(100).optional(), consent: z.literal(true) }),
])

function reply(value: unknown, status = 200) {
  return Response.json(value, { status, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } })
}

export async function GET() {
  await connection()
  return reply({ available: aiConfigured() })
}

async function importResume(request: Request) {
  const limit = await consumePersistent("resume", clientIp(request))
  if (!limit.ok) return reply({ message: limit.message }, 429)

  const form = await request.formData().catch(() => null)
  const file = form?.get("file")
  if (!(file instanceof File) || !file.size || !/\.(pdf|docx)$/i.test(file.name)) {
    return reply({ message: "Elige un PDF con texto o un archivo Word (.docx)." }, 400)
  }
  if (file.size > maxBytes) return reply({ message: "El archivo supera el máximo de " + ia.limits.cvMaxMb + " MB." }, 413)
  let text: string
  try {
    const bytes = new Uint8Array(await file.arrayBuffer())
    text = cleanText((await extractText(detectKind(file, bytes), bytes)).text)
  } catch (error) {
    return reply({ message: error instanceof ExtractError ? error.message : "No pudimos leer ese archivo." }, 422)
  }
  if (text.length < 15) return reply({ message: "No encontramos texto legible. Si tu PDF es un escaneo, exporta una versión con texto o usa el editor manual." }, 422)
  if (text.length > ia.limits.cvMaxChars) return reply({ message: "El currículum es demasiado largo. Deja las experiencias más recientes y vuelve a importarlo." }, 422)

  const baseline = resumeFromText(text)
  if (form?.get("consent") !== "true") return reply({ resume: baseline, ai: false })
  if (!aiConfigured()) return reply({ resume: baseline, ai: false, notice: "La IA está temporalmente sin servicio. Organizamos el texto con reglas locales. Revisa los campos antes de exportar." })
  const redacted = redactPersonalData(text).text
  try {
    const model = await structureResume(redacted, request.signal)
    return reply({ resume: groundModel(model, baseline, redacted), ai: true })
  } catch (error) {
    logAiError("resume-import", error)
    return reply({ resume: baseline, ai: false, notice: "La IA no pudo organizar este archivo. Conservamos los campos detectados para que los revises." })
  }
}

export async function POST(request: Request) {
  if (!acceptsMutation(request)) return privateJson({ message: "Solicitud no permitida." }, 403)
  const length = Number(request.headers.get("content-length") ?? 0)
  if (request.headers.get("content-type")?.startsWith("multipart/form-data")) {
    if (length > maxBytes + 100_000) return reply({ message: "El archivo supera el tamaño permitido." }, 413)
    return importResume(request)
  }
  const auth = await authenticatedAccount(request)
  if (auth.error) return auth.error
  if (length > 350_000) return reply({ message: "El contenido es demasiado largo." }, 413)
  const raw = await request.text().catch(() => "")
  if (raw.length > 175_000) return reply({ message: "El contenido es demasiado largo." }, 413)
  let input: unknown
  try { input = JSON.parse(raw) } catch { return reply({ message: "No pudimos leer la solicitud." }, 400) }
  const parsed = requests.safeParse(input)
  if (!parsed.success) return reply({ message: "Revisa el contenido y el permiso para usar IA." }, 400)
  const data = parsed.data
  if (!aiConfigured()) return reply({ message: "La IA está temporalmente sin servicio. Puedes continuar con las reglas locales." }, 503)
  const limit = await consumePersistent("resume", clientIp(request))
  if (!limit.ok) return reply({ message: limit.message }, 429)
  try {
    if (data.action === "guide") {
      const { guide } = data
      const model = await structureResume(guide, request.signal)
      return reply({ resume: groundModel(model, resumeFromGuide(guide), guide), ai: true })
    }
    const fields = editableProse(data.resume)
    const plan = await planResumeEdit(data.instruction, fields, Boolean(data.offer.trim()), request.signal)
    if (data.focus && fields.some(({ key }) => key === data.focus)) plan.focus = [data.focus]
    return reply({ ...applyEdit(data.resume, plan, data.offer), ai: true })
  } catch (error) {
    logAiError("resume-builder", error)
    if (data.action === "edit") {
      const plan = inferEdit(data.instruction, Boolean(data.offer.trim()))
      if (data.focus) plan.focus = [data.focus]
      return reply({ ...applyEdit(data.resume, plan, data.offer), ai: false })
    }
    return reply({ message: "La IA no pudo organizar las respuestas. Puedes reintentar o usar la opción sin IA." }, 502)
  }
}
