import { createHash } from "node:crypto"
import { z } from "zod"
import { canonicalSkill, expandSkills } from "./dictionary"
import { occupationForCargoSlug, occupationForTitle, topicWords } from "./occupations"
import { EDUCATION_LEVELS, ENGLISH_LEVELS, type EducationLevel, type ProfileFeatures } from "./types"

// Perfil del puntaje de encaje: los mismos campos que la oferta. Se arma desde el CV, el Radar
// o un formulario corto (cargo deseado, habilidades, años, ubicación, modalidad y sueldo esperado).

export const encajeProfileInputSchema = z.object({
  roles: z.array(z.string().trim().min(1).max(90)).max(6).default([]),
  cargoSlug: z.string().max(80).optional(),
  skills: z.array(z.string().trim().min(1).max(70)).max(40).default([]),
  years: z.number().min(0).max(60).nullable().default(null),
  region: z.string().max(50).default(""),
  comuna: z.string().trim().max(85).default(""),
  locationMode: z.enum(["local", "remoto", "ambas"]).default("ambas"),
  modality: z.enum(["", "presencial", "hibrido", "remoto"]).default(""),
  minSalary: z.number().int().min(0).max(50_000_000).nullable().default(null),
  education: z.enum(EDUCATION_LEVELS).default(""),
  english: z.enum(ENGLISH_LEVELS).default(""),
})

export type EncajeProfileInput = z.infer<typeof encajeProfileInputSchema>

export function emptyEncajeProfile(): EncajeProfileInput {
  return encajeProfileInputSchema.parse({})
}

export function hasUsefulProfile(input: EncajeProfileInput): boolean {
  return input.roles.length > 0 || input.skills.length > 0 || Boolean(input.cargoSlug)
}

export function toProfileFeatures(input: EncajeProfileInput): ProfileFeatures {
  const occupations: ProfileFeatures["occupations"] = []
  const fromCargo = occupationForCargoSlug(input.cargoSlug)
  if (fromCargo) occupations.push({ code: fromCargo.code, label: fromCargo.label, topic: topicWords(fromCargo.label) })
  for (const role of input.roles) {
    const occ = occupationForTitle(role)
    occupations.push({ code: occ?.code ?? null, label: role, topic: topicWords(role) })
  }
  const skills = [...expandSkills(input.skills.map(canonicalSkill).filter(Boolean))]
  return {
    occupations,
    roles: input.roles,
    skills,
    years: input.years,
    regionSlug: input.region,
    comuna: input.comuna,
    locationMode: input.locationMode,
    modality: input.modality,
    minSalary: input.minSalary,
    education: input.education,
    english: input.english,
  }
}

/** Huella estable del perfil: el caché por persona se invalida solo si cambia. */
export function profileHash(input: EncajeProfileInput): string {
  const stable = {
    ...input,
    roles: [...input.roles].map((r) => r.toLowerCase()).sort(),
    skills: [...new Set(input.skills.map(canonicalSkill).filter(Boolean))].sort(),
  }
  return createHash("sha256").update(JSON.stringify(stable)).digest("base64url").slice(0, 22)
}

/** Lee el nivel educacional escrito en el perfil de la cuenta («Universitaria completa», «Técnico»…). */
export function educationFromText(text: string | undefined | null): EducationLevel {
  const t = (text ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
  if (!t) return ""
  if (/magister|doctor|postgrado|master|mba/.test(t)) return "postgrado"
  if (/universitari|profesional|licenciad|ingenier/.test(t)) return "universitaria"
  if (/tecnic|instituto|cft/.test(t)) return "tecnica"
  if (/media|secundari/.test(t)) return "media"
  if (/basica/.test(t)) return "basica"
  return ""
}
