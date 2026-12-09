import "server-only"

import { authenticatedAccount, fetchAccountProfile } from "@/lib/account/server"
import { resolveGuestIdentity } from "@/lib/ai/guest-identity"
import { SESSION_COOKIE } from "@/lib/supabase/server"
import { educationFromText, encajeProfileInputSchema, hasUsefulProfile, type EncajeProfileInput } from "./profile"
import type { EnglishLevel } from "./types"

// Quién pide el ranking y con qué perfil.
//  - Cuenta: perfil de MiApoyo (Radar: cargos, habilidades, años, ubicación, sueldo) + lo extraído del CV.
//  - Invitado: el perfil que el navegador arma desde su CV local (o el formulario corto), enviado en
//    el cuerpo; la persona se identifica con el cookie firmado miapoyo_guest (sin cuenta ni datos personales).

export interface EncajeSubject {
  subjectKey: string
  userId: string | null
  profile: EncajeProfileInput | null
  cookieToSet?: string
}

function hasSessionCookie(request: Request): boolean {
  const cookie = request.headers.get("cookie") ?? ""
  return cookie.includes(`${SESSION_COOKIE}`) || cookie.includes("miapoyo-dev-session")
}

function englishFromSkills(skills: string[]): EnglishLevel {
  const text = skills.join(" | ").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
  if (!/ingles|english/.test(text)) return ""
  if (/(ingles|english)[^|]{0,20}(avanzado|advanced|fluido|fluent|bilingue|c1|c2|nativo)/.test(text)) return "avanzado"
  if (/(ingles|english)[^|]{0,20}(intermedio|intermediate|b1|b2)/.test(text)) return "intermedio"
  return "basico"
}

function yearsFromExperience(text: string | undefined): number | null {
  if (!text) return null
  if (/sin experiencia/i.test(text)) return 0
  if (/m[aá]s de 5/i.test(text)) return 6
  const nums = [...text.matchAll(/\d+(?:[.,]\d+)?/g)].map((m) => Number(m[0].replace(",", ".")))
  if (nums.length === 0) return null
  return nums.length > 1 ? (nums[0] + nums[1]) / 2 : nums[0]
}

function modalityFromText(text: string | undefined): EncajeProfileInput["modality"] {
  const t = (text ?? "").toLowerCase()
  if (t.startsWith("remot")) return "remoto"
  if (t.startsWith("h")) return "hibrido"
  if (t.startsWith("presencial")) return "presencial"
  return ""
}

async function accountEncajeProfile(
  auth: Exclude<Awaited<ReturnType<typeof authenticatedAccount>>, { error: Response }>,
): Promise<EncajeProfileInput | null> {
  const [profileResult, resumeResult] = await Promise.all([
    fetchAccountProfile(auth.supabase, auth.user),
    auth.supabase.from("miapoyo_resumes").select("extracted_skills, extracted_years").eq("user_id", auth.user.id).maybeSingle(),
  ])
  const p = profileResult.profile
  const radar = p.radar
  const resumeSkills = Array.isArray(resumeResult.data?.extracted_skills) ? (resumeResult.data.extracted_skills as string[]) : []
  const resumeYears = typeof resumeResult.data?.extracted_years === "number" ? resumeResult.data.extracted_years : null
  const roles = radar?.roles?.length ? radar.roles : [p.cargo, p.headline].filter((r): r is string => Boolean(r?.trim())).slice(0, 2)
  const rawSkills = [...(radar?.skills ?? []), ...resumeSkills]
  const parsed = encajeProfileInputSchema.safeParse({
    roles,
    skills: [...new Set(rawSkills)].slice(0, 40),
    years: radar?.years ?? resumeYears ?? yearsFromExperience(p.experience),
    region: radar?.region || p.region || "",
    comuna: radar?.comuna ?? "",
    locationMode: radar?.locationMode ?? "ambas",
    modality: modalityFromText(p.modality),
    minSalary: radar?.minSalary ?? null,
    education: educationFromText(p.education ?? p.educationHistory?.[0]?.degree),
    english: englishFromSkills(rawSkills),
  })
  return parsed.success && hasUsefulProfile(parsed.data) ? parsed.data : null
}

export async function resolveEncajeSubject(request: Request, bodyProfile: unknown): Promise<EncajeSubject> {
  const fromBody = bodyProfile ? encajeProfileInputSchema.safeParse(bodyProfile) : null
  const local = fromBody?.success && hasUsefulProfile(fromBody.data) ? fromBody.data : null

  if (hasSessionCookie(request)) {
    const auth = await authenticatedAccount(request)
    if (!auth.error) {
      const account = await accountEncajeProfile(auth).catch(() => null)
      return { subjectKey: `u:${auth.user.id}`, userId: auth.user.id, profile: account ?? local }
    }
  }
  const guest = resolveGuestIdentity(request)
  return { subjectKey: `g:${guest.guestId}`, userId: null, profile: local, cookieToSet: guest.cookieToSet }
}
