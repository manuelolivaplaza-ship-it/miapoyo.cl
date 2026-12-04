import { z } from "zod"
import { acceptsMutation, authenticatedAccount, fetchAccountProfile, privateJson } from "@/lib/account/server"
import { requireGuestAiReady, reserveAiBudget, settleAiBudget } from "@/lib/ai/budget"
import { completeStructuredWithUsage, isProviderBusy, logAiError } from "@/lib/ai/client"
import { AI_UNAVAILABLE_MESSAGE, aiConfigured } from "@/lib/ai/config"
import { applyGuestCookie, resolveGuestIdentity } from "@/lib/ai/guest-identity"
import { requireTurnstile } from "@/lib/ai/turnstile"
import { offerIdPattern } from "@/lib/jobs/catalog-model"
import { redactPersonalData } from "@/lib/privacy/redact"

const guestCvSummarySchema = z.object({
  headline: z.string().trim().max(160).optional(),
  experience: z.string().trim().max(80).optional(),
  skills: z.array(z.string().trim().min(1).max(70)).max(20).optional(),
  recentRoles: z.array(z.string().trim().min(1).max(120)).max(3).optional(),
})

const prepareInputSchema = z.object({
  mode: z.literal("preparar").default("preparar"),
  offerId: z.string().regex(offerIdPattern),
  title: z.string().trim().min(1).max(180),
  company: z.string().trim().max(160).default(""),
  description: z.string().trim().max(2500).default(""),
  skills: z.array(z.string().trim().min(1).max(70)).max(20).default([]),
  matchedSkills: z.array(z.string().trim().min(1).max(70)).max(16).default([]),
  missingSkills: z.array(z.string().trim().min(1).max(70)).max(16).default([]),
  guestCvSummary: guestCvSummarySchema.optional(),
  turnstileToken: z.string().trim().max(2048).nullable().optional(),
})

const starFeedbackInputSchema = z.object({
  mode: z.literal("star_feedback"),
  offerId: z.string().regex(offerIdPattern),
  title: z.string().trim().min(1).max(180),
  company: z.string().trim().max(160).default(""),
  question: z.string().trim().min(5).max(400),
  answer: z.string().trim().min(20).max(2500),
  turnstileToken: z.string().trim().max(2048).nullable().optional(),
})

const prepareOutputSchema = z.object({
  questions: z
    .array(
      z.object({
        category: z.enum(["tecnica", "conductual", "ajuste"]),
        question: z.string().min(8).max(260),
        whatTheyEvaluate: z.string().min(8).max(200),
        hint: z.string().min(8).max(240),
      }),
    )
    .min(8)
    .max(12),
  questionsToAskCompany: z.array(z.string().min(8).max(220)).min(3).max(5),
})

const starOutputSchema = z.object({
  starBreakdown: z.object({
    situation: z.string().min(5).max(220),
    task: z.string().min(5).max(220),
    action: z.string().min(5).max(220),
    result: z.string().min(5).max(220),
  }),
  strengths: z.array(z.string().min(5).max(200)).min(1).max(3),
  improvements: z.array(z.string().min(5).max(200)).min(1).max(3),
  revisedTip: z.string().min(10).max(320),
})

const PREPARE_SYSTEM = [
  "Eres preparador de entrevistas laborales de MiApoyo en Chile. Escribes en español de Chile claro y práctico (tuteo), sin raya larga ni emojis.",
  "Generas entre 8 y 12 preguntas probables de entrevista (mezcla de técnicas, conductuales STAR y de ajuste al rol) y entre 3 y 5 preguntas inteligentes para hacerle a la empresa.",
  "REGLA ESTRICTA: básate solo en el cargo, descripción y habilidades recibidas. Nunca inventes experiencia del candidato ni datos internos, cultura o beneficios de la empresa que no figuren en el aviso.",
].join(" ")

const STAR_SYSTEM = [
  "Eres coach de entrevistas con método STAR en MiApoyo Chile. Escribes en español de Chile claro (tuteo), sin raya larga ni emojis.",
  "Evalúas la respuesta de práctica del candidato desglosando Situación, Tarea, Acción y Resultado, destacando fortalezas y mejoras concretas.",
  "REGLA ESTRICTA: nunca inventes cifras, logros ni experiencia que el candidato no haya escrito en su respuesta.",
].join(" ")

const cleanStr = (s: string) => s.replaceAll("\u2014", ",").trim()

export async function POST(request: Request) {
  if (!acceptsMutation(request)) return privateJson({ message: "Solicitud no permitida." }, 403)
  if (!aiConfigured()) return privateJson({ message: AI_UNAVAILABLE_MESSAGE }, 503)

  const body = await request.json().catch(() => null)
  const starParsed = starFeedbackInputSchema.safeParse(body)
  const prepParsed = starParsed.success ? null : prepareInputSchema.safeParse(body)
  const starData = starParsed.success ? starParsed.data : null
  const prepData = prepParsed?.success ? prepParsed.data : null
  if (!starData && !prepData) {
    return privateJson({ message: "Revisa los datos enviados para preparar la entrevista." }, 400)
  }

  const auth = await authenticatedAccount(request).catch(() => null)
  const isSignedIn = Boolean(auth && !("error" in auth))
  const guest = isSignedIn ? null : resolveGuestIdentity(request)
  const respond = (res: Response) => applyGuestCookie(res, guest?.cookieToSet)

  const turnstileToken = starData ? starData.turnstileToken : prepData!.turnstileToken

  if (guest) {
    const ready = requireGuestAiReady()
    if (!ready.ok) {
      return respond(privateJson({ message: ready.message }, ready.status))
    }
    const turnstile = await requireTurnstile(turnstileToken ?? null, guest.ipPrefix)
    if (!turnstile.ok) {
      return respond(privateJson({ message: turnstile.error }, turnstile.status))
    }
  }

  const budget = await reserveAiBudget({
    actorType: isSignedIn ? "user" : "guest",
    actorId: isSignedIn && auth && !("error" in auth) ? auth.user.id : guest!.guestId,
    route: "/api/empleos/entrevista",
    estimatedUsd: 0.005,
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
    if (starData) {
      const d = starData
      const userContent = redactPersonalData(
        JSON.stringify({
          cargo: d.title,
          empresa: d.company || "la empresa",
          pregunta: d.question,
          respuesta_candidato: d.answer,
        }),
      ).text
      const res = await completeStructuredWithUsage({
        schema: starOutputSchema,
        schemaHint:
          '{"starBreakdown": {"situation": "...", "task": "...", "action": "...", "result": "..."}, "strengths": ["..."], "improvements": ["..."], "revisedTip": "..."}',
        system: STAR_SYSTEM,
        userContent,
        maxTokens: 900,
        effort: "low",
        signal: request.signal,
      })
      const out = res.data
      settlementUsage = {
        promptTokens: res.usage?.promptTokens,
        completionTokens: res.usage?.completionTokens,
        reasoningTokens: res.usage?.reasoningTokens,
        inputChars: STAR_SYSTEM.length + userContent.length,
        outputChars: JSON.stringify(out).length,
        allowanceUsd: res.usage?.allowanceUsd,
      }
      return respond(
        privateJson({
          mode: "star_feedback",
          starBreakdown: {
            situation: cleanStr(out.starBreakdown.situation),
            task: cleanStr(out.starBreakdown.task),
            action: cleanStr(out.starBreakdown.action),
            result: cleanStr(out.starBreakdown.result),
          },
          strengths: out.strengths.map(cleanStr),
          improvements: out.improvements.map(cleanStr),
          revisedTip: cleanStr(out.revisedTip),
          guest: !isSignedIn,
        }),
      )
    }

    const d = prepData!
    let candidateContext: Record<string, unknown> = d.guestCvSummary ?? {}
    if (isSignedIn && auth && !("error" in auth)) {
      const profileRes = await fetchAccountProfile(auth.supabase, auth.user).catch(() => null)
      const profile = profileRes?.profile
      if (profile) {
        candidateContext = {
          headline: profile.headline || "",
          experience: profile.experience || "",
          recentRoles: (profile.workHistory ?? []).slice(0, 2).map((w) => `${w.role} en ${w.company}`),
        }
      }
    }

    const userContent = redactPersonalData(
      JSON.stringify({
        cargo: d.title,
        empresa: d.company || "No especificada",
        descripcion_aviso: d.description.slice(0, 1800),
        habilidades_aviso: d.skills,
        habilidades_coincidentes: d.matchedSkills,
        brechas_detectadas: d.missingSkills,
        perfil_real: candidateContext,
      }),
    ).text
    const res = await completeStructuredWithUsage({
      schema: prepareOutputSchema,
      schemaHint:
        '{"questions": [{"category": "tecnica", "question": "...", "whatTheyEvaluate": "...", "hint": "..."}], "questionsToAskCompany": ["..."]}',
      system: PREPARE_SYSTEM,
      userContent,
      maxTokens: 1600,
      effort: "low",
      signal: request.signal,
    })
    const out = res.data
    settlementUsage = {
      promptTokens: res.usage?.promptTokens,
      completionTokens: res.usage?.completionTokens,
      reasoningTokens: res.usage?.reasoningTokens,
      inputChars: PREPARE_SYSTEM.length + userContent.length,
      outputChars: JSON.stringify(out).length,
      allowanceUsd: res.usage?.allowanceUsd,
    }

    return respond(
      privateJson({
        mode: "preparar",
        questions: out.questions.map((q) => ({
          category: q.category,
          question: cleanStr(q.question),
          whatTheyEvaluate: cleanStr(q.whatTheyEvaluate),
          hint: cleanStr(q.hint),
        })),
        questionsToAskCompany: out.questionsToAskCompany.map(cleanStr),
        guest: !isSignedIn,
      }),
    )
  } catch (err) {
    logAiError("empleos-entrevista", err)
    return respond(
      privateJson(
        {
          message: isProviderBusy(err)
            ? "El servicio está con alta demanda en este momento. Intenta de nuevo en unos minutos."
            : "No pudimos preparar la entrevista ahora. Intenta de nuevo.",
        },
        502,
      ),
    )
  } finally {
    await settleAiBudget(budget.logIds, settlementUsage)
  }
}
