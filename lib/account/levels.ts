import type { LocalProfile } from "@/lib/alerts/types"

// Registro por niveles: se entra con lo mínimo y el perfil se completa cuando la persona quiera.
// Nivel 1 se cumple al crear la cuenta; los niveles 2 y 3 se completan en el panel.

export type ProfileField = Exclude<keyof LocalProfile, "id" | "createdAt" | "updatedAt">

export interface AccountLevel {
  level: 1 | 2 | 3
  title: string
  /** Para qué sirve, sin prometer funciones que aún no existen. */
  purpose: string
  fields: ProfileField[]
}

export const ACCOUNT_LEVELS: AccountLevel[] = [
  {
    level: 1,
    title: "Cuenta",
    purpose: "Correo y contraseña. Con esto ya puedes buscar desde la barra inferior y guardar alertas.",
    fields: ["email"],
  },
  {
    level: 2,
    title: "Contacto",
    purpose: "Nombre, celular y región. Servirán para avisarte por teléfono y mostrarte primero tu región (próximamente).",
    fields: ["name", "phone", "region"],
  },
  {
    level: 3,
    title: "Perfil laboral",
    purpose: "Cargo, experiencia, estudios y modalidad. Servirán para sugerirte alertas y sueldos de referencia acordes a ti (próximamente).",
    fields: ["cargo", "experience", "education", "modality"],
  },
]

export function isLevelComplete(profile: LocalProfile | null, level: AccountLevel): boolean {
  if (!profile) return false
  // Las sesiones antiguas de prueba no tenían correo: cuentan como nivel 1 cumplido.
  if (level.level === 1) return true
  return level.fields.every((f) => Boolean(profile[f]?.trim()))
}

/** Nivel más alto alcanzado de forma consecutiva (0 = sin cuenta). */
export function currentLevel(profile: LocalProfile | null): 0 | 1 | 2 | 3 {
  let reached: 0 | 1 | 2 | 3 = 0
  for (const l of ACCOUNT_LEVELS) {
    if (!isLevelComplete(profile, l)) break
    reached = l.level
  }
  return reached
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
