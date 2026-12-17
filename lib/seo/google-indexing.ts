import "server-only"
import crypto from "node:crypto"

export type GoogleIndexingType = "URL_UPDATED" | "URL_DELETED"

export interface GoogleIndexingResult {
  ok: boolean
  skipped: boolean
  status?: number
  error?: string
}

interface ServiceAccountJson {
  client_email?: string
  private_key?: string
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "")
}

function createSignedJwt(clientEmail: string, privateKey: string): string {
  const now = Math.floor(Date.now() / 1000)
  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }))
  const payload = base64UrlEncode(
    JSON.stringify({
      iss: clientEmail,
      scope: "https://www.googleapis.com/auth/indexing",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    }),
  )
  const signingInput = `${header}.${payload}`
  const signer = crypto.createSign("RSA-SHA256")
  signer.update(signingInput)
  signer.end()
  const normalizedKey = privateKey.replace(/\\n/g, "\n")
  const signature = base64UrlEncode(signer.sign(normalizedKey))
  return `${signingInput}.${signature}`
}

function extractOfferIdFromUrl(targetUrl: string): string | null {
  try {
    const pathname = new URL(targetUrl).pathname
    const match = pathname.match(/\/empleos\/aviso\/([^/?#]+)/)
    return match?.[1] ? decodeURIComponent(match[1]) : null
  } catch {
    return null
  }
}

async function persistIndexingLog(input: {
  url: string
  type: GoogleIndexingType
  status: "sent" | "skipped" | "error"
  httpStatus?: number
  reason?: string
}): Promise<void> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!supabaseUrl || !serviceKey) return

  const row = {
    offer_id: extractOfferIdFromUrl(input.url),
    url: input.url,
    notification_type: input.type,
    status: input.status,
    http_status: input.httpStatus ?? null,
    reason: input.reason ?? null,
  }

  try {
    await fetch(`${supabaseUrl.replace(/\/+$/, "")}/rest/v1/miapoyo_indexing_logs`, {
      method: "POST",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify(row),
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
    })
  } catch {
    // No bloquear si la tabla aún no está migrada o hay error de red.
  }
}

/**
 * Notifica a Google Indexing API v3 cuando una oferta laboral se aprueba o retira.
 * Si GOOGLE_INDEXING_SA_JSON no está configurada, omite la llamada sin fallar.
 */
export async function notifyGoogleIndexing(
  url: string,
  type: GoogleIndexingType,
): Promise<GoogleIndexingResult> {
  if (process.env.MIAPOYO_INDEXING !== "on") {
    void persistIndexingLog({ url, type, status: "skipped", reason: "indexing_disabled" })
    return { ok: false, skipped: true }
  }

  const rawJson = process.env.GOOGLE_INDEXING_SA_JSON?.trim()
  if (!rawJson) {
    void persistIndexingLog({ url, type, status: "skipped", reason: "missing_service_account_json" })
    return { ok: false, skipped: true }
  }

  let sa: ServiceAccountJson
  try {
    sa = JSON.parse(rawJson) as ServiceAccountJson
  } catch {
    console.warn("[miapoyo][google-indexing] GOOGLE_INDEXING_SA_JSON no es un JSON válido.")
    void persistIndexingLog({ url, type, status: "error", reason: "invalid_service_account_json" })
    return { ok: false, skipped: false, error: "invalid_service_account_json" }
  }

  if (!sa.client_email || !sa.private_key) {
    console.warn("[miapoyo][google-indexing] Faltan client_email o private_key en GOOGLE_INDEXING_SA_JSON.")
    void persistIndexingLog({ url, type, status: "error", reason: "incomplete_service_account" })
    return { ok: false, skipped: false, error: "incomplete_service_account" }
  }

  try {
    const assertion = createSignedJwt(sa.client_email, sa.private_key)
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    })

    if (!tokenRes.ok) {
      void persistIndexingLog({ url, type, status: "error", httpStatus: tokenRes.status, reason: "oauth_token_failed" })
      return { ok: false, skipped: false, status: tokenRes.status, error: "oauth_token_failed" }
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string }
    if (!tokenData.access_token) {
      void persistIndexingLog({ url, type, status: "error", reason: "missing_access_token" })
      return { ok: false, skipped: false, error: "missing_access_token" }
    }

    const publishRes = await fetch("https://indexing.googleapis.com/v3/urlNotifications:publish", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ url, type }),
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    })

    if (!publishRes.ok) {
      void persistIndexingLog({
        url,
        type,
        status: "error",
        httpStatus: publishRes.status,
        reason: "indexing_api_rejected",
      })
      return { ok: false, skipped: false, status: publishRes.status, error: "indexing_api_rejected" }
    }

    void persistIndexingLog({ url, type, status: "sent", httpStatus: publishRes.status })
    return { ok: true, skipped: false, status: publishRes.status }
  } catch (err) {
    console.error("[miapoyo][google-indexing] Error al notificar a Google Indexing API:", err)
    void persistIndexingLog({ url, type, status: "error", reason: "network_error" })
    return { ok: false, skipped: false, error: "network_error" }
  }
}
