import { z } from "zod"
import { acceptsMutation, privateJson } from "@/lib/account/server"

const clickSchema = z.object({
  portal: z.string().trim().min(1).max(40),
  cargo: z.string().trim().max(120).optional(),
  ciudad: z.string().trim().max(120).optional(),
  pagina: z.string().trim().max(200).optional(),
})

export async function POST(request: Request) {
  if (!acceptsMutation(request)) {
    return privateJson({ message: "Origen no permitido." }, 403)
  }

  const parsed = clickSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return privateJson({ ok: false }, 400)
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (supabaseUrl && serviceKey) {
    const monthKey = new Date().toISOString().slice(0, 7)
    try {
      await fetch(`${supabaseUrl.replace(/\/+$/, "")}/rest/v1/rpc/increment_miapoyo_portal_click`, {
        method: "POST",
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          p_month: monthKey,
          p_portal: parsed.data.portal,
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(2000),
      })
    } catch {
      // No bloquear navegación por telemetría
    }
  }

  return privateJson({ ok: true })
}
