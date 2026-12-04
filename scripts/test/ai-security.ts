import assert from "node:assert/strict"
import { isGuestAiAvailable, requireGuestAiReady } from "../../lib/ai/budget"
import { computeCostUsd, hasValidAiPricing } from "../../lib/ai/config"
import { consumeGuestConversationTurn } from "../../lib/ai/guest-conversations"
import { hasGuestSigningSecret } from "../../lib/ai/guest-identity"
import { classifyOfferSource, isProgramBiGetOnBoardCoursesEnabled } from "../../lib/jobs/search-engine"

async function withEnv(overrides: Record<string, string | undefined>, fn: () => Promise<void> | void) {
  const prev = new Map<string, string | undefined>()
  for (const [k, v] of Object.entries(overrides)) {
    prev.set(k, process.env[k])
    if (v === undefined) delete process.env[k]
    else process.env[k] = v
  }
  try {
    await fn()
  } finally {
    for (const [k, v] of prev.entries()) {
      if (v === undefined) delete process.env[k]
      else process.env[k] = v
    }
  }
}

async function testMandatoryPricingInProduction() {
  await withEnv(
    {
      NODE_ENV: "production",
      VERCEL_ENV: "production",
      AI_API_KEY: "test-key",
      AI_MODEL: "test-model",
      AI_PRICE_INPUT_PER_MTOK_USD: "0",
      AI_PRICE_OUTPUT_PER_MTOK_USD: "0.5",
      GUEST_IDENTITY_SECRET: "a-very-long-test-secret-with-more-than-32-bytes",
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "service-role-test",
    },
    () => {
      assert.equal(hasValidAiPricing(), false, "Precio input=0 debe ser inválido")
      assert.equal(isGuestAiAvailable(), false, "En producción con precio 0, available debe ser false")
      const ready = requireGuestAiReady()
      assert.equal(ready.ok, false)
      if (!ready.ok) assert.equal(ready.status, 503)
    },
  )

  await withEnv(
    {
      NODE_ENV: "production",
      VERCEL_ENV: "production",
      AI_API_KEY: "test-key",
      AI_MODEL: "test-model",
      AI_PRICE_INPUT_PER_MTOK_USD: "0.3",
      AI_PRICE_OUTPUT_PER_MTOK_USD: "1.1",
      GUEST_IDENTITY_SECRET: undefined,
      SUPABASE_SERVICE_ROLE_KEY: undefined,
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
    },
    () => {
      assert.equal(hasGuestSigningSecret(), false, "Sin secreto ni service role no hay secreto de invitado")
      assert.equal(isGuestAiAvailable(), false, "En producción sin secreto, available debe ser false")
    },
  )

  await withEnv(
    {
      NODE_ENV: "production",
      VERCEL_ENV: "production",
      AI_API_KEY: "test-key",
      AI_MODEL: "test-model",
      AI_PRICE_INPUT_PER_MTOK_USD: "0.3",
      AI_PRICE_OUTPUT_PER_MTOK_USD: "1.1",
      GUEST_IDENTITY_SECRET: "a-very-long-test-secret-with-more-than-32-bytes",
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "service-role-test",
    },
    () => {
      assert.equal(hasValidAiPricing(), true)
      assert.equal(isGuestAiAvailable(), true)
      const usageCost = computeCostUsd({ promptTokens: 1000, completionTokens: 500 })
      assert.equal(usageCost.source, "usage")
      assert.ok(usageCost.costUsd > 0)

      const estCost = computeCostUsd({ inputChars: 300, outputChars: 150 })
      assert.equal(estCost.source, "estimate")
      assert.ok(estCost.costUsd > 0, "Estimación por caracteres nunca debe ser 0 cuando hay precios válidos")
    },
  )
}

async function testServerConversationTurnCap() {
  await withEnv(
    {
      NODE_ENV: "development",
      VERCEL_ENV: undefined,
      NEXT_PUBLIC_SUPABASE_URL: undefined,
      SUPABASE_SERVICE_ROLE_KEY: undefined,
      GUEST_IDENTITY_SECRET: "a-very-long-test-secret-with-more-than-32-bytes",
    },
    async () => {
      const guestId = "guest-test-turn-cap"
      const r1 = await consumeGuestConversationTurn({ guestId, maxTurns: 2, maxConversations: 5 })
      assert.equal(r1.ok, true)
      if (!r1.ok) return
      assert.equal(r1.turnsUsed, 1)

      // Incluso si el cliente reenvía un historial recortado, el token sigue apuntando a la misma conversación
      const r2 = await consumeGuestConversationTurn({
        guestId,
        conversationToken: r1.conversationToken,
        maxTurns: 2,
        maxConversations: 5,
      })
      assert.equal(r2.ok, true)
      if (!r2.ok) return
      assert.equal(r2.turnsUsed, 2)

      const r3 = await consumeGuestConversationTurn({
        guestId,
        conversationToken: r2.conversationToken,
        maxTurns: 2,
        maxConversations: 5,
      })
      assert.equal(r3.ok, false, "El 3er turno en servidor debe rechazarse con maxTurns=2")
      if (!r3.ok) assert.equal(r3.status, 429)
    },
  )
}

async function testProgramBiGetOnBoardSwitch() {
  await withEnv({ MIAPOYO_PROGRAMBI_GETONBOARD_COURSES: undefined }, () => {
    assert.equal(isProgramBiGetOnBoardCoursesEnabled(), false, "Bloque ProgramBI en Get on Board debe partir apagado")
  })
  await withEnv({ MIAPOYO_PROGRAMBI_GETONBOARD_COURSES: "on" }, () => {
    assert.equal(isProgramBiGetOnBoardCoursesEnabled(), true)
  })
  assert.equal(
    classifyOfferSource({
      id: "gob-123",
      company: "Cumplo",
      source: { id: "gob-api", name: "API externa", terms: "https://www.getonbrd.com/about/tos", aggregates: true },
      url: "https://www.getonbrd.com/jobs/demo",
    }),
    "getonboard",
  )
}

async function main() {
  await testMandatoryPricingInProduction()
  await testServerConversationTurnCap()
  await testProgramBiGetOnBoardSwitch()
  console.log("ai-security.ts: todas las pruebas pasaron.")
}

void main()
