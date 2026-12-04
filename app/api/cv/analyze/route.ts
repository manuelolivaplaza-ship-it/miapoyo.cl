import { connection } from "next/server"
import { acceptsMutation, authenticatedAccount } from "@/lib/account/server"
import { isGuestAiAvailable, requireGuestAiReady, reserveAiBudget, settleAiBudget } from "@/lib/ai/budget"
import { isProviderBusy, logAiError } from "@/lib/ai/client"
import { AI_UNAVAILABLE_MESSAGE, aiConfigured, ia } from "@/lib/ai/config"
import { AnalysisError, analyzeCv } from "@/lib/ai/cv-analysis"
import type { ApiError } from "@/lib/ai/cv-types"
import { cleanText, detectKind, ExtractError, extractText } from "@/lib/ai/extract"
import { applyGuestCookie, resolveGuestIdentity } from "@/lib/ai/guest-identity"
import { consumePersistent } from "@/lib/ai/rate-limit"
import { requireTurnstile } from "@/lib/ai/turnstile"
import { getCargo, getRegion } from "@/lib/data/official"
import { redactPersonalData } from "@/lib/privacy/redact"

// Node.js es el runtime por defecto con Cache Components: no se exporta `runtime`.
export const maxDuration = 90

/** Dice si el análisis con IA está disponible (hay clave y modelo configurados). */
export async function GET() {
  await connection()
  return Response.json({ available: isGuestAiAvailable() }, { headers: { "Cache-Control": "no-store" } })
}

const MAX_BYTES = ia.limits.cvMaxMb * 1024 * 1024

function fail(status: number, error: string, message: string, extra: Partial<ApiError> = {}) {
  const body: ApiError = { error, message, ...extra }
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } })
}

/**
 * Analiza un CV. El archivo se procesa en memoria y se descarta al terminar: no se guarda
 * el archivo, el texto ni el resultado. Los errores se registran sin contenido del CV.
 */
export async function POST(request: Request) {
  if (!acceptsMutation(request)) return fail(403, "forbidden", "Solicitud no permitida.")
  const auth = await authenticatedAccount(request)
  const isSignedIn = !auth.error
  if (!isSignedIn) {
    const ready = requireGuestAiReady()
    if (!ready.ok) return fail(ready.status, ready.error, ready.message)
  } else if (!aiConfigured()) {
    return fail(503, "ai_unavailable", AI_UNAVAILABLE_MESSAGE)
  }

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

  const guest = isSignedIn ? null : resolveGuestIdentity(request)
  const respond = (res: Response) => applyGuestCookie(res, guest?.cookieToSet)

  if (guest) {
    const turnstile = await requireTurnstile(String(form.get("turnstileToken") ?? "") || null, guest.ipPrefix)
    if (!turnstile.ok) {
      return respond(
        fail(
          turnstile.status,
          turnstile.status === 503 ? "turnstile_unavailable" : "bot_check_failed",
          turnstile.error,
        ),
      )
    }
  }

  const limit = isSignedIn
    ? await consumePersistent("analysis", auth.user.id)
    : await consumePersistent("guestAnalysis", guest!.ipPrefix)
  if (!limit.ok) {
    if (limit.unavailable) {
      return respond(fail(503, "rate_limit_unavailable", limit.message))
    }
    const message = isSignedIn
      ? limit.message
      : `Como invitado puedes analizar ${ia.guest.analysesPerDay} currículum al día. Crea una cuenta gratuita para analizar hasta ${ia.limits.analysesPerDay} al día.`
    return respond(fail(429, "rate_limit", message, { retryAfterSeconds: limit.retryAfterSeconds }))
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
    if (err instanceof ExtractError) return respond(fail(422, `extract_${err.code}`, err.message))
    logAiError("cv-extract", err)
    return respond(
      fail(422, "extract_ilegible", "No pudimos leer el archivo. Prueba exportarlo de nuevo o pega el texto."),
    )
  }

  const text = cleanText(rawText)
  if (text.length < ia.limits.cvMinChars) {
    return respond(
      fail(
        422,
        "too_short",
        "Casi no encontramos texto. Si tu PDF es una imagen o un escaneo, pega el texto de tu CV en el cuadro.",
      ),
    )
  }
  if (text.length > ia.limits.cvMaxChars) {
    return respond(
      fail(
        422,
        "too_long",
        "El texto del CV es demasiado largo para analizarlo completo. Deja las experiencias más recientes y vuelve a intentarlo.",
      ),
    )
  }

  const budget = await reserveAiBudget({
    actorType: isSignedIn ? "user" : "guest",
    actorId: isSignedIn ? auth.user.id : guest!.guestId,
    route: "/api/cv/analyze",
    estimatedUsd: 0.005,
  })
  if (!budget.ok) {
    return respond(fail(budget.status, budget.error, budget.message))
  }

  const { text: redacted, counts } = redactPersonalData(text)

  try {
    const analysis = await analyzeCv({
      cargo,
      regionSlug: region?.slug ?? null,
      text: redacted,
      counts,
      pages,
      maxTokens: isSignedIn ? ia.modelo.cvMaxTokens : ia.guest.cvMaxTokens,
    })
    await settleAiBudget(
      budget.logIds,
      analysis.cached
        ? undefined
        : {
            promptTokens: analysis.usage?.promptTokens,
            completionTokens: analysis.usage?.completionTokens,
            reasoningTokens: analysis.usage?.reasoningTokens,
            allowanceUsd: analysis.usage?.allowanceUsd,
            inputChars: analysis.inputChars,
            outputChars: analysis.outputChars,
          },
    )
    return respond(Response.json(analysis.result, { headers: { "Cache-Control": "no-store" } }))
  } catch (err) {
    await settleAiBudget(budget.logIds)
    if (err instanceof AnalysisError) {
      if (err.code === "no_cv") {
        return respond(fail(422, "not_a_cv", "El texto no parece un currículum. Revisa que subiste el archivo correcto."))
      }
      logAiError("cv-analysis", err)
      return respond(fail(502, `analysis_${err.code}`, "No pudimos completar el análisis. Vuelve a intentarlo en un momento."))
    }
    logAiError("cv-analysis", err)
    if (isProviderBusy(err)) {
      return respond(fail(503, "ai_busy", "El servicio de IA está con mucha demanda. Vuelve a intentarlo en unos minutos."))
    }
    return respond(fail(502, "analysis_failed", "No pudimos completar el análisis. Vuelve a intentarlo en un momento."))
  }
}
