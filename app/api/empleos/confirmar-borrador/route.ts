import { z } from "zod"
import { acceptsMutation, privateJson } from "@/lib/account/server"
import { confirmInboundDraft, getInboundDraftByToken } from "@/lib/jobs/inbound-draft"

const confirmSchema = z.object({
  token: z.string().trim().min(8).max(200),
  title: z.string().trim().min(3).max(180).optional(),
  company: z.string().trim().min(2).max(160).optional(),
  comuna: z.string().trim().max(120).nullable().optional(),
  description: z.string().trim().min(20).max(5500).optional(),
})

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token")?.trim()
  if (!token) return privateJson({ ok: false, error: "Falta token." }, 400)
  const res = await getInboundDraftByToken(token)
  return privateJson(res, res.ok ? 200 : 400)
}

export async function POST(request: Request) {
  if (!acceptsMutation(request)) {
    return privateJson({ message: "Origen no permitido." }, 403)
  }
  const parsed = confirmSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return privateJson({ ok: false, message: "Revisa los campos del borrador." }, 400)
  }

  const res = await confirmInboundDraft(parsed.data.token, {
    ...(parsed.data.title ? { title: parsed.data.title } : {}),
    ...(parsed.data.company ? { company: parsed.data.company } : {}),
    ...(parsed.data.comuna !== undefined ? { comuna: parsed.data.comuna } : {}),
    ...(parsed.data.description ? { description: parsed.data.description } : {}),
  })
  return privateJson(res, res.ok ? 200 : 400)
}
