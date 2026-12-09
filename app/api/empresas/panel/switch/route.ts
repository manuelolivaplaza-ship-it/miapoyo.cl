import { cookies } from "next/headers"
import { z } from "zod"
import { acceptsMutation, privateJson } from "@/lib/account/server"
import { getEmployerSession, resolveEmployerContext } from "@/lib/empresas/store"
import { EMPLOYER_SESSION_COOKIE, signEmployerSessionToken } from "@/lib/jobs/ats-connections"

const switchSchema = z.object({
  employerId: z.string().uuid(),
})

export async function POST(request: Request) {
  if (!acceptsMutation(request)) return privateJson({ message: "Origen no permitido." }, 403)
  const session = await getEmployerSession()
  if (!session) return privateJson({ message: "Sesión requerida." }, 401)

  const parsed = switchSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return privateJson({ message: "Empresa inválida." }, 400)

  const ctx = await resolveEmployerContext(session, parsed.data.employerId)
  const target = ctx.companies.find((c) => c.employer.id === parsed.data.employerId)
  if (!target) {
    return privateJson({ message: "No perteneces a esa empresa." }, 403)
  }

  const nextToken = signEmployerSessionToken({
    email: session.email,
    companySlug: target.employer.slug,
    employerId: target.employer.id,
  })
  const jar = await cookies()
  jar.set(EMPLOYER_SESSION_COOKIE, nextToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 7 * 86_400,
  })

  return privateJson({
    ok: true,
    employer: target.employer,
    role: target.role,
  })
}
