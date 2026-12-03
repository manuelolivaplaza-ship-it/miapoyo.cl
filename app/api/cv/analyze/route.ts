import { createHash } from "node:crypto"
import { connection } from "next/server"
import { acceptsMutation, authenticatedAccount } from "@/lib/account/server"
import { AnalysisError, analyzeCv } from "@/lib/ai/cv-analysis"
import { logAiError, isProviderBusy } from "@/lib/ai/client"
import { AI_UNAVAILABLE_MESSAGE, aiConfigured, ia, turnstileEnabled } from "@/lib/ai/config"
import type { ApiError } from "@/lib/ai/cv-types"
import { cleanText, detectKind, ExtractError, extractText } from "@/lib/ai/extract"
import { consumePersistent, clientIp } from "@/lib/ai/rate-limit"
import { verifyTurnstile } from "@/lib/ai/turnstile"
import { getCargo, getRegion } from "@/lib/data/official"
import { redactPersonalData } from "@/lib/privacy/redact"

// Node.js es el runtime por defecto con Cache Components: no se exporta `runtime`.
export const maxDuration = 90

/** Dice si el análisis con IA está disponible (hay clave configurada). */
export async function GET() {
  await connection()
  return Response.json({ available: aiConfigured() }, { headers: { "Cache-Control": "no-store" } })
}

const MAX_BYTES = ia.limits.cvMaxMb * 1024 * 1024

function fail(status: number, error: string, message: string, extra: Partial<ApiError> = {}) {
  const body: ApiError = { error, message, ...extra }
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } })
}

function deriveGuestHash(request: Request, ip: string): string {
  const ua = request.headers.get("user-agent") ?? ""
  const lang = request.headers.get("accept-language") ?? ""
  return createHash("sha256").update(`${ip}|${ua}|${lang}`).digest("hex")
}

/**
 * Analiza un CV. El archivo se procesa en memoria y se descarta al terminar: no se guarda
 * el archivo, el texto ni el resultado. Los errores se registran sin contenido del CV.
 */
export async function POST(request: Request) {
  if (!acceptsMutation(request)) return fail(403, "forbidden", "Solicitud no permitida.")
  const auth = await authenticatedAccount(request)
  const isSignedIn = !auth.error
  if (!aiConfigured()) return fail(503, "ai_unavailable", AI_UNAVAILABLE_MESSAGE)

  const length = Number(request.headers.get("content-length") ?? 0)
  if (length > MAX_BYTES + 200_000) {
    return fail(413, "too_large", `El archivo pesa más de ${ia.limits.cvMaxMb} MB. Expórtalo de nuevo o comprímelo.`)
  }

  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return fail(400, "bad_request", "No pudimos leer el formulario. Vuelve a intentarlo.")
  }

  // Consentimiento explícito: sin él no se procesa nada.
  if (form.get("consent") !== "true") {
    return fail(400, "consent_required", "Marca la casilla de consentimiento para que podamos analizar tu CV.")
  }
  // Comunicaciones de ProgramBI: solo un booleano. No se guarda ni se usa aquí.
  // TODO: cuando existan cuentas y un destino real, registrar esta preferencia (hoy se descarta).
  const wantsProgrambiMessages = form.get("marketing") === "true"
  void wantsProgrambiMessages

  const cargo = getCargo(String(form.get("cargo") ?? ""))
  if (!cargo) return fail(400, "bad_cargo", "Elige un cargo de la lista.")
  const regionRaw = String(form.get("region") ?? "")
  const region = regionRaw ? getRegion(regionRaw) : null
  if (regionRaw && !region) return fail(400, "bad_region", "Elige una región de la lista.")

  const file = form.get("file")
  const pasted = form.get("text")
  const hasFile = file instanceof File && file.size > 0
  const hasText = typeof pasted === "string" && pasted.trim().length > 0
  if (!hasFile && !hasText) return fail(400, "no_input", "Sube tu CV o pega su texto.")
  if (hasFile && file.size > MAX_BYTES) {
    return fail(413, "too_large", `El archivo pesa más de ${ia.limits.cvMaxMb} MB. Expórtalo de nuevo o comprímelo.`)
  }

  const ip = clientIp(request)
  if (turnstileEnabled()) {
    const ok = await verifyTurnstile(String(form.get("turnstileToken") ?? "") || null, ip)
    if (!ok) return fail(403, "bot_check_failed", "No pudimos verificar que eres una persona. Recarga la página e inténtalo de nuevo.")
  }

  const limit = isSignedIn
    ? await consumePersistent("analysis", auth.user.id)
    : await consumePersistent("guestAnalysis", deriveGuestHash(request, ip))
  if (!limit.ok) {
    const message = isSignedIn
      ? limit.message
      : "Como invitado puedes analizar 1 currículum al día. Crea una cuenta gratuita para analizar hasta 3 al día."
    return fail(429, "rate_limit", message, { retryAfterSeconds: limit.retryAfterSeconds })
  }

  let rawText: string
  let pages: number | null = null
  try {
    if (hasFile) {
      const bytes = new Uint8Array(await file.arrayBuffer())
      const kind = detectKind(file, bytes)
      const extracted = await extractText(kind, bytes)
      rawText = extracted.text
      pages = extracted.pages
    } else {
      rawText = pasted as string
    }
  } catch (err) {
    if (err instanceof ExtractError) return fail(422, `extract_${err.code}`, err.message)
    logAiError("cv-extract", err)
    return fail(422, "extract_ilegible", "No pudimos leer el archivo. Prueba exportarlo de nuevo o pega el texto.")
  }

  const text = cleanText(rawText)
  if (text.length < ia.limits.cvMinChars) {
    return fail(
      422,
      "too_short",
      "Casi no encontramos texto. Si tu PDF es una imagen o un escaneo, pega el texto de tu CV en el cuadro.",
    )
  }
  if (text.length > ia.limits.cvMaxChars) {
    return fail(
      422,
      "too_long",
      "El texto del CV es demasiado largo para analizarlo completo. Deja las experiencias más recientes y vuelve a intentarlo.",
    )
  }

  const { text: redacted, counts } = redactPersonalData(text)

  try {
    const result = await analyzeCv({ cargo, regionSlug: region?.slug ?? null, text: redacted, counts, pages })
    return Response.json(result, { headers: { "Cache-Control": "no-store" } })
  } catch (err) {
    if (err instanceof AnalysisError) {
      if (err.code === "no_cv") {
        return fail(422, "not_a_cv", "El texto no parece un currículum. Revisa que subiste el archivo correcto.")
      }
      logAiError("cv-analysis", err)
      return fail(502, `analysis_${err.code}`, "No pudimos completar el análisis. Vuelve a intentarlo en un momento.")
    }
    logAiError("cv-analysis", err)
    if (isProviderBusy(err)) {
      return fail(503, "ai_busy", "El servicio de IA está con mucha demanda. Vuelve a intentarlo en unos minutos.")
    }
    return fail(502, "analysis_failed", "No pudimos completar el análisis. Vuelve a intentarlo en un momento.")
  }
}
