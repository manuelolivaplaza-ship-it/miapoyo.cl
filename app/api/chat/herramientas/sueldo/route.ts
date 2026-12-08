import { z } from "zod"
import { acceptsMutation, authenticatedAccount, privateJson } from "@/lib/account/server"
import { salaryCheckMarkdown, salaryRangeFor } from "@/lib/ai/chat-herramientas"

// Compara una oferta de sueldo con el rango del INE para el cargo y la región. Sin IA: solo datos.

const body = z.object({
  cargo: z.string().trim().min(1).max(90),
  region: z.string().trim().max(60).default("nacional"),
  monto: z.number().int().min(50_000).max(50_000_000),
})

function reply(value: unknown, status = 200) {
  return Response.json(value, { status, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } })
}

export async function POST(request: Request) {
  if (!acceptsMutation(request)) return privateJson({ message: "Solicitud no permitida." }, 403)
  const auth = await authenticatedAccount(request)
  if (auth.error) return reply({ message: "Crea una cuenta gratuita para comparar ofertas." }, 401)
  const parsed = body.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return reply({ message: "Revisa el cargo y que el monto sea un sueldo líquido mensual." }, 400)

  const rango = salaryRangeFor(parsed.data.cargo, parsed.data.region)
  if (!rango) {
    return reply({ message: "MiApoyo no tiene un sueldo publicable del INE para ese cargo y región. Prueba con el dato nacional." }, 404)
  }
  const data = { monto: parsed.data.monto, rango }
  return reply({ card: { kind: "sueldo", data }, content: salaryCheckMarkdown(data) })
}
