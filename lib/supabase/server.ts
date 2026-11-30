import "server-only"

import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"

export const SESSION_COOKIE = "miapoyo-session"

function supabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  return url && key ? { url, key } : null
}

export function supabaseConfigured() {
  return supabaseConfig() !== null
}

export async function supabaseServer() {
  const config = supabaseConfig()
  if (!config) return null

  const jar = await cookies()
  return createServerClient(config.url, config.key, {
    cookieOptions: { name: SESSION_COOKIE, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" },
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (entries) => {
        for (const { name, value, options } of entries) jar.set(name, value, options)
      },
    },
  })
}

export async function clearSessionCookies() {
  const jar = await cookies()
  for (const { name } of jar.getAll()) {
    if (name === SESSION_COOKIE || name.startsWith(`${SESSION_COOKIE}.`) || name.startsWith(`${SESSION_COOKIE}-`)) {
      jar.delete(name)
    }
  }
}
