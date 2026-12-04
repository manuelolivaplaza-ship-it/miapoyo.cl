import "server-only"
import type { User } from "@supabase/supabase-js"
import { authenticatedAccount } from "./server"

function getAdminEmails(): Set<string> {
  const raw = process.env.MIAPOYO_ADMIN_EMAILS?.trim() ?? ""
  if (!raw) return new Set()
  return new Set(
    raw
      .split(",")
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean),
  )
}

export function isAdminUser(user: Pick<User, "email" | "app_metadata"> | null | undefined): boolean {
  if (!user) return false
  if (user.app_metadata?.role === "admin") return true
  const email = user.email?.trim().toLowerCase()
  if (!email) return false
  return getAdminEmails().has(email)
}

export async function requireAdmin(request?: Request) {
  const auth = await authenticatedAccount(request)
  if (auth.error) {
    return { ok: false as const, status: auth.error.status as 401 | 409 | 503, user: null, supabase: null }
  }
  if (!isAdminUser(auth.user)) {
    return { ok: false as const, status: 403 as const, user: null, supabase: null }
  }
  return { ok: true as const, user: auth.user, supabase: auth.supabase }
}
