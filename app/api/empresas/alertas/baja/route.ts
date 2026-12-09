import { NextResponse } from "next/server"
import { verifyEmployerDigestUnsubscribe } from "@/lib/empresas/weekly-digest"

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token")?.trim() ?? ""
  const memberId = verifyEmployerDigestUnsubscribe(token)
  if (!memberId) {
    return new NextResponse("Enlace de baja inválido.", { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8" } })
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (url && key) {
    await fetch(`${url.replace(/\/+$/, "")}/rest/v1/miapoyo_employer_members?id=eq.${encodeURIComponent(memberId)}`, {
      method: "PATCH",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({ weekly_digest_enabled: false }),
      cache: "no-store",
    }).catch(() => undefined)
  }

  return new NextResponse(
    "<!doctype html><html lang='es-CL'><meta charset='utf-8'><body style='font-family:system-ui,sans-serif;max-width:34rem;margin:4rem auto;padding:0 1rem'><h1>Resumen semanal desactivado</h1><p>No recibirás más resúmenes semanales para empleadores. Puedes reactivarlo cuando quieras desde el panel de empresas.</p><p><a href='/empresas/panel'>Volver al panel</a></p></body></html>",
    { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } },
  )
}
