import "server-only"
import Anthropic from "@anthropic-ai/sdk"

let client: Anthropic | null = null

/** Cliente único. Lee ANTHROPIC_API_KEY del entorno. */
export function getClient() {
  client ??= new Anthropic({ maxRetries: 2, timeout: 90_000 })
  return client
}

/** Fallback del lado del servidor ante rechazos de política (beta). */
export const FALLBACK_BETAS = ["server-side-fallback-2026-07-01"]

/** Registra un error sin contenido del CV ni del chat: solo clase, estado e id de solicitud. */
export function logAiError(scope: string, err: unknown) {
  if (err instanceof Anthropic.APIError) {
    console.error(`[${scope}] error de API`, { name: err.name, status: err.status, requestId: err.requestID })
  } else if (err instanceof Error) {
    console.error(`[${scope}] error`, { name: err.name })
  } else {
    console.error(`[${scope}] error desconocido`)
  }
}

export function isProviderBusy(err: unknown) {
  return err instanceof Anthropic.RateLimitError || (err instanceof Anthropic.APIError && err.status === 529)
}
