import { createHash } from "node:crypto"
import { createClient } from "@supabase/supabase-js"
import { connection } from "next/server"
import { verifyAlertUnsubscribe } from "@/lib/alerts/email"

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
  <title>${title} | MiApoyo</title>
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
    <a href="/alertas">Volver a alertas</a>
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

async function processUnsubscribe(request: Request) {
  await connection()
  const url = new URL(request.url)
  const token = url.searchParams.get("token")?.trim() ?? ""
  const id = url.searchParams.get("id")?.trim() ?? ""
  const sig = url.searchParams.get("sig")?.trim() ?? ""

  const admin = getAdminClient()
  if (!admin) {
    return { ok: false as const, status: 503, message: "Servicio no disponible." }
  }

  const now = new Date().toISOString()

  if (token.length >= 16) {
    const hash = sha256Hex(token)
    const { data, error } = await admin
      .from("miapoyo_email_alerts")
      .update({ unsubscribed_at: now })
      .eq("unsubscribe_token_hash", hash)
      .select("id")

    if (error || !data?.length) {
      return { ok: false as const, status: 404, message: "No encontramos una alerta activa para ese enlace." }
    }
    return { ok: true as const, id: data[0].id }
  }

  if (id && sig && verifyAlertUnsubscribe(id, sig)) {
    const { data, error } = await admin
      .from("miapoyo_email_alerts")
      .update({ unsubscribed_at: now })
      .eq("id", id)
      .select("id")

    if (error || !data?.length) {
      return { ok: false as const, status: 404, message: "No encontramos esa alerta." }
    }
    return { ok: true as const, id: data[0].id }
  }

  return { ok: false as const, status: 400, message: "Enlace de baja invalido." }
}

export async function GET(request: Request) {
  const wantsJson = request.headers.get("accept")?.includes("application/json") ?? false
  const result = await processUnsubscribe(request)
  if (!result.ok) {
    if (wantsJson) return Response.json({ ok: false, message: result.message }, { status: result.status })
    return renderHtml("No pudimos procesar la baja", result.message, result.status)
  }
  if (wantsJson) return Response.json({ ok: true, id: result.id, unsubscribed: true })
  return renderHtml(
    "Alerta dada de baja",
    "Listo. Ya no volveras a recibir correos de esta alerta en MiApoyo.cl.",
  )
}

export async function POST(request: Request) {
  const result = await processUnsubscribe(request)
  if (!result.ok) {
    return Response.json({ ok: false, message: result.message }, { status: result.status })
  }
  return Response.json({ ok: true, id: result.id, unsubscribed: true })
}
