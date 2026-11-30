import type Anthropic from "@anthropic-ai/sdk"
import { connection } from "next/server"
import { z } from "zod"
import { acceptsMutation, authenticatedAccount, privateJson } from "@/lib/account/server"
import { FALLBACK_BETAS, getClient, isProviderBusy, logAiError } from "@/lib/ai/client"
import { systemPrompt } from "@/lib/ai/chat-prompt"
import { runTool, TOOLS } from "@/lib/ai/chat-tools"
import { AI_UNAVAILABLE_MESSAGE, aiConfigured, aiModel, ia } from "@/lib/ai/config"
import { clientIp, consume } from "@/lib/ai/rate-limit"
import { getCargo } from "@/lib/data/official"

// Node.js es el runtime por defecto con Cache Components: no se exporta `runtime`.
export const maxDuration = 90

/** Dice si el asistente está disponible (hay clave configurada). */
export async function GET() {
  await connection()
  return Response.json({ available: aiConfigured() }, { headers: { "Cache-Control": "no-store" } })
}

const bodySchema = z.object({
  messages: z
    .array(
      z.discriminatedUnion("role", [
        z.object({ role: z.literal("user"), content: z.string().min(1).max(ia.limits.chatMessageMaxChars) }),
        z.object({ role: z.literal("assistant"), content: z.string().min(1).max(12_000) }),
      ]),
    )
    .min(1)
    .max(ia.limits.chatMaxTurns),
  mode: z.enum(["chat", "interview"]).default("chat"),
  cargo: z.string().max(80).optional(),
})

function fail(status: number, error: string, message: string, extra: Record<string, unknown> = {}) {
  return Response.json({ error, message, ...extra }, { status, headers: { "Cache-Control": "no-store" } })
}

/**
 * Chat con streaming. Responde con líneas JSON: {t:"text",v}, {t:"error",message} y {t:"done"}.
 * La conversación llega completa en cada solicitud y no se guarda en el servidor.
 */
export async function POST(request: Request) {
  if (!acceptsMutation(request)) return privateJson({ message: "Solicitud no permitida." }, 403)
  const account = await authenticatedAccount(request)
  if (account.error) return account.error
  if (!aiConfigured()) return fail(503, "ai_unavailable", AI_UNAVAILABLE_MESSAGE)

  let parsed: z.infer<typeof bodySchema>
  try {
    const result = bodySchema.safeParse(await request.json())
    if (!result.success) return fail(400, "bad_request", "No pudimos leer tu mensaje. Revisa que no supere el largo máximo.")
    parsed = result.data
  } catch {
    return fail(400, "bad_request", "No pudimos leer tu mensaje.")
  }
  if (parsed.messages.at(-1)?.role !== "user") return fail(400, "bad_request", "El último mensaje debe ser tuyo.")

  const cargo = parsed.mode === "interview" ? getCargo(parsed.cargo ?? "") : undefined
  if (parsed.mode === "interview" && !cargo) return fail(400, "bad_cargo", "Elige un cargo para simular la entrevista.")

  const limit = consume("message", clientIp(request))
  if (!limit.ok) return fail(429, "rate_limit", limit.message, { retryAfterSeconds: limit.retryAfterSeconds })

  const system = systemPrompt(parsed.mode, cargo?.name ?? null)
  const encoder = new TextEncoder()
  const abort = new AbortController()
  request.signal.addEventListener("abort", () => abort.abort())

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (obj: Record<string, unknown>) => {
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(obj)}\n`))
        } catch {
          // El cliente cerró la conexión.
        }
      }
      const messages: Anthropic.Beta.BetaMessageParam[] = parsed.messages.map((m) => ({ role: m.role, content: m.content }))
      let emitted = false
      try {
        let finished = false
        for (let round = 0; round <= ia.modelo.chatMaxToolRounds && !finished; round++) {
          const s = getClient().beta.messages.stream(
            {
              model: aiModel(),
              max_tokens: ia.modelo.chatMaxTokens,
              betas: FALLBACK_BETAS,
              fallbacks: "default",
              system,
              tools: TOOLS,
              output_config: { effort: ia.modelo.chatEffort as "low" },
              messages,
            },
            { signal: abort.signal },
          )
          let firstOfRound = true
          s.on("text", (delta) => {
            if (firstOfRound && emitted) send({ t: "text", v: "\n\n" })
            firstOfRound = false
            emitted = true
            send({ t: "text", v: delta })
          })
          const message = await s.finalMessage()

          if (message.stop_reason === "refusal") {
            send({ t: "error", message: "No puedo ayudarte con eso. Prueba con otra pregunta sobre empleo o carrera." })
            finished = true
          } else if (message.stop_reason === "tool_use") {
            // Se devuelve el contenido completo del asistente (incluye bloques de razonamiento).
            messages.push({ role: "assistant", content: message.content })
            const results: Anthropic.Beta.BetaToolResultBlockParam[] = message.content
              .filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use")
              .map((b) => {
                const r = runTool(b.name, b.input)
                return { type: "tool_result", tool_use_id: b.id, content: r.content, is_error: r.isError }
              })
            messages.push({ role: "user", content: results })
          } else {
            if (message.stop_reason === "max_tokens") send({ t: "text", v: " …" })
            finished = true
          }
        }
        if (!finished) send({ t: "error", message: "No pude terminar la respuesta. Vuelve a intentarlo." })
        send({ t: "done" })
      } catch (err) {
        if (!abort.signal.aborted) {
          logAiError("chat", err)
          send({
            t: "error",
            message: isProviderBusy(err)
              ? "El servicio de IA está con mucha demanda. Vuelve a intentarlo en unos minutos."
              : "No pude responder en este momento. Vuelve a intentarlo.",
          })
        }
      } finally {
        try {
          controller.close()
        } catch {
          // ya cerrado
        }
      }
    },
    cancel() {
      abort.abort()
    },
  })

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store, no-transform" },
  })
}
