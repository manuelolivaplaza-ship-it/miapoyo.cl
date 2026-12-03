import { resumeDataSchema } from "@reactive-resume/schema/resume/data"
import { connection } from "next/server"
import { z } from "zod"
import { updateDevUserResume } from "@/lib/account/dev-store"
import { acceptsMutation, authenticatedAccount, privateJson } from "@/lib/account/server"
import { resumeSchema } from "@/lib/resume/model"
import { fromReactiveResume } from "@/lib/resume/rr-bridge"

const syncedCvSchema = z.union([
  z.object({ format: z.literal("reactive-resume"), name: z.string().max(64).optional(), data: resumeDataSchema }),
  resumeSchema,
])

function extractCvSignals(cv: z.infer<typeof syncedCvSchema>) {
  const normalized = "format" in cv ? fromReactiveResume(cv.data).resume : cv
  const skills = [...new Set(normalized.skills.map((s) => s.trim()).filter(Boolean))].slice(0, 36)
  let totalMonths = 0
  for (const exp of normalized.experience) {
    const fromYear = /\b(19\d{2}|20\d{2})\b/.exec(exp.from)?.[1]
    const toYear = /\b(19\d{2}|20\d{2})\b/.exec(exp.to)?.[1]
    if (fromYear) {
      const start = Number(fromYear)
      const end = toYear ? Number(toYear) : /actual|presente|hoy|curso/i.test(exp.to) ? new Date().getFullYear() : start + 1
      if (end >= start && end - start <= 45) totalMonths += Math.max(1, end - start) * 12
    }
  }
  const years = totalMonths > 0 ? Math.min(60, Math.round((totalMonths / 12) * 10) / 10) : null
  return { skills, years, role: normalized.basics.role.trim() }
}

export async function GET(request: Request) {
  await connection()
  const auth = await authenticatedAccount(request)
  if (auth.error) return auth.error

  if (auth.devUser) {
    const devResume = auth.devUser.resume
    if (!devResume) return privateJson({ resume: null })
    return privateJson({
      resume: devResume.resumeData,
      extractedSkills: devResume.extractedSkills,
      extractedYears: devResume.extractedYears,
      updatedAt: devResume.updatedAt,
    })
  }

  const { data, error } = await auth.supabase
    .from("miapoyo_resumes")
    .select("resume_data, extracted_skills, extracted_years, updated_at")
    .eq("user_id", auth.user.id)
    .maybeSingle()

  if (error || !data) return privateJson({ resume: null })
  return privateJson({
    resume: data.resume_data,
    extractedSkills: data.extracted_skills ?? [],
    extractedYears: data.extracted_years !== null ? Number(data.extracted_years) : null,
    updatedAt: data.updated_at,
  })
}

export async function PUT(request: Request) {
  if (!acceptsMutation(request)) return privateJson({ message: "Solicitud no permitida." }, 403)
  const auth = await authenticatedAccount(request)
  if (auth.error) return auth.error
  if (Number(request.headers.get("content-length") ?? 0) > 150_000) {
    return privateJson({ message: "El currículum supera el tamaño permitido." }, 413)
  }

  const body = await request.json().catch(() => null)
  const parsed = syncedCvSchema.safeParse(body?.resume ?? body)
  if (!parsed.success) return privateJson({ message: "El formato del currículum no es válido." }, 400)

  const signals = extractCvSignals(parsed.data)

  if (auth.devUser) {
    const saved = updateDevUserResume(auth.devUser.id, {
      resumeData: parsed.data,
      extractedSkills: signals.skills,
      extractedYears: signals.years,
    })
    return privateJson({
      savedInCloud: Boolean(saved),
      updatedAt: saved?.updatedAt,
      extractedSkills: signals.skills,
      extractedYears: signals.years,
      role: signals.role,
    })
  }

  const { data, error } = await auth.supabase
    .from("miapoyo_resumes")
    .upsert(
      {
        user_id: auth.user.id,
        resume_data: parsed.data,
        extracted_skills: signals.skills,
        extracted_years: signals.years,
      },
      { onConflict: "user_id" },
    )
    .select("updated_at")
    .single()

  if (error || !data) {
    return privateJson({
      savedInCloud: false,
      extractedSkills: signals.skills,
      extractedYears: signals.years,
      role: signals.role,
    })
  }

  return privateJson({
    savedInCloud: true,
    updatedAt: data.updated_at,
    extractedSkills: signals.skills,
    extractedYears: signals.years,
    role: signals.role,
  })
}

export async function DELETE(request: Request) {
  if (!acceptsMutation(request)) return privateJson({ message: "Solicitud no permitida." }, 403)
  const auth = await authenticatedAccount(request)
  if (auth.error) return auth.error

  if (auth.devUser) {
    updateDevUserResume(auth.devUser.id, null)
    return privateJson({ deleted: true })
  }

  await auth.supabase.from("miapoyo_resumes").delete().eq("user_id", auth.user.id)
  return privateJson({ deleted: true })
}
