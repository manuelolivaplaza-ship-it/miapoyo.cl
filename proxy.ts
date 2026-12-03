import { NextResponse, type NextRequest } from "next/server"
import removed from "@/data/config/removed-urls.json"

const REMOVED = new Set(removed as string[])

const LEGACY_APP_REDIRECTS: Record<string, string> = {
  "/panel": "/app",
  "/empleos/mis-ofertas": "/app/empleos",
  "/empleos/avisos": "/app/empleos",
  "/cv/crear/editor": "/app/cv/editor",
}

function hasSessionCookie(request: NextRequest) {
  const supabaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()),
  )
  const cookies = request.cookies.getAll()
  if (!supabaseConfigured) {
    if (process.env.NODE_ENV === "development") {
      return cookies.some((c) => c.name === "miapoyo-dev-session")
    }
    return false
  }
  return cookies.some(
    (c) =>
      c.name === "miapoyo-session" ||
      c.name.startsWith("miapoyo-session.") ||
      c.name.startsWith("miapoyo-session-") ||
      (c.name.startsWith("sb-") && c.name.includes("auth-token")),
  )
}

function withPreviewHeaders(res: NextResponse, isPreview: boolean) {
  if (isPreview && !res.headers.has("X-Robots-Tag")) {
    res.headers.set("X-Robots-Tag", "noindex, follow")
  }
  return res
}

function isGuestAllowedAppPath(pathname: string) {
  return (
    pathname === "/app/cv" ||
    pathname === "/app/cv/editor" ||
    pathname === "/app/asistente" ||
    pathname === "/app/empleos"
  )
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  const host = (request.headers.get("host") || request.nextUrl.hostname || "").split(":")[0].toLowerCase()

  if (host === "miapoyo-cl.vercel.app" && process.env.MIAPOYO_INDEXING === "on") {
    return NextResponse.redirect(new URL(`${pathname}${search}`, "https://miapoyo.cl"), 301)
  }

  const isPreview = host.endsWith(".vercel.app")

  const legacyTarget = LEGACY_APP_REDIRECTS[pathname]
  if (legacyTarget) {
    const dest = new URL(legacyTarget, request.url)
    if (search && !dest.search) dest.search = search
    const res = NextResponse.redirect(dest, 307)
    res.headers.set("X-Robots-Tag", "noindex, nofollow")
    return res
  }

  if (pathname === "/app" || pathname.startsWith("/app/")) {
    const requiresAuth = pathname === "/app" || pathname === "/app/perfil" || pathname.startsWith("/app/perfil/")
    if ((requiresAuth || !isGuestAllowedAppPath(pathname)) && !hasSessionCookie(request)) {
      const loginUrl = new URL("/ingresar", request.url)
      loginUrl.searchParams.set("seguir", `${pathname}${search}`)
      const res = NextResponse.redirect(loginUrl, 307)
      res.headers.set("Cache-Control", "private, no-store")
      res.headers.set("X-Robots-Tag", "noindex, nofollow")
      return res
    }
    const res = NextResponse.next()
    res.headers.set("X-Robots-Tag", "noindex, nofollow")
    res.headers.set("Cache-Control", "private, no-store")
    return res
  }

  if (pathname === "/empleos" && search) {
    const res = NextResponse.next()
    res.headers.set("X-Robots-Tag", "noindex, follow")
    return res
  }
  if (!REMOVED.has(pathname)) return withPreviewHeaders(NextResponse.next(), isPreview)
  return new NextResponse(
    `<!doctype html><html lang="es-CL"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Esta página ya no existe · MiApoyo</title></head><body style="font:16px/1.5 system-ui,sans-serif;max-width:40rem;margin:4rem auto;padding:0 1rem"><h1>Esta página ya no existe</h1><p>La retiramos a propósito. Puedes seguir por aquí:</p><ul><li><a href="/">Inicio</a></li><li><a href="/sueldos">Sueldos por cargo</a></li><li><a href="/guias">Guías</a></li><li><a href="/indice">Índice MiApoyo</a></li></ul></body></html>`,
    { status: 410, headers: { "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex" } },
  )
}

export const config = {
  matcher: ["/((?!_next/|api/|.*\\.[a-zA-Z0-9]+$).*)"],
}
