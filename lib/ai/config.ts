import "server-only"
import iaConfig from "@/data/config/ia.json"

export const ia = iaConfig

/** Modelo por defecto: el más capaz de la familia vigente. Se cambia con MIAPOYO_AI_MODEL. */
export const DEFAULT_MODEL = "claude-opus-5-5"

export const aiModel = () => process.env.MIAPOYO_AI_MODEL?.trim() || DEFAULT_MODEL

export const aiConfigured = () => Boolean(process.env.ANTHROPIC_API_KEY?.trim())

export const AI_UNAVAILABLE_MESSAGE = "El análisis con IA no está disponible en este momento"

export const turnstileEnabled = () =>
  Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && process.env.TURNSTILE_SECRET_KEY)
