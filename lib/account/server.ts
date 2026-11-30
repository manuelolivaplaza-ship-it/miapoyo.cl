import "server-only"

import type { SupabaseClient, User } from "@supabase/supabase-js"
import { z } from "zod"
import type { LocalProfile } from "@/lib/alerts/types"
import { supabaseServer } from "@/lib/supabase/server"

const field = z.string().trim().min(1).max(160).optional()
export const profileDetails = z.object({
  name: field, phone: field, region: field, cargo: field,
  experience: field, education: field, modality: field,
})

export function privateJson(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" } })
}

export function acceptsMutation(request: Request) {
  const configuredOrigin = process.env.MIAPOYO_AUTH_ORIGIN?.trim()
  const origin = request.headers.get("origin")
  return request.headers.get("sec-fetch-site") !== "cross-site" &&
    (!origin || origin === new URL(request.url).origin || origin === configuredOrigin)
}

export async function authenticatedAccount(request?: Request) {
  const supabase = await supabaseServer()
  if (!supabase) return { error: privateJson({ message: "Las cuentas aún no están habilitadas en este sitio." }, 503) } as const
  const { data: { user }, error } = await supabase.auth.getUser()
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
  return { supabase, user } as const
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
  const result = await supabase.from("miapoyo_profiles").select("details, updated_at").eq("user_id", user.id).maybeSingle()
  return { ...result, profile: accountProfile(user, result.data?.details, result.data?.updated_at) }
}
