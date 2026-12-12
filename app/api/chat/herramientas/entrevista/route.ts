import { z } from "zod"
import { acceptsMutation, authenticatedAccount, privateJson } from "@/lib/account/server"
import { reserveAiBudget, settleAiBudget } from "@/lib/ai/budget"
import { isProviderBusy, logAiError } from "@/lib/ai/client"
import { AI_UNAVAILABLE_MESSAGE, aiConfigured } from "@/lib/ai/config"
import { extractIpPrefix } from "@/lib/ai/guest-identity"
import { evaluateInterview, interviewReportMarkdown } from "@/lib/ai/interview-report"
import { consumePersistent } from "@/lib/ai/rate-limit"
import { getCargo } from "@/lib/data/official"
import { redactPersonalData } from "@/lib/privacy/redact"

// Cierra una práctica de entrevista con una evaluación estructurada (nota por respuesta). Solo con cuenta.
export const maxDuration = 60

const body = z.object({
  cargo: z.string().trim().min(1).max(80),
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(12_000) }))
    .min(2)
    .max(40),
})

function reply(value: unknown, status = 200) {
  return Response.json(value, { status, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } })
}

export async function POST(request: Request) {
  if (!acceptsMutation(request)) return privateJson({ message: "Solicitud no permitida." }, 403)
  const auth = await authenticatedAccount(request)
  if (auth.error) return reply({ message: "Crea una cuenta gratuita para evaluar tu entrevista." }, 401)
  const parsed = body.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return reply({ message: "Responde al menos una pregunta antes de pedir la evaluación." }, 400)
  const cargo = getCargo(parsed.data.cargo)
  if (!cargo) return reply({ message: "No reconocí el cargo de la entrevista." }, 400)
  const answered = parsed.data.messages.filter((m) => m.role === "user").length
  if (answered < 2) return reply({ message: "Responde al menos una pregunta antes de pedir la evaluación." }, 400)
  if (!aiConfigured()) return reply({ message: AI_UNAVAILABLE_MESSAGE }, 503)

  const limit = await consumePersistent("message", `${auth.user.id}:${extractIpPrefix(request)}`)
  if (!limit.ok) return reply({ message: limit.message }, limit.unavailable ? 503 : 429)

  const budget = await reserveAiBudget({
    actorType: "user",
    actorId: auth.user.id,
    route: "/api/chat/herramientas/entrevista",
    estimatedUsd: 0.01,
  })
  if (!budget.ok) return reply({ message: budget.message }, budget.status)

  let usage: Parameters<typeof settleAiBudget>[1]
  try {
    const transcript = parsed.data.messages.map((m) => ({
      role: m.role,
      content: (m.role === "user" ? redactPersonalData(m.content).text : m.content).slice(0, 4000),
    }))
    const result = await evaluateInterview({ cargo: cargo.name, transcript, signal: request.signal })
    usage = {
      promptTokens: result.usage?.promptTokens,
      completionTokens: result.usage?.completionTokens,
      reasoningTokens: result.usage?.reasoningTokens,
      allowanceUsd: result.usage?.allowanceUsd,
      inputChars: transcript.reduce((sum, m) => sum + m.content.length, 0),
    }
    return reply({ card: { kind: "evaluacion", data: result.report }, content: interviewReportMarkdown(result.report) })
  } catch (error) {
    logAiError("chat-entrevista", error)
    return reply(
      {
        message: isProviderBusy(error)
          ? "El asistente está con alta demanda. Intenta la evaluación en unos minutos."
          : "No pude evaluar la entrevista esta vez. Vuelve a intentarlo.",
      },
      502,
    )
  } finally {
    await settleAiBudget(budget.logIds, usage)
  }
}
