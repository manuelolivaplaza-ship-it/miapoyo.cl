import { connection } from "next/server"
import { z } from "zod"
import { acceptsMutation, authenticatedAccount, fetchAccountProfile, privateJson } from "@/lib/account/server"
import { isGuestAiAvailable, requireGuestAiReady, reserveAiBudget, settleAiBudget } from "@/lib/ai/budget"
import { systemPrompt } from "@/lib/ai/chat-prompt"
import { runTool, TOOLS } from "@/lib/ai/chat-tools"
import { CHAT_MODALITIES, searchJobsForChat } from "@/lib/assistant/job-search"
import { toolIdSchema } from "@/lib/assistant/cards"
import { type ChatTurn, isProviderBusy, logAiError, streamChat } from "@/lib/ai/client"
import { AI_UNAVAILABLE_MESSAGE, aiConfigured, ia } from "@/lib/ai/config"
import { consumeGuestConversationTurn } from "@/lib/ai/guest-conversations"
import { applyGuestCookie, extractIpPrefix, resolveGuestIdentity } from "@/lib/ai/guest-identity"
import { consumePersistent } from "@/lib/ai/rate-limit"
import { requireTurnstile } from "@/lib/ai/turnstile"
import { buildUserAiContext } from "@/lib/ai/user-context"
import { getCargo, regionName } from "@/lib/data/official"

export const maxDuration = 90

export async function GET() {
  await connection()
  return Response.json({ available: isGuestAiAvailable() }, { headers: { "Cache-Control": "no-store" } })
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
    .max(ia.limits.chatMaxTurns * 2),
  mode: z.enum(["chat", "interview"]).default("chat"),
  cargo: z.string().max(80).optional(),
  reasoning: z.enum(["low", "medium"]).default("low"),
  turnstileToken: z.string().max(4000).nullable().optional(),
  conversationToken: z.string().max(300).nullable().optional(),
  offerContext: z
    .object({
      title: z.string().max(180),
      company: z.string().max(160).optional(),
      skills: z.array(z.string().max(70)).max(16).optional(),
    })
    .optional(),
})

function fail(status: number, error: string, message: string, extra: Record<string, unknown> = {}) {
  return Response.json({ error, message, ...extra }, { status, headers: { "Cache-Control": "no-store" } })
}

export async function POST(request: Request) {
  if (!acceptsMutation(request)) return privateJson({ message: "Solicitud no permitida." }, 403)
  const account = await authenticatedAccount(request)
  const isSignedIn = !account.error
  if (!isSignedIn) {
    const ready = requireGuestAiReady()
    if (!ready.ok) return fail(ready.status, ready.error, ready.message)
  } else if (!aiConfigured()) {
    return fail(503, "ai_unavailable", AI_UNAVAILABLE_MESSAGE)
  }

  const guest = isSignedIn ? null : resolveGuestIdentity(request)
  const respond = (res: Response) => applyGuestCookie(res, guest?.cookieToSet)

  let parsed: z.infer<typeof bodySchema>
  try {
    const result = bodySchema.safeParse(await request.json())
    if (!result.success) {
      return respond(fail(400, "bad_request", "No pudimos leer tu mensaje. Revisa que no supere el largo máximo."))
    }
    parsed = result.data
  } catch {
    return respond(fail(400, "bad_request", "No pudimos leer tu mensaje."))
  }
  if (parsed.messages.at(-1)?.role !== "user") {
    return respond(fail(400, "bad_request", "El último mensaje debe ser tuyo."))
  }

  const maxMessageChars = isSignedIn ? ia.limits.chatMessageMaxChars : ia.guest.chatMessageMaxChars
  const lastUserContent = parsed.messages.at(-1)?.content ?? ""
  if (lastUserContent.length > maxMessageChars) {
    return respond(
      fail(400, "bad_request", `Tu mensaje supera el máximo de ${maxMessageChars} caracteres.`),
    )
  }

  const cargo = parsed.mode === "interview" ? getCargo(parsed.cargo ?? "") : undefined
  if (parsed.mode === "interview" && !cargo) {
    return respond(fail(400, "bad_cargo", "Elige un cargo para simular la entrevista."))
  }

  const userTurns = parsed.messages.filter((m) => m.role === "user").length
  if (!isSignedIn && userTurns > ia.guest.chatMaxTurns) {
    return respond(
      fail(
        429,
        "guest_limit",
        `Llegaste al límite de ${ia.guest.chatMaxTurns} turnos por conversación sin cuenta. Crea una cuenta gratuita para seguir conversando y guardar tu historial.`,
      ),
    )
  }

  if (guest) {
    const turnstile = await requireTurnstile(parsed.turnstileToken ?? null, guest.ipPrefix)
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

  const ipPrefix = guest ? guest.ipPrefix : extractIpPrefix(request)
  const limit = isSignedIn
    ? await consumePersistent("message", `${account.user.id}:${ipPrefix}`)
    : await consumePersistent("guestMessage", guest!.ipPrefix)
  if (!limit.ok) {
    if (limit.unavailable) {
      return respond(fail(503, "rate_limit_unavailable", limit.message))
    }
    const message = isSignedIn
      ? limit.message
      : `Usaste tus ${ia.guest.messagesPerDay} mensajes gratuitos diarios sin cuenta. Crea una cuenta gratuita para continuar.`
    return respond(fail(429, "rate_limit", message, { retryAfterSeconds: limit.retryAfterSeconds }))
  }

  const guestTurn = guest
    ? await consumeGuestConversationTurn({
        guestId: guest.guestId,
        conversationToken: parsed.conversationToken,
        maxTurns: ia.guest.chatMaxTurns,
        maxConversations: ia.guest.maxConversations,
      })
    : null
  if (guestTurn && !guestTurn.ok) {
    return respond(fail(guestTurn.status, guestTurn.error, guestTurn.message))
  }

  const budget = await reserveAiBudget({
    actorType: isSignedIn ? "user" : "guest",
    actorId: isSignedIn ? account.user.id : guest!.guestId,
    route: "/api/chat",
    estimatedUsd: 0.005,
  })
  if (!budget.ok) {
    return respond(fail(budget.status, budget.error, budget.message))
  }

  const [profileRes, resumeMeta] = isSignedIn
    ? await Promise.all([
        fetchAccountProfile(account.supabase, account.user).catch(() => null),
        (async () => {
          if (account.devUser) {
            return account.devUser.resume
              ? {
                  extractedSkills: account.devUser.resume.extractedSkills,
                  extractedYears: account.devUser.resume.extractedYears,
                }
              : null
          }
          try {
            const r = await account.supabase
              .from("miapoyo_resumes")
              .select("extracted_skills, extracted_years")
              .eq("user_id", account.user.id)
              .maybeSingle()
            if (!r.data) return null
            return {
              extractedSkills: Array.isArray(r.data.extracted_skills) ? (r.data.extracted_skills as string[]) : [],
              extractedYears: r.data.extracted_years !== null ? Number(r.data.extracted_years) : null,
            }
          } catch {
            return null
          }
        })(),
      ])
    : [null, null]
  const profile = profileRes?.profile
  const userProfileBlock = buildUserAiContext(profile, resumeMeta ?? undefined)
  const system = systemPrompt(parsed.mode, cargo?.name ?? null, {
    offerTitle: parsed.offerContext?.title,
    offerCompany: parsed.offerContext?.company,
    offerSkills: parsed.offerContext?.skills,
    userRegion: profile?.region ? regionName(profile.region) : undefined,
    userSkills: profile?.radar?.skills,
    userProfileBlock: userProfileBlock || undefined,
  })

  const maxTokens = isSignedIn ? ia.modelo.chatMaxTokens : ia.guest.chatMaxTokens
  const maxToolRounds = isSignedIn ? ia.modelo.chatMaxToolRounds : ia.guest.chatMaxToolRounds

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

      const messages: ChatTurn[] = parsed.messages.map((m) => ({ role: m.role, content: m.content }))
      let emitted = false
      let promptTokens = 0
      let completionTokens = 0
      let reasoningTokens = 0
      let allowanceUsd: number | null = null
      let roundsUsed = 0
      let hadUsage = false
      let inputChars = system.length + messages.reduce((sum, m) => sum + (typeof m.content === "string" ? m.content.length : 0), 0)
      let outputChars = 0

      if (guestTurn && guestTurn.ok) {
        send({
          t: "meta",
          conversationToken: guestTurn.conversationToken,
          turnsUsed: guestTurn.turnsUsed,
          maxTurns: guestTurn.maxTurns,
        })
      }

      try {
        let finished = false
        for (let round = 0; round <= maxToolRounds && !finished; round++) {
          roundsUsed = round + 1
          let firstOfRound = true
          const out = await streamChat(
            {
              system,
              messages,
              maxTokens,
              effort: parsed.reasoning,
              tools: TOOLS,
              signal: abort.signal,
            },
            (delta) => {
              if (firstOfRound && emitted) send({ t: "text", v: "\n\n" })
              firstOfRound = false
              emitted = true
              outputChars += delta.length
              send({ t: "text", v: delta })
            },
          )

          if (out.usage) {
            hadUsage = true
            promptTokens += out.usage.promptTokens
            completionTokens += out.usage.completionTokens
            reasoningTokens += out.usage.reasoningTokens
            if (out.usage.allowanceUsd !== null) {
              allowanceUsd = (allowanceUsd ?? 0) + out.usage.allowanceUsd
            }
          }

          if (out.finishReason === "content_filter") {
            send({ t: "error", message: "No puedo ayudarte con eso. Prueba con otra pregunta sobre empleo o carrera." })
            finished = true
          } else if (out.toolCalls.length > 0) {
            for (const call of out.toolCalls) {
              outputChars += call.function.arguments.length
            }
            messages.push({ role: "assistant", content: out.text || null, tool_calls: out.toolCalls })
            for (const call of out.toolCalls) {
              let args: unknown = {}
              try {
                args = JSON.parse(call.function.arguments || "{}")
              } catch {
                args = {}
              }
              let result: { content: string }
              if (call.function.name === "abrir_herramienta") {
                // El formulario lo dibuja el navegador; el modelo solo recibe la confirmación.
                const tool = toolIdSchema.safeParse((args as { herramienta?: unknown })?.herramienta)
                if (tool.success) send({ t: "card", card: { kind: "herramienta", tool: tool.data } })
                result = {
                  content: JSON.stringify(
                    tool.success
                      ? { mostrado: true, mensaje: "La persona ya ve el formulario. Invítala en una frase a completarlo; no repitas sus campos." }
                      : { error: "Herramienta desconocida" },
                  ),
                }
              } else if (call.function.name === "buscar_empleos") {
                // Las ofertas salen del catálogo real; el modelo solo recibe un resumen para comentarlas.
                const a = (args ?? {}) as { consulta?: unknown; region?: unknown; modalidad?: unknown; sin_experiencia?: unknown }
                try {
                  const data = await searchJobsForChat({
                    consulta: typeof a.consulta === "string" ? a.consulta : "",
                    region: typeof a.region === "string" ? a.region : null,
                    modalidad: CHAT_MODALITIES.find((m) => m === a.modalidad) ?? null,
                    sinExperiencia: a.sin_experiencia === true,
                  })
                  send({ t: "card", card: { kind: "empleos", data } })
                  result = {
                    content: JSON.stringify({
                      mostrado: true,
                      total: data.total,
                      filtros: { region: data.region ?? "Chile", modalidad: data.modalidad, sin_experiencia: data.sinExperiencia },
                      ofertas: data.items.map((o) => ({ titulo: o.titulo, empresa: o.empresa, lugar: o.lugar, sueldo: o.sueldo })),
                      mensaje: "La persona ya ve estas ofertas como tarjetas. Coméntalas en una o dos frases; no repitas la lista.",
                    }),
                  }
                } catch {
                  result = { content: JSON.stringify({ error: "No pude revisar las ofertas ahora. Díselo y sugiere ir a /empleos." }) }
                }
              } else {
                result = runTool(call.function.name, args)
              }
              inputChars += result.content.length
              messages.push({ role: "tool", tool_call_id: call.id, content: result.content })
            }
          } else {
            if (out.finishReason === "length") send({ t: "text", v: " …" })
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
              ? "El asistente está con alta demanda en este momento. Intenta de nuevo en unos minutos."
              : "No pude responder en este momento. Vuelve a intentarlo.",
          })
        }
      } finally {
        await settleAiBudget(
          budget.logIds,
          hadUsage || emitted
            ? {
                promptTokens,
                completionTokens,
                reasoningTokens,
                allowanceUsd,
                toolRounds: roundsUsed,
                inputChars,
                outputChars,
              }
            : undefined,
        )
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

  const headers: Record<string, string> = {
    "Content-Type": "application/x-ndjson; charset=utf-8",
    "Cache-Control": "no-store, no-transform",
  }
  if (guestTurn && guestTurn.ok) {
    headers["X-MiApoyo-Conversation-Token"] = guestTurn.conversationToken
  }

  return respond(new Response(stream, { headers }))
}
