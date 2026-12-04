import "server-only"
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto"
import { AI_UNAVAILABLE_MESSAGE, isProductionRuntime, santiagoDay } from "./config"
import { getGuestSigningSecret } from "./guest-identity"

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

interface RpcGuestTurnRow {
  allowed: boolean
  reason: string
  turns_used: number
  conversations_today: number
}

export type ConsumeGuestTurnResult =
  | {
      ok: true
      conversationId: string
      conversationToken: string
      turnsUsed: number
      maxTurns: number
    }
  | {
      ok: false
      status: 429 | 503
      error: "guest_limit" | "guest_max_conversations" | "ai_unavailable"
      message: string
    }

const memoryConversations = new Map<string, { guestId: string; budgetDay: string; turnsCount: number }>()

function supabaseServiceCredentials(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, "")
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !key) return null
  return { url, key }
}

export function issueConversationToken(guestId: string, conversationId: string): string {
  const sig = createHmac("sha256", getGuestSigningSecret())
    .update(`${guestId}:${conversationId}`)
    .digest("base64url")
  return `${conversationId}.${sig}`
}

export function verifyConversationToken(guestId: string, token: string | null | undefined): string | null {
  if (!token || typeof token !== "string") return null
  const dot = token.indexOf(".")
  if (dot <= 0) return null
  const conversationId = token.slice(0, dot)
  const providedSig = token.slice(dot + 1)
  if (!UUID_REGEX.test(conversationId)) return null

  const expectedSig = createHmac("sha256", getGuestSigningSecret())
    .update(`${guestId}:${conversationId}`)
    .digest("base64url")
  const a = Buffer.from(providedSig)
  const b = Buffer.from(expectedSig)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  return conversationId
}

function consumeInMemory(
  guestId: string,
  conversationId: string,
  budgetDay: string,
  maxTurns: number,
  maxConversations: number,
): ConsumeGuestTurnResult {
  const key = `${guestId}:${conversationId}`
  const existing = memoryConversations.get(key)

  if (!existing) {
    let conversationsToday = 0
    for (const entry of memoryConversations.values()) {
      if (entry.guestId === guestId && entry.budgetDay === budgetDay) {
        conversationsToday += 1
      }
    }
    if (conversationsToday >= maxConversations) {
      return {
        ok: false,
        status: 429,
        error: "guest_max_conversations",
        message: `Alcanzaste el límite de ${maxConversations} conversaciones diarias sin cuenta. Crea una cuenta gratuita para continuar.`,
      }
    }
    memoryConversations.set(key, { guestId, budgetDay, turnsCount: 1 })
    return {
      ok: true,
      conversationId,
      conversationToken: issueConversationToken(guestId, conversationId),
      turnsUsed: 1,
      maxTurns,
    }
  }

  if (existing.turnsCount >= maxTurns) {
    return {
      ok: false,
      status: 429,
      error: "guest_limit",
      message: `Llegaste al límite de ${maxTurns} turnos por conversación sin cuenta. Crea una cuenta gratuita para seguir conversando y guardar tu historial.`,
    }
  }

  existing.turnsCount += 1
  return {
    ok: true,
    conversationId,
    conversationToken: issueConversationToken(guestId, conversationId),
    turnsUsed: existing.turnsCount,
    maxTurns,
  }
}

export async function consumeGuestConversationTurn({
  guestId,
  conversationToken,
  maxTurns,
  maxConversations,
}: {
  guestId: string
  conversationToken?: string | null
  maxTurns: number
  maxConversations: number
}): Promise<ConsumeGuestTurnResult> {
  const verifiedId = verifyConversationToken(guestId, conversationToken)
  const conversationId = verifiedId ?? randomUUID()
  const budgetDay = santiagoDay()
  const creds = supabaseServiceCredentials()
  const isProd = isProductionRuntime()

  if (!creds) {
    if (isProd) {
      return { ok: false, status: 503, error: "ai_unavailable", message: AI_UNAVAILABLE_MESSAGE }
    }
    return consumeInMemory(guestId, conversationId, budgetDay, maxTurns, maxConversations)
  }

  try {
    const res = await fetch(`${creds.url}/rest/v1/rpc/consume_miapoyo_guest_turn`, {
      method: "POST",
      headers: {
        apikey: creds.key,
        Authorization: `Bearer ${creds.key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        p_guest_id: guestId,
        p_conversation_id: conversationId,
        p_budget_day: budgetDay,
        p_max_turns: maxTurns,
        p_max_conversations: maxConversations,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    })

    if (!res.ok) {
      if (!isProd) {
        return consumeInMemory(guestId, conversationId, budgetDay, maxTurns, maxConversations)
      }
      return { ok: false, status: 503, error: "ai_unavailable", message: AI_UNAVAILABLE_MESSAGE }
    }

    const payload = (await res.json()) as RpcGuestTurnRow[] | RpcGuestTurnRow | null
    const row = Array.isArray(payload) ? payload[0] : payload
    if (!row) {
      if (!isProd) {
        return consumeInMemory(guestId, conversationId, budgetDay, maxTurns, maxConversations)
      }
      return { ok: false, status: 503, error: "ai_unavailable", message: AI_UNAVAILABLE_MESSAGE }
    }

    if (!row.allowed) {
      if (row.reason === "max_conversations") {
        return {
          ok: false,
          status: 429,
          error: "guest_max_conversations",
          message: `Alcanzaste el límite de ${maxConversations} conversaciones diarias sin cuenta. Crea una cuenta gratuita para continuar.`,
        }
      }
      return {
        ok: false,
        status: 429,
        error: "guest_limit",
        message: `Llegaste al límite de ${maxTurns} turnos por conversación sin cuenta. Crea una cuenta gratuita para seguir conversando y guardar tu historial.`,
      }
    }

    return {
      ok: true,
      conversationId,
      conversationToken: issueConversationToken(guestId, conversationId),
      turnsUsed: row.turns_used,
      maxTurns,
    }
  } catch {
    if (!isProd) {
      return consumeInMemory(guestId, conversationId, budgetDay, maxTurns, maxConversations)
    }
    return { ok: false, status: 503, error: "ai_unavailable", message: AI_UNAVAILABLE_MESSAGE }
  }
}
