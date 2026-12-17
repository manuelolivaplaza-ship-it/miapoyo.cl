import { z } from "zod"
import { acceptsMutation, privateJson } from "@/lib/account/server"
import { reserveAiBudget, settleAiBudget } from "@/lib/ai/budget"
import { AI_UNAVAILABLE_MESSAGE, aiConfigured, iaEmpleadores } from "@/lib/ai/config"
import { ExtractError, cleanText, extractText } from "@/lib/ai/extract"
import { consumePersistent } from "@/lib/ai/rate-limit"
import { generateOfferDraftFromText } from "@/lib/empresas/ai-draft"
import { getEmployerSession, requireEmployerPermission, resolveEmployerContext } from "@/lib/empresas/store"

const jsonBodySchema = z.object({
  text: z.string().trim().min(20, "Pega al menos unas líneas con el detalle del cargo.").max(iaEmpleadores.maxTextChars),
})

function isPdfMagic(bytes: Uint8Array): boolean {
  return bytes.length > 4 && String.fromCharCode(...bytes.subarray(0, 5)) === "%PDF-"
}

export async function POST(request: Request) {
  if (!acceptsMutation(request)) {
    return privateJson({ message: "Solicitud no permitida." }, 403)
  }

  const session = await getEmployerSession()
  if (!session) {
    return privateJson({ message: "Inicia sesión en el panel de empresas para continuar." }, 401)
  }

  const ctx = await resolveEmployerContext(session)
  const perm = requireEmployerPermission(ctx, "manage_offers")
  if (!perm.ok) {
    return privateJson({ message: perm.message }, perm.status)
  }

  if (!aiConfigured()) {
    return privateJson({ message: AI_UNAVAILABLE_MESSAGE }, 503)
  }

  const rate = await consumePersistent("employerDraft", perm.employer.id)
  if (!rate.ok) {
    return privateJson({ message: rate.message }, rate.unavailable ? 503 : 429)
  }

  let sourceText = ""
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? ""

  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData().catch(() => null)
    if (!form) {
      return privateJson({ message: "No pudimos leer el formulario enviado." }, 400)
    }

    const file = form.get("file")
    const rawText = typeof form.get("text") === "string" ? String(form.get("text")).trim() : ""

    if (file instanceof File && file.size > 0) {
      if (file.size > iaEmpleadores.maxPdfBytes) {
        return privateJson({ message: "El archivo PDF supera el máximo de 5 MB." }, 400)
      }
      const bytes = new Uint8Array(await file.arrayBuffer())
      if (!isPdfMagic(bytes)) {
        return privateJson({ message: "El archivo debe ser un PDF válido (%PDF-)." }, 400)
      }
      try {
        const extracted = await extractText("pdf", bytes)
        sourceText = cleanText(extracted.text)
      } catch (err) {
        const msg = err instanceof ExtractError ? err.message : "No pudimos leer el PDF. Prueba pegando el texto."
        return privateJson({ message: msg }, 400)
      }
    }

    if (rawText) {
      sourceText = sourceText ? `${rawText}\n\n${sourceText}` : cleanText(rawText)
    }
  } else {
    const parsed = jsonBodySchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) {
      return privateJson({ message: parsed.error.issues[0]?.message ?? "Pega el texto del aviso para continuar." }, 400)
    }
    sourceText = cleanText(parsed.data.text)
  }

  if (sourceText.length < 20) {
    return privateJson({ message: "No encontramos suficiente texto para armar el borrador. Pega al menos unas líneas." }, 400)
  }

  sourceText = sourceText.slice(0, iaEmpleadores.maxTextChars)

  const budget = await reserveAiBudget({
    actorType: "company",
    actorId: perm.employer.id,
    route: "/api/empresas/panel/borrador-ia",
    estimatedUsd: 0.03,
  })
  if (!budget.ok) {
    return privateJson({ message: budget.message, error: budget.error }, budget.status)
  }

  try {
    const { draft, usage, scamFlags } = await generateOfferDraftFromText(sourceText)
    await settleAiBudget(budget.logIds, {
      promptTokens: usage?.promptTokens,
      completionTokens: usage?.completionTokens,
      reasoningTokens: usage?.reasoningTokens,
      allowanceUsd: usage?.allowanceUsd,
      inputChars: sourceText.length,
      outputChars: JSON.stringify(draft).length,
      estimatedUsdFallback: 0.01,
    })

    return privateJson({
      ok: true,
      draft,
      aiAssisted: true,
      scamFlags,
    })
  } catch {
    await settleAiBudget(budget.logIds)
    return privateJson(
      { message: "No pudimos generar el borrador con IA en este momento. Puedes completar el formulario manualmente." },
      502,
    )
  }
}
