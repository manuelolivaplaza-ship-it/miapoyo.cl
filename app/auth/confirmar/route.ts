import { connection, type NextRequest, NextResponse } from "next/server"
import { sanitizeNextPath } from "@/lib/platform/types"
import { supabaseServer } from "@/lib/supabase/server"

export async function GET(request: NextRequest) {
  await connection()
  const params = request.nextUrl.searchParams
  const rawSeguir = params.get("seguir")?.trim()
  const otpType = params.get("type") === "recovery" ? "recovery" : "email"
  const destination =
    rawSeguir === "/nueva-clave" || otpType === "recovery"
      ? "/nueva-clave"
      : sanitizeNextPath(rawSeguir)
  const code = params.get("code")
  const token = params.get("token_hash")
  const origin = process.env.MIAPOYO_AUTH_ORIGIN?.trim() || request.nextUrl.origin
  const supabase = await supabaseServer()
  if (supabase) {
    const result = token
      ? await supabase.auth.verifyOtp({ type: otpType, token_hash: token })
      : code && (await supabase.auth.exchangeCodeForSession(code))
    if (result && !result.error) {
      const response = NextResponse.redirect(new URL(destination, origin))
      response.headers.set("Cache-Control", "private, no-store")
      response.headers.set("Referrer-Policy", "no-referrer")
      return response
    }
  }
  const response = NextResponse.redirect(new URL("/ingresar?confirmacion=fallida", origin))
  response.headers.set("Cache-Control", "private, no-store")
  response.headers.set("Referrer-Policy", "no-referrer")
  return response
}
