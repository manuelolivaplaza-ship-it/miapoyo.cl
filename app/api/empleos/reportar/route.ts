import { createHash } from "node:crypto"
import { z } from "zod"
import { acceptsMutation, privateJson } from "@/lib/account/server"
import { clientIp, consumePersistent } from "@/lib/ai/rate-limit"
import { offerIdPattern } from "@/lib/jobs/catalog-model"

const reportSchema = z.object({
  offerId: z.string().regex(offerIdPattern, "Identificador de aviso inválido."),
  reason: z.enum(["estafa", "sueldo-falso", "cerrado", "discriminacion", "otro"]),
  details: z.string().trim().max(600).optional().default(""),
})

export async function POST(request: Request) {
  if (!acceptsMutation(request)) {
    return privateJson({ message: "Solicitud no permitida." }, 403)
  }

  const ip = clientIp(request)
  const limit = await consumePersistent("offerReport", ip)
  if (!limit.ok) {
    return privateJson({ message: limit.message }, 429)
  }

  const parsed = reportSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return privateJson({ message: "Revisa los datos del reporte." }, 400)
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()

  if (!supabaseUrl || !key) {
    return privateJson({ message: "El sistema de reportes no está disponible en este entorno." }, 503)
  }

  const ipHash = createHash("sha256").update(ip).digest("hex").slice(0, 32)

  try {
    const res = await fetch(`${supabaseUrl.replace(/\/+$/, "")}/rest/v1/miapoyo_offer_reports`, {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        offer_id: parsed.data.offerId,
        reason: parsed.data.reason,
        details: parsed.data.details || null,
        reporter_ip_hash: ipHash,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    })

    if (!res.ok) {
      return privateJson({ message: "No pudimos registrar tu reporte. Intenta de nuevo." }, 502)
    }

    return privateJson({
      ok: true,
      message: "Gracias por reportar este aviso. Nuestro equipo lo revisará a la brevedad.",
    })
  } catch {
    return privateJson({ message: "Error de conexión al enviar el reporte." }, 502)
  }
}
