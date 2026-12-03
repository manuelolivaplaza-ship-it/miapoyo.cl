import "server-only"
import iaConfig from "@/data/config/ia.json"

export const ia = iaConfig

export type ReasoningEffort = "low" | "medium" | "max"

const DEFAULT_BASE_URL = "https://opencode.ai/zen/go/v1"

/** Modelo fijo del servidor en OpenCode Go. No se expone ni se cambia desde el navegador. */
const FIXED_MODEL = "deepseek-v4.1-flash"

export const aiModel = () => FIXED_MODEL

export const aiBaseUrl = () => (process.env.OPENCODE_BASE_URL?.trim() || DEFAULT_BASE_URL).replace(/\/+$/, "")

export const aiApiKey = () => process.env.OPENCODE_API_KEY?.trim() || ""

export const aiConfigured = () => Boolean(aiApiKey())

export const AI_UNAVAILABLE_MESSAGE = "El servicio de asistencia no está disponible en este momento"

export const turnstileEnabled = () =>
  Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && process.env.TURNSTILE_SECRET_KEY)
