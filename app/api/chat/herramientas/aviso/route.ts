import { z } from "zod"
import { acceptsMutation, authenticatedAccount, fetchAccountProfile, privateJson } from "@/lib/account/server"
import { reserveAiBudget, settleAiBudget } from "@/lib/ai/budget"
import { analyzeOffer, offerAnalysisMarkdown } from "@/lib/ai/chat-herramientas"
import { logAiError } from "@/lib/ai/client"
import { AI_UNAVAILABLE_MESSAGE, aiConfigured } from "@/lib/ai/config"
import { extractIpPrefix } from "@/lib/ai/guest-identity"
import { consumePersistent } from "@/lib/ai/rate-limit"
import { buildUserAiContext } from "@/lib/ai/user-context"
import { redactPersonalData } from "@/lib/privacy/redact"

// Analiza un aviso pegado en el chat contra el perfil de la persona. Solo con cuenta.
export const maxDuration = 60

const body = z.object({ texto: z.string().trim().min(80).max(8000) })

function reply(value: unknown, status = 200) {
  return Response.json(value, { status, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } })
}

export async function POST(request: Request) {
  if (!acceptsMutation(request)) return privateJson({ message: "Solicitud no permitida." }, 403)
  const auth = await authenticatedAccount(request)
  if (auth.error) return reply({ message: "Crea una cuenta gratuita para analizar avisos." }, 401)
  const parsed = body.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return reply({ message: "Pega el aviso completo: necesitamos al menos el cargo, las funciones y los requisitos." }, 400)
  }
  if (!aiConfigured()) return reply({ message: AI_UNAVAILABLE_MESSAGE }, 503)

  const limit = await consumePersistent("message", `${auth.user.id}:${extractIpPrefix(request)}`)
  if (!limit.ok) return reply({ message: limit.message }, limit.unavailable ? 503 : 429)

  const budget = await reserveAiBudget({
    actorType: "user",
    actorId: auth.user.id,
    route: "/api/chat/herramientas/aviso",
    estimatedUsd: 0.01,
  })
  if (!budget.ok) return reply({ message: budget.message }, budget.status)

  let usage: Parameters<typeof settleAiBudget>[1]
  try {
    const profile = (await fetchAccountProfile(auth.supabase, auth.user).catch(() => null))?.profile
    const text = redactPersonalData(parsed.data.texto).text
    const result = await analyzeOffer({
      text,
      profileBlock: buildUserAiContext(profile),
      regionSlug: profile?.region ?? null,
      signal: request.signal,
    })
    usage = {
      promptTokens: result.usage?.promptTokens,
      completionTokens: result.usage?.completionTokens,
      reasoningTokens: result.usage?.reasoningTokens,
      allowanceUsd: result.usage?.allowanceUsd,
      inputChars: text.length,
    }
    const { analysis } = result
    return reply({
      card: { kind: "aviso", data: analysis },
      content: offerAnalysisMarkdown(analysis),
    })
  } catch (error) {
    logAiError("chat-aviso", error)
    return reply({ message: "No pude analizar el aviso esta vez. Vuelve a intentarlo en un momento." }, 502)
  } finally {
    await settleAiBudget(budget.logIds, usage)
  }
}
