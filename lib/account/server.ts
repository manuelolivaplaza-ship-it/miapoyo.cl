import "server-only"

import type { SupabaseClient, User } from "@supabase/supabase-js"
import { z } from "zod"
import type { LocalProfile } from "@/lib/alerts/types"
import {
  profileEducationEntrySchema,
  profileWorkEntrySchema,
  radarPreferencesSchema,
} from "@/lib/platform/types"
import { supabaseServer } from "@/lib/supabase/server"
import { getDevSessionUser, isLocalDevAuthEnabled, type DevUserRecord } from "./dev-store"

const optionalText = (max: number) => z.string().trim().max(max).optional()

export const profileDetails = z.object({
  name: optionalText(160),
  phone: optionalText(60),
  region: optionalText(80),
  linkedinUrl: optionalText(240),
  cargo: optionalText(160),
  headline: optionalText(160),
  experience: optionalText(80),
  education: optionalText(80),
  modality: optionalText(80),
  summary: optionalText(900),
  workHistory: z.array(profileWorkEntrySchema).max(12).optional(),
  educationHistory: z.array(profileEducationEntrySchema).max(10).optional(),
  radar: radarPreferencesSchema.optional(),
  onboardingCompleted: z.boolean().optional(),
})

export function privateJson(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" } })
}

export function acceptsMutation(request: Request) {
  const configuredOrigin = process.env.MIAPOYO_AUTH_ORIGIN?.trim()
  const origin = request.headers.get("origin")
  return (
    request.headers.get("sec-fetch-site") !== "cross-site" &&
    (!origin || origin === new URL(request.url).origin || origin === configuredOrigin)
  )
}

function createNoopSupabaseShim(): SupabaseClient {
  const emptyError = { message: "dev-local-mode", code: "DEV_LOCAL" }
  const chain = (): Record<string, unknown> => ({
    select: () => chain(),
    eq: () => chain(),
    gt: () => chain(),
    order: () => chain(),
    limit: () => Promise.resolve({ data: null, error: emptyError }),
    range: () => Promise.resolve({ data: [], error: null }),
    maybeSingle: () => Promise.resolve({ data: null, error: emptyError }),
    single: () => Promise.resolve({ data: null, error: emptyError }),
    insert: () => chain(),
    update: () => chain(),
    upsert: () => chain(),
    delete: () => chain(),
  })
  return {
    from: () => chain(),
    rpc: () => ({ single: () => Promise.resolve({ data: null, error: emptyError }) }),
    auth: { signOut: () => Promise.resolve({ error: null }) },
  } as unknown as SupabaseClient
}

export function devRecordToProfile(devUser: DevUserRecord): LocalProfile {
  return {
    ...profileDetails.safeParse(devUser.details ?? {}).data,
    id: devUser.id,
    email: devUser.email,
    createdAt: devUser.createdAt,
    updatedAt: devUser.updatedAt,
  }
}

export async function authenticatedAccount(request?: Request) {
  const supabase = await supabaseServer()
  if (!supabase) {
    if (isLocalDevAuthEnabled()) {
      const devUser = await getDevSessionUser()
      if (!devUser) {
        return { error: privateJson({ message: "Ingresa a tu cuenta para continuar." }, 401) } as const
      }
      const expected = request?.headers.get("x-miapoyo-account")
      if (expected && expected !== devUser.id) {
        return { error: privateJson({ message: "La cuenta cambió en este navegador. Vuelve a intentarlo." }, 409) } as const
      }
      const fakeUser = {
        id: devUser.id,
        email: devUser.email,
        created_at: devUser.createdAt,
      } as User
      return { supabase: createNoopSupabaseShim(), user: fakeUser, devUser } as const
    }
    return { error: privateJson({ message: "Las cuentas aún no están habilitadas en este sitio." }, 503) } as const
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()
  if (!user?.email) {
    const unavailable = error && (error.status === 0 || (error.status ?? 0) >= 500)
    return {
      error: unavailable
        ? privateJson({ message: "El servicio de cuentas no está disponible. Intenta de nuevo." }, 503)
        : privateJson({ message: "Ingresa a tu cuenta para continuar." }, 401),
    } as const
  }
  const expected = request?.headers.get("x-miapoyo-account")
  if (expected && expected !== user.id) {
    return { error: privateJson({ message: "La cuenta cambió en este navegador. Vuelve a intentarlo." }, 409) } as const
  }
  return { supabase, user, devUser: undefined } as const
}

export function accountProfile(user: User, details?: unknown, updatedAt?: string): LocalProfile {
  return {
    ...profileDetails.safeParse(details ?? {}).data,
    id: user.id,
    email: user.email,
    createdAt: user.created_at,
    updatedAt,
  }
}

export async function fetchAccountProfile(supabase: SupabaseClient, user: User) {
  if (isLocalDevAuthEnabled()) {
    const devUser = await getDevSessionUser()
    if (devUser && devUser.id === user.id) {
      return { data: { details: devUser.details, updated_at: devUser.updatedAt }, error: null, profile: devRecordToProfile(devUser) }
    }
  }
  const result = await supabase.from("miapoyo_profiles").select("details, updated_at").eq("user_id", user.id).maybeSingle()
  return { ...result, profile: accountProfile(user, result.data?.details, result.data?.updated_at) }
}
