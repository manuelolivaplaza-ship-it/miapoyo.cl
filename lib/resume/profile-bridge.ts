import { normalizeChileanPhone } from "@/lib/account/levels"
import type { LocalProfile } from "@/lib/alerts/types"
import {
  defaultRadarPreferences,
  type ProfileEducationEntry,
  type ProfileWorkEntry,
} from "@/lib/platform/types"
import { blankGuide, blankResume, hasEntry, type Guide, type Resume } from "./model"

export interface ProfileBridgeLabels {
  cargoName?: string
  regionName?: string
}

export function hasProfileCvContent(profile: LocalProfile | null | undefined): boolean {
  if (!profile) return false
  return Boolean(
    profile.name?.trim() ||
      profile.phone?.trim() ||
      profile.headline?.trim() ||
      profile.cargo?.trim() ||
      profile.summary?.trim() ||
      (profile.workHistory?.length ?? 0) > 0 ||
      (profile.educationHistory?.length ?? 0) > 0 ||
      (profile.radar?.skills?.length ?? 0) > 0,
  )
}

/** Convierte los datos progresivos del perfil (Niveles 1 a 4) en un CV estructurado de MiApoyo. */
export function profileToResume(profile: LocalProfile, labels: ProfileBridgeLabels = {}): Resume {
  const base = blankResume()
  const role =
    profile.headline?.trim() ||
    labels.cargoName?.trim() ||
    profile.radar?.roles?.[0]?.trim() ||
    ""
  const location = labels.regionName?.trim() ? `${labels.regionName.trim()}, Chile` : ""

  const workItems = (profile.workHistory ?? [])
    .filter((w) => w.role.trim() || w.company.trim())
    .map((w) => ({
      title: w.role.trim(),
      organization: w.company.trim(),
      from: w.from.trim(),
      to: w.current ? "Actualidad" : w.to.trim(),
      description: w.achievements.trim(),
    }))

  const eduItems = (profile.educationHistory ?? []).filter((e) => e.degree.trim() || e.institution.trim())

  const education = eduItems
    .filter((e) => e.status !== "Certificación")
    .map((e) => ({
      title: e.degree.trim(),
      organization: e.institution.trim(),
      from: e.year.trim(),
      to: e.status === "En curso" ? "En curso" : "",
      description: e.status && e.status !== "En curso" ? e.status : "",
    }))

  const courses = eduItems
    .filter((e) => e.status === "Certificación")
    .map((e) => ({
      title: e.degree.trim(),
      organization: e.institution.trim(),
      from: e.year.trim(),
      to: "",
      description: "",
    }))

  return {
    ...base,
    basics: {
      name: profile.name?.trim() ?? "",
      role,
      email: profile.email?.trim() ?? "",
      phone: profile.phone?.trim() ?? "",
      location,
      url: profile.linkedinUrl?.trim() ?? "",
    },
    profile: profile.summary?.trim() ?? "",
    experience: workItems,
    education,
    courses,
    skills: (profile.radar?.skills ?? []).map((s) => s.trim()).filter(Boolean).slice(0, 36),
  }
}

/** Pre-rellena el flujo de preguntas guiadas con lo que la persona ya completó en su perfil. */
export function profileToGuide(profile: LocalProfile, labels: ProfileBridgeLabels = {}): Guide {
  const resume = profileToResume(profile, labels)
  return {
    ...blankGuide,
    basics: resume.basics,
    answers: {
      profile: resume.profile,
      experience: resume.experience
        .map((e) => [e.title, e.organization, [e.from, e.to].filter(Boolean).join(" a "), e.description].filter(Boolean).join(" | "))
        .join("\n"),
      education: resume.education
        .map((e) => [e.title, e.organization, e.from || e.to].filter(Boolean).join(" | "))
        .join("\n"),
      skills: resume.skills.join(", "),
      courses: resume.courses
        .map((c) => [c.title, c.organization, c.from].filter(Boolean).join(" | "))
        .join("\n"),
      languages: "",
    },
  }
}

/**
 * Extrae datos de un CV guardado o importado para completar los campos vacíos del perfil progresivo
 * sin sobrescribir lo que la persona ya editó explícitamente en su perfil (a menos que forceOverwrite sea true).
 */
export function resumeToProfilePatch(
  resume: Resume,
  current: LocalProfile,
  forceOverwrite = false,
): Partial<Omit<LocalProfile, "id" | "createdAt" | "updatedAt" | "email">> {
  const patch: Partial<Omit<LocalProfile, "id" | "createdAt" | "updatedAt" | "email">> = {}

  if (resume.basics.name.trim() && (forceOverwrite || !current.name?.trim())) {
    patch.name = resume.basics.name.trim().slice(0, 160)
  }
  if (resume.basics.phone.trim() && (forceOverwrite || !current.phone?.trim())) {
    const normalizedPhone = normalizeChileanPhone(resume.basics.phone)
    if (normalizedPhone) patch.phone = normalizedPhone
  }
  if (resume.basics.url.trim() && (forceOverwrite || !current.linkedinUrl?.trim())) {
    patch.linkedinUrl = resume.basics.url.trim().slice(0, 240)
  }
  if (resume.basics.role.trim() && (forceOverwrite || !current.headline?.trim())) {
    patch.headline = resume.basics.role.trim().slice(0, 160)
  }
  if (resume.profile.trim() && (forceOverwrite || !current.summary?.trim())) {
    patch.summary = resume.profile.trim().slice(0, 900)
  }

  const validExp = resume.experience.filter(hasEntry)
  if (validExp.length > 0 && (forceOverwrite || !(current.workHistory?.length ?? 0))) {
    patch.workHistory = validExp.slice(0, 12).map(
      (entry, idx): ProfileWorkEntry => ({
        id: `cv-exp-${idx + 1}-${Date.now().toString(36)}`,
        role: (entry.title.trim() || entry.organization.trim() || "Experiencia").slice(0, 120),
        company: (entry.organization.trim() || "Organización").slice(0, 120),
        from: entry.from.trim().slice(0, 40),
        to: /actual|presente|hoy/i.test(entry.to) ? "" : entry.to.trim().slice(0, 40),
        current: /actual|presente|hoy/i.test(entry.to) || /actual|presente|hoy/i.test(entry.from),
        achievements: entry.description.trim().slice(0, 1000),
      }),
    )
  }

  const validEdu = [...resume.education.filter(hasEntry), ...resume.courses.filter(hasEntry)]
  if (validEdu.length > 0 && (forceOverwrite || !(current.educationHistory?.length ?? 0))) {
    const eduCount = resume.education.filter(hasEntry).length
    patch.educationHistory = validEdu.slice(0, 10).map(
      (entry, idx): ProfileEducationEntry => ({
        id: `cv-edu-${idx + 1}-${Date.now().toString(36)}`,
        degree: (entry.title.trim() || "Programa").slice(0, 140),
        institution: (entry.organization.trim() || "Institución").slice(0, 140),
        year: (entry.from.trim() || entry.to.trim()).slice(0, 40),
        status:
          idx >= eduCount
            ? "Certificación"
            : /curso|actual/i.test(`${entry.from} ${entry.to}`)
              ? "En curso"
              : "Titulado",
      }),
    )
  }

  const cleanSkills = resume.skills.map((s) => s.trim()).filter(Boolean)
  if (cleanSkills.length > 0) {
    const baseRadar = { ...defaultRadarPreferences(), ...(current.radar ?? {}) }
    const mergedSkills = [...new Set([...baseRadar.skills, ...cleanSkills])].slice(0, 30)
    if (mergedSkills.length > baseRadar.skills.length || forceOverwrite) {
      patch.radar = { ...baseRadar, skills: mergedSkills }
    }
  }

  return patch
}
