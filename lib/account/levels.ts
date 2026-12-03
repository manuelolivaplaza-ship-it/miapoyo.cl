import type { LocalProfile } from "@/lib/alerts/types"

// Registro progresivo en 4 niveles:
// Al registrarse solo se pide correo y contraseña (Nivel 1).
// Luego la persona completa contacto (Nivel 2), especialidad (Nivel 3) y trayectoria laboral (Nivel 4),
// alimentando su Currículum, su Radar de empleos y el contexto personalizado del Asistente IA.

export type ProfileTextKey = "email" | "name" | "phone" | "region" | "cargo" | "experience" | "education" | "modality"

export interface AccountLevel {
  level: 1 | 2 | 3 | 4
  title: string
  shortTitle: string
  /** Beneficio real y verificable que desbloquea en la plataforma. */
  purpose: string
  unlocks: string[]
  fields: ProfileTextKey[]
}

export const ACCOUNT_LEVELS: AccountLevel[] = [
  {
    level: 1,
    title: "Cuenta activa",
    shortTitle: "Cuenta",
    purpose: "Correo y contraseña para entrar a la plataforma y resguardar tus avances.",
    unlocks: ["Acceso a /app", "Tablero de postulaciones"],
    fields: ["email"],
  },
  {
    level: 2,
    title: "Identidad y contacto",
    shortTitle: "Contacto",
    purpose: "Nombre, celular chileno y región para completar el encabezado de tu CV y filtrar avisos cercanos.",
    unlocks: ["Encabezado de CV", "Filtro regional"],
    fields: ["name", "phone", "region"],
  },
  {
    level: 3,
    title: "A qué te dedicas",
    shortTitle: "Especialidad",
    purpose: "Cargo, años de experiencia, estudios, modalidad y herramientas para calibrar tu Radar y sueldos INE.",
    unlocks: ["Radar de compatibilidad", "Referencia salarial INE"],
    fields: ["cargo", "experience", "education", "modality"],
  },
  {
    level: 4,
    title: "Historial laboral y estudios",
    shortTitle: "Trayectoria",
    purpose: "Experiencias previas, logros y formación para armar tu currículum en un clic y personalizar el Asistente IA.",
    unlocks: ["CV autocompletado", "Asistente IA personalizado"],
    fields: [],
  },
]

export function isLevelComplete(profile: LocalProfile | null | undefined, level: AccountLevel): boolean {
  if (!profile) return false
  if (level.level === 1) return true
  if (level.level === 4) {
    const hasWork = (profile.workHistory?.length ?? 0) > 0
    const hasEdu = (profile.educationHistory?.length ?? 0) > 0
    const hasSummary = Boolean(profile.summary?.trim() && profile.summary.trim().length >= 20)
    return hasWork || (hasEdu && hasSummary)
  }
  return level.fields.every((f) => Boolean(profile[f]?.trim()))
}

/** Nivel más alto alcanzado de forma consecutiva (0 = sin cuenta). */
export function currentLevel(profile: LocalProfile | null | undefined): 0 | 1 | 2 | 3 | 4 {
  if (!profile) return 0
  let reached: 0 | 1 | 2 | 3 | 4 = 0
  for (const l of ACCOUNT_LEVELS) {
    if (!isLevelComplete(profile, l)) break
    reached = l.level
  }
  return reached
}

/** Cantidad total de niveles completados (aunque no sean consecutivos). */
export function completedLevelsCount(profile: LocalProfile | null | undefined): number {
  if (!profile) return 0
  return ACCOUNT_LEVELS.filter((l) => isLevelComplete(profile, l)).length
}

export const EXPERIENCE_OPTIONS = ["Sin experiencia", "Menos de 1 año", "1 a 3 años", "3 a 5 años", "Más de 5 años"]
export const EDUCATION_OPTIONS = [
  "Media incompleta",
  "Media completa",
  "Técnico de nivel superior",
  "Universitaria",
  "Postgrado",
]
export const MODALITY_OPTIONS = ["Presencial", "Híbrida", "Remota", "Me da lo mismo"]

/** Celular chileno: 9 dígitos que empiezan con 9 (se acepta +56 y espacios). Devuelve «+56 9 XXXX XXXX» o null. */
export function normalizeChileanPhone(input: string): string | null {
  const digits = input.replace(/\D/g, "").replace(/^56/, "")
  if (!/^9\d{8}$/.test(digits)) return null
  return `+56 ${digits[0]} ${digits.slice(1, 5)} ${digits.slice(5)}`
}
