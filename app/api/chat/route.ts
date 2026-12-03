import { createHash } from "node:crypto"
import { connection } from "next/server"
import { z } from "zod"
import { acceptsMutation, authenticatedAccount, fetchAccountProfile, privateJson } from "@/lib/account/server"
import { type ChatTurn, isProviderBusy, logAiError, streamChat } from "@/lib/ai/client"
import { systemPrompt } from "@/lib/ai/chat-prompt"
import { runTool, TOOLS } from "@/lib/ai/chat-tools"
import { AI_UNAVAILABLE_MESSAGE, aiConfigured, ia } from "@/lib/ai/config"
import { clientIp, consumePersistent } from "@/lib/ai/rate-limit"
import { buildUserAiContext } from "@/lib/ai/user-context"
import { getCargo, regionName } from "@/lib/data/official"

export const maxDuration = 90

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
  reasoning: z.enum(["low", "medium"]).default("low"),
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

function deriveGuestHash(request: Request, ip: string): string {
  const ua = request.headers.get("user-agent") ?? ""
  const lang = request.headers.get("accept-language") ?? ""
  return createHash("sha256").update(`${ip}|${ua}|${lang}`).digest("hex")
}

export async function POST(request: Request) {
  if (!acceptsMutation(request)) return privateJson({ message: "Solicitud no permitida." }, 403)
  const account = await authenticatedAccount(request)
  const isSignedIn = !account.error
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

  const userTurns = parsed.messages.filter((m) => m.role === "user").length
  if (!isSignedIn && userTurns > 5) {
    return fail(
      429,
      "guest_limit",
      "Llegaste al límite de 5 mensajes sin cuenta. Crea una cuenta gratuita para seguir conversando y guardar tu historial.",
    )
  }

  const ip = clientIp(request)
  const limit = isSignedIn
    ? await consumePersistent("message", `${account.user.id}:${ip}`)
    : await consumePersistent("guestMessage", deriveGuestHash(request, ip))
  if (!limit.ok) {
    const message = isSignedIn
      ? limit.message
      : "Usaste tus 5 mensajes gratuitos sin cuenta. Crea una cuenta gratuita para continuar."
    return fail(429, "rate_limit", message, { retryAfterSeconds: limit.retryAfterSeconds })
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
      try {
        let finished = false
        for (let round = 0; round <= ia.modelo.chatMaxToolRounds && !finished; round++) {
          let firstOfRound = true
          const out = await streamChat(
            {
              system,
              messages,
              maxTokens: ia.modelo.chatMaxTokens,
              effort: parsed.reasoning,
              tools: TOOLS,
              signal: abort.signal,
            },
            (delta) => {
              if (firstOfRound && emitted) send({ t: "text", v: "\n\n" })
              firstOfRound = false
              emitted = true
              send({ t: "text", v: delta })
            },
          )

          if (out.finishReason === "content_filter") {
            send({ t: "error", message: "No puedo ayudarte con eso. Prueba con otra pregunta sobre empleo o carrera." })
            finished = true
          } else if (out.toolCalls.length > 0) {
            messages.push({ role: "assistant", content: out.text || null, tool_calls: out.toolCalls })
            for (const call of out.toolCalls) {
              let args: unknown = {}
              try {
                args = JSON.parse(call.function.arguments || "{}")
              } catch {
                args = {}
              }
              const result = runTool(call.function.name, args)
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
