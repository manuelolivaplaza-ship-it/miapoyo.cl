import { type NextRequest, NextResponse } from "next/server"
import { googleAuthEnabled } from "@/lib/account/google"
import { acceptsMutation } from "@/lib/account/server"
import { supabaseServer } from "@/lib/supabase/server"

function redirectTo(url: URL | string) {
  return NextResponse.redirect(url, {
    status: 303,
    headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  })
}

function authPage(mode: FormDataEntryValue | null | undefined) {
  return mode === "registro" ? "registro" : "ingresar"
}

function googleFailure(origin: string, mode: ReturnType<typeof authPage>, reason: "no-disponible" | "interrumpido") {
  const url = new URL(`/${mode}`, origin)
  url.searchParams.set("google", reason)
  return redirectTo(url)
}

export async function POST(request: NextRequest) {
  if (!acceptsMutation(request)) return new Response(null, { status: 403, headers: { "Cache-Control": "private, no-store" } })

  const mode = authPage((await request.formData().catch(() => null))?.get("modo"))
  const origin = process.env.MIAPOYO_AUTH_ORIGIN?.trim() || request.nextUrl.origin
  if (!googleAuthEnabled()) return googleFailure(origin, mode, "no-disponible")

  const callback = new URL("/auth/google", origin)
  callback.searchParams.set("modo", mode)
  try {
    const supabase = await supabaseServer()
    const result = await supabase?.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callback.toString(), skipBrowserRedirect: true },
    })
    if (result?.data.url && !result.error) return redirectTo(result.data.url)
  } catch {
    return googleFailure(origin, mode, "no-disponible")
  }

  return googleFailure(origin, mode, "no-disponible")
}

export async function GET(request: NextRequest) {
  const origin = process.env.MIAPOYO_AUTH_ORIGIN?.trim() || request.nextUrl.origin
  const mode = authPage(request.nextUrl.searchParams.get("modo"))
  if (!googleAuthEnabled()) return googleFailure(origin, mode, "no-disponible")

  const code = request.nextUrl.searchParams.get("code")
  if (!code || request.nextUrl.searchParams.has("error")) return googleFailure(origin, mode, "interrumpido")

  try {
    const supabase = await supabaseServer()
    const result = await supabase?.auth.exchangeCodeForSession(code)
    if (result?.data.session && !result.error) return redirectTo(new URL("/panel", origin))
  } catch {
    return googleFailure(origin, mode, "no-disponible")
  }

  return googleFailure(origin, mode, "interrumpido")
}
