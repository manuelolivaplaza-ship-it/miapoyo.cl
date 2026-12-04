import "server-only"

export async function verifyTurnstile(token: string | null, ip: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim()
  if (!secret || !token) return false
  try {
    const body = new URLSearchParams({ secret, response: token })
    if (ip && ip !== "desconocida" && ip !== "unknown" && !ip.endsWith("/64")) {
      body.set("remoteip", ip)
    }
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) return false
    const json = (await res.json()) as { success?: boolean }
    return json.success === true
  } catch {
    return false
  }
}

export type TurnstileCheckResult =
  | { ok: true }
  | { ok: false; status: 403 | 503; error: string }

export async function requireTurnstile(token: string | null, ip: string): Promise<TurnstileCheckResult> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim()
  const isProd = process.env.NODE_ENV === "production"

  if (!secret) {
    if (isProd) {
      return { ok: false, status: 503, error: "Turnstile no configurado en producción" }
    }
    return { ok: true }
  }

  if (!token) {
    return {
      ok: false,
      status: 403,
      error: "No pudimos verificar que eres una persona. Recarga la página e inténtalo de nuevo.",
    }
  }

  const valid = await verifyTurnstile(token, ip)
  if (!valid) {
    return {
      ok: false,
      status: 403,
      error: "No pudimos verificar que eres una persona. Recarga la página e inténtalo de nuevo.",
    }
  }

  return { ok: true }
}
