const DEFAULT_SUPABASE_HOST = "mubmuglserjblaezekva.supabase.co"

export const COMPANY_AVATAR_COLORS = [
  "#e6f4fe",
  "#fff0e3",
  "#f3e8ff",
  "#e3f8f0",
  "#ffe8ee",
  "#eef0f3",
] as const

export const COMPANY_AVATAR_INK = [
  "#0c6aa8",
  "#a4560a",
  "#6d28d9",
  "#0b7a57",
  "#b4233a",
  "#3f4650",
] as const

export function companyAvatarPalette(name: string): { bg: string; ink: string } {
  const clean = name.trim() || "Empresa"
  let h = 0
  for (const ch of clean) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const i = h % COMPANY_AVATAR_COLORS.length
  return { bg: COMPANY_AVATAR_COLORS[i], ink: COMPANY_AVATAR_INK[i] }
}

export function companyInitials(name: string): string {
  const clean = name.trim()
  if (!clean) return "EM"
  const parts = clean.split(/\s+/).filter(Boolean)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase() || "EM"
}

export function getAllowedSupabaseHost(): string {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  if (raw) {
    try {
      return new URL(raw).hostname.toLowerCase()
    } catch {
      // fallback al host del proyecto
    }
  }
  return DEFAULT_SUPABASE_HOST
}

/**
 * Valida que una URL de logo pertenezca exclusivamente al propio sitio (/company-logos/*.webp)
 * o al bucket público `company-logos` del Supabase Storage del proyecto.
 * Rechaza cualquier otro origen para evitar hotlinking.
 */
export function isOwnLogoUrl(url: string | null | undefined): url is string {
  if (typeof url !== "string") return false
  const trimmed = url.trim()
  if (!trimmed || trimmed.length > 400) return false
  if (trimmed.includes("..") || trimmed.includes("\\")) return false

  if (trimmed.startsWith("/company-logos/")) {
    return !trimmed.startsWith("//") && /^\/company-logos\/[a-z0-9/_-]+\.webp(?:\?v=[a-z0-9_-]+)?$/i.test(trimmed)
  }

  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== "https:") return false
    if (parsed.username || parsed.password || parsed.port) return false
    if (parsed.hostname.toLowerCase() !== getAllowedSupabaseHost()) return false
    return /^\/storage\/v1\/object\/public\/company-logos\/[a-z0-9/_-]+\.webp$/i.test(parsed.pathname)
  } catch {
    return false
  }
}

export function toAbsoluteLogoUrl(url: string | null | undefined, siteUrl: string): string | null {
  if (!isOwnLogoUrl(url)) return null
  if (url.startsWith("/")) {
    return `${siteUrl.replace(/\/+$/, "")}${url}`
  }
  return url
}
