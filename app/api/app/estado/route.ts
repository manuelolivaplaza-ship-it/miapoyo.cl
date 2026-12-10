import { connection } from "next/server"
import { authenticatedAccount, privateJson } from "@/lib/account/server"
import {
  applicationRecordSchema,
  type ApplicationRecord,
  type PlatformBootstrap,
} from "@/lib/platform/types"

export async function GET(request: Request) {
  await connection()
  const auth = await authenticatedAccount(request)
  if (auth.error) return auth.error

  // Las dos consultas son independientes: van en paralelo.
  const [appsQuery, resumeQuery] = await Promise.all([
    auth.supabase
      .from("miapoyo_applications")
      .select("offer_id, status, offer_snapshot, notes, pitch, applied_at, follow_up_at, updated_at")
      .eq("user_id", auth.user.id)
      .order("updated_at", { ascending: false })
      .limit(400),
    auth.supabase
      .from("miapoyo_resumes")
      .select("extracted_skills, extracted_years, updated_at")
      .eq("user_id", auth.user.id)
      .maybeSingle(),
  ])

  const persistedInCloud = !appsQuery.error
  const applications: Record<string, ApplicationRecord> = {}
  if (appsQuery.data) {
    for (const row of appsQuery.data) {
      const parsed = applicationRecordSchema.safeParse({
        offerId: row.offer_id,
        status: row.status,
        snapshot: row.offer_snapshot,
        notes: row.notes ?? "",
        pitch: row.pitch ?? null,
        appliedAt: row.applied_at ?? null,
        followUpAt: row.follow_up_at ?? null,
        updatedAt: row.updated_at,
      })
      if (parsed.success) applications[parsed.data.offerId] = parsed.data
    }
  }

  const devResume = auth.devUser?.resume ?? null

  const body: PlatformBootstrap = {
    ownerId: auth.user.id,
    applications,
    resumeSummary: devResume
      ? {
          hasResume: true,
          updatedAt: devResume.updatedAt,
          extractedSkills: devResume.extractedSkills,
          extractedYears: devResume.extractedYears,
        }
      : {
          hasResume: Boolean(resumeQuery.data),
          updatedAt: resumeQuery.data?.updated_at ?? null,
          extractedSkills: Array.isArray(resumeQuery.data?.extracted_skills)
            ? (resumeQuery.data.extracted_skills as string[])
            : [],
          extractedYears:
            resumeQuery.data?.extracted_years !== null && resumeQuery.data?.extracted_years !== undefined
              ? Number(resumeQuery.data.extracted_years)
              : null,
        },
    persistedInCloud: Boolean(auth.devUser) || persistedInCloud,
  }

  return privateJson(body)
}
