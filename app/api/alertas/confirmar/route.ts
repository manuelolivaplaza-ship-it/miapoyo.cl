import { createHash } from "node:crypto"
import { createClient } from "@supabase/supabase-js"
import { connection } from "next/server"

function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex")
}

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !key) return null
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

function renderHtml(title: string, body: string, status = 200) {
  const html = `<!doctype html>
<html lang="es-CL">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex" />
  <title>${title} · MiApoyo</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #fafaf9; color: #121210; margin: 0; padding: 32px 16px; }
    main { max-width: 520px; margin: 40px auto; background: #ffffff; border: 1px solid #e4e4e7; border-radius: 16px; padding: 28px; }
    h1 { font-size: 22px; margin: 0 0 12px; }
    p { font-size: 15px; line-height: 1.6; color: #3f3f46; margin: 0 0 20px; }
    a { display: inline-block; background: #121210; color: #ffffff; text-decoration: none; padding: 10px 18px; border-radius: 9999px; font-size: 14px; font-weight: 600; }
  </style>
</head>
<body>
  <main>
    <h1>${title}</h1>
    <p>${body}</p>
    <a href="/alertas">Ir a mis alertas</a>
  </main>
</body>
</html>`
  return new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  })
}

export async function GET(request: Request) {
  await connection()
  const wantsJson = request.headers.get("accept")?.includes("application/json") ?? false
  const token = new URL(request.url).searchParams.get("token")?.trim() ?? ""

  if (!token || token.length < 16) {
    if (wantsJson) return Response.json({ ok: false, message: "Enlace invalido." }, { status: 400 })
    return renderHtml("Enlace invalido", "El enlace de confirmacion no es valido o esta incompleto.", 400)
  }

  const admin = getAdminClient()
  if (!admin) {
    if (wantsJson) return Response.json({ ok: false, message: "Servicio no disponible." }, { status: 503 })
    return renderHtml("Servicio no disponible", "No pudimos validar tu alerta en este momento.", 503)
  }

  const tokenHash = sha256Hex(token)
  const { data: alert, error } = await admin
    .from("miapoyo_email_alerts")
    .select("id, confirmed_at, unsubscribed_at")
    .eq("verify_token_hash", tokenHash)
    .maybeSingle()

  if (error || !alert || alert.confirmed_at || alert.unsubscribed_at) {
    if (wantsJson) {
      return Response.json(
        { ok: false, message: "Este enlace ya fue usado o expiro." },
        { status: 404 },
      )
    }
    return renderHtml(
      "Enlace ya utilizado o vencido",
      "Esta alerta ya fue confirmada anteriormente, fue dada de baja o el enlace ya no es valido.",
      404,
    )
  }

  const { error: updateError } = await admin
    .from("miapoyo_email_alerts")
    .update({
      confirmed_at: new Date().toISOString(),
      verify_token_hash: null,
    })
    .eq("id", alert.id)
    .eq("verify_token_hash", tokenHash)

  if (updateError) {
    if (wantsJson) return Response.json({ ok: false, message: "Error al confirmar." }, { status: 500 })
    return renderHtml("No pudimos confirmar", "Ocurrio un error al confirmar tu alerta. Intenta de nuevo.", 500)
  }

  if (wantsJson) {
    return Response.json({ ok: true, id: alert.id, confirmed: true })
  }

  return renderHtml(
    "Alerta confirmada",
    "Tu correo quedo confirmado. Te avisaremos solo cuando aparezcan ofertas con alta compatibilidad y podras darte de baja en un clic.",
  )
}
