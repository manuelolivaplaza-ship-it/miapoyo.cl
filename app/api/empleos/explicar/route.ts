import { z } from "zod"
import { acceptsMutation, authenticatedAccount, privateJson } from "@/lib/account/server"
import { requireGuestAiReady, reserveAiBudget, settleAiBudget } from "@/lib/ai/budget"
import { completeStructuredWithUsage, isProviderBusy, logAiError } from "@/lib/ai/client"
import { AI_UNAVAILABLE_MESSAGE, aiConfigured } from "@/lib/ai/config"
import { applyGuestCookie, resolveGuestIdentity } from "@/lib/ai/guest-identity"
import { requireTurnstile } from "@/lib/ai/turnstile"
import { redactPersonalData } from "@/lib/privacy/redact"

const legacyReasonsSchema = z.object({
  consent: z.literal(true),
  reasons: z.array(z.string().trim().min(1).max(360)).min(2).max(6),
})

const aiExplainSchema = z.object({
  consent: z.literal(true),
  mode: z.literal("ai"),
  offerTitle: z.string().trim().min(1).max(180),
  company: z.string().trim().max(160).default(""),
  score: z.number().min(0).max(100),
  partial: z.boolean().default(false),
  calza: z.array(z.string().trim().max(240)).max(5).default([]),
  teFalta: z.array(z.string().trim().max(240)).max(5).default([]),
  noSabemos: z.array(z.string().trim().max(120)).max(6).default([]),
  turnstileToken: z.string().trim().max(2048).nullable().optional(),
})

const aiOutputSchema = z.object({
  summary: z.string().min(20).max(500),
  nextStep: z.string().min(10).max(240),
})

function response(value: unknown, status = 200) {
  return Response.json(value, { status, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } })
}

function scoreReason(reason: string, index: number) {
  const lower = reason.toLowerCase()
  if (lower.startsWith("calza en")) return 100 - index
  if (lower.includes("pide ") && lower.includes("faltan")) return 90 - index
  if (lower.startsWith("por revisar")) return 75 - index
  if (lower.includes("también menciona")) return 60 - index
  return 40 - index
}

const SYSTEM = [
  "Eres orientador laboral de MiApoyo en Chile. Escribes en español de Chile claro y directo (tuteo), sin raya larga ni emojis.",
  "Explicas en términos prácticos por qué una oferta calza o es parcial respecto al perfil real recibido.",
  "REGLA ESTRICTA: usa solo los datos recibidos. Nunca inventes habilidades, años ni datos de la empresa.",
].join(" ")

export async function POST(request: Request) {
  const raw = await request.text().catch(() => "")
  if (raw.length > 6000) return response({ message: "La explicación es demasiado larga." }, 413)

  const json = await Promise.resolve()
    .then(() => JSON.parse(raw))
    .catch(() => null)

  const aiParsed = aiExplainSchema.safeParse(json)
  if (!aiParsed.success) {
    const legacy = legacyReasonsSchema.safeParse(json)
    if (!legacy.success) return response({ message: "Revisa las razones del calce." }, 400)
    const indices = legacy.data.reasons
      .map((reason, index) => ({ index, weight: scoreReason(reason, index) }))
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 2)
      .map(({ index }) => index)
    return response({ indices })
  }

  if (!acceptsMutation(request)) return privateJson({ message: "Solicitud no permitida." }, 403)
  if (!aiConfigured()) return privateJson({ message: AI_UNAVAILABLE_MESSAGE }, 503)

  const auth = await authenticatedAccount(request).catch(() => null)
  const isSignedIn = Boolean(auth && !("error" in auth))
  const guest = isSignedIn ? null : resolveGuestIdentity(request)
  const respond = (res: Response) => applyGuestCookie(res, guest?.cookieToSet)

  if (guest) {
    const ready = requireGuestAiReady()
    if (!ready.ok) {
      return respond(privateJson({ message: ready.message }, ready.status))
    }
    const turnstile = await requireTurnstile(aiParsed.data.turnstileToken ?? null, guest.ipPrefix)
    if (!turnstile.ok) {
      return respond(privateJson({ message: turnstile.error }, turnstile.status))
    }
  }

  const budget = await reserveAiBudget({
    actorType: isSignedIn ? "user" : "guest",
    actorId: isSignedIn && auth && !("error" in auth) ? auth.user.id : guest!.guestId,
    route: "/api/empleos/explicar",
    estimatedUsd: 0.002,
  })
  if (!budget.ok) {
    return respond(privateJson({ message: budget.message }, budget.status))
  }

  let settlementUsage:
    | {
        promptTokens?: number
        completionTokens?: number
        reasoningTokens?: number
        inputChars?: number
        outputChars?: number
        allowanceUsd?: number | null
      }
    | undefined
  try {
    const payload = {
      cargo: aiParsed.data.offerTitle,
      empresa: aiParsed.data.company || "No especificada",
      puntaje: aiParsed.data.partial ? "calce parcial" : aiParsed.data.score,
      calza: aiParsed.data.calza,
      te_falta: aiParsed.data.teFalta,
      no_sabemos: aiParsed.data.noSabemos,
    }
    const userContent = redactPersonalData(JSON.stringify(payload)).text
    const res = await completeStructuredWithUsage({
      schema: aiOutputSchema,
      schemaHint: '{"summary": "explicación breve", "nextStep": "acción concreta recomendada"}',
      system: SYSTEM,
      userContent,
      maxTokens: 320,
      effort: "low",
      signal: request.signal,
    })
    const out = res.data
    settlementUsage = {
      promptTokens: res.usage?.promptTokens,
      completionTokens: res.usage?.completionTokens,
      reasoningTokens: res.usage?.reasoningTokens,
      inputChars: SYSTEM.length + userContent.length,
      outputChars: JSON.stringify(out).length,
      allowanceUsd: res.usage?.allowanceUsd,
    }
    return respond(
      privateJson({
        summary: out.summary.replaceAll("\u2014", ",").trim(),
        nextStep: out.nextStep.replaceAll("\u2014", ",").trim(),
        guest: !isSignedIn,
      }),
    )
  } catch (err) {
    logAiError("empleos-explicar", err)
    return respond(
      privateJson(
        {
          message: isProviderBusy(err)
            ? "El servicio está con alta demanda en este momento. Intenta de nuevo en unos minutos."
            : "No pudimos explicar el calce ahora. Intenta de nuevo.",
        },
        502,
      ),
    )
  } finally {
    await settleAiBudget(budget.logIds, settlementUsage)
  }
}
