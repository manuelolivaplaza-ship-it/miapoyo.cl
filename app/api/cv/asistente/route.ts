import { connection } from "next/server"
import { z } from "zod"
import { acceptsMutation, authenticatedAccount, fetchAccountProfile, privateJson } from "@/lib/account/server"
import { reserveAiBudget, settleAiBudget } from "@/lib/ai/budget"
import { logAiError } from "@/lib/ai/client"
import { aiConfigured } from "@/lib/ai/config"
import { extractIpPrefix } from "@/lib/ai/guest-identity"
import { consumePersistent } from "@/lib/ai/rate-limit"
import { buildUserAiContext } from "@/lib/ai/user-context"
import { runAssistant } from "@/lib/resume/assistant-ai"

// Asistente del editor de CV (/cv/crear/editor). Recibe el pedido, el diseño actual y los
// textos editables; devuelve la respuesta del chat y las acciones a aplicar en el navegador.
export const maxDuration = 60

const request = z.object({
  message: z.string().trim().min(1).max(800),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(1200) })).max(12),
  design: z.record(z.string(), z.unknown()),
  fields: z.array(z.object({ key: z.string().max(60), label: z.string().max(180), text: z.string().max(1800) })).max(60),
  score: z.number().min(0).max(100),
  improvements: z.array(z.string().max(200)).max(12),
  hasOffer: z.boolean(),
  consent: z.literal(true),
})

function reply(value: unknown, status = 200) {
  return Response.json(value, { status, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } })
}

export async function GET() {
  await connection()
  return reply({ available: aiConfigured() })
}

export async function POST(incoming: Request) {
  if (!acceptsMutation(incoming)) return privateJson({ message: "Solicitud no permitida." }, 403)
  const auth = await authenticatedAccount(incoming)
  if (auth.error) return auth.error
  if (Number(incoming.headers.get("content-length") ?? 0) > 200_000) return reply({ message: "El contenido es demasiado largo." }, 413)
  const parsed = request.safeParse(await incoming.json().catch(() => null))
  if (!parsed.success) return reply({ message: "Revisa el mensaje y el permiso para usar IA." }, 400)
  if (!aiConfigured()) return reply({ message: "La IA no está disponible ahora. Sigo con las órdenes que entiendo sin IA." }, 503)

  const ipPrefix = extractIpPrefix(incoming)
  const limit = await consumePersistent("message", `${auth.user.id}:${ipPrefix}`)
  if (!limit.ok) {
    return reply({ message: limit.message }, limit.unavailable ? 503 : 429)
  }

  const budget = await reserveAiBudget({
    actorType: "user",
    actorId: auth.user.id,
    route: "/api/cv/asistente",
    estimatedUsd: 0.003,
  })
  if (!budget.ok) {
    return reply({ message: budget.message }, budget.status)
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
    const profileRes = await fetchAccountProfile(auth.supabase, auth.user).catch(() => null)
    const userProfileSummary = buildUserAiContext(profileRes?.profile)
    const { message, history, design, fields, score, improvements, hasOffer } = parsed.data
    const result = await runAssistant(
      { message, history, design, fields, score, improvements, hasOffer, userProfileSummary: userProfileSummary || undefined },
      incoming.signal,
    )
    settlementUsage = {
      promptTokens: result.usage?.promptTokens,
      completionTokens: result.usage?.completionTokens,
      reasoningTokens: result.usage?.reasoningTokens,
      inputChars: result.inputChars,
      outputChars: result.outputChars,
      allowanceUsd: result.usage?.allowanceUsd,
    }
    return reply({ reply: result.reply, ops: result.ops, edit: result.edit, ai: true })
  } catch (error) {
    logAiError("cv-assistant", error)
    return reply({ message: "La IA no pudo responder esta vez. Sigo con las órdenes que entiendo sin IA." }, 502)
  } finally {
    await settleAiBudget(budget.logIds, settlementUsage)
  }
}
