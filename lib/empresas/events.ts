import "server-only"

const PII_KEYS = new Set(["email", "correo", "rut", "name", "nombre", "phone", "telefono", "actor_email"])

export function sanitizeEmployerEventMetadata(
  metadata?: Record<string, string | number | boolean | null>,
): Record<string, string | number | boolean | null> {
  if (!metadata) return {}
  const clean: Record<string, string | number | boolean | null> = {}
  for (const [key, value] of Object.entries(metadata)) {
    if (PII_KEYS.has(key.toLowerCase())) continue
    if (typeof value === "string" && (value.includes("@") || /^\d{1,2}\.?\d{3}\.?\d{3}-[\dkK]$/.test(value.trim()))) {
      continue
    }
    clean[key] = value
  }
  return clean
}

export async function recordEmployerEvent(input: {
  employerId?: string | null
  eventName: string
  mode?: "auto" | "manual" | null
  step?: string | null
  source?: string | null
  metadata?: Record<string, string | number | boolean | null>
}): Promise<void> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !key) return

  const row = {
    employer_id: input.employerId ?? null,
    event_name: input.eventName,
    mode: input.mode ?? null,
    step: input.step ?? null,
    source: input.source ?? null,
    metadata: sanitizeEmployerEventMetadata(input.metadata),
  }

  try {
    await fetch(`${url.replace(/\/+$/, "")}/rest/v1/miapoyo_employer_events`, {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify(row),
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
    })
  } catch {
    // No interrumpe el flujo principal si la tabla aún no existe
  }
}
