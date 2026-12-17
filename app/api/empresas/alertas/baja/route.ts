import { NextResponse } from "next/server"
import { verifyEmployerDigestUnsubscribe } from "@/lib/empresas/weekly-digest"

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const token = params.get("token")?.trim() ?? ""
  const tipo = params.get("tipo")?.trim() ?? ""
  const memberId = verifyEmployerDigestUnsubscribe(token)
  if (!memberId) {
    return new NextResponse("Enlace de baja inválido.", { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8" } })
  }

  const patchField =
    tipo === "inmediata"
      ? { instant_application_email: false }
      : tipo === "diaria"
        ? { daily_applications_digest: false }
        : { weekly_digest_enabled: false }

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
      body: JSON.stringify(patchField),
      cache: "no-store",
    }).catch(() => undefined)
  }

  const title =
    tipo === "inmediata"
      ? "Notificaciones inmediatas desactivadas"
      : tipo === "diaria"
        ? "Resumen diario desactivado"
        : "Resumen semanal desactivado"
  const bodyText =
    tipo === "inmediata"
      ? "No recibirás correos inmediatos por cada nueva postulación. Puedes reactivarlo cuando quieras desde el panel de empresas."
      : tipo === "diaria"
        ? "No recibirás más resúmenes diarios de postulaciones. Puedes reactivarlo cuando quieras desde el panel de empresas."
        : "No recibirás más resúmenes semanales para empleadores. Puedes reactivarlo cuando quieras desde el panel de empresas."

  return new NextResponse(
    `<!doctype html><html lang='es-CL'><meta charset='utf-8'><body style='font-family:system-ui,sans-serif;max-width:34rem;margin:4rem auto;padding:0 1rem'><h1>${title}</h1><p>${bodyText}</p><p><a href='/empresas/panel'>Volver al panel</a></p></body></html>`,
    { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } },
  )
}
