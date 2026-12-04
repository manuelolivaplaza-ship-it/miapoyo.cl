import crypto from "node:crypto"
import { revalidatePath, revalidateTag } from "next/cache"
import { clearCatalogCache } from "@/lib/jobs/catalog"

function timingSafeMatch(expected: string, provided: string): boolean {
  const expectedDigest = crypto.createHash("sha256").update(expected).digest()
  const providedDigest = crypto.createHash("sha256").update(provided).digest()
  return crypto.timingSafeEqual(expectedDigest, providedDigest)
}

function extractSecret(request: Request): string {
  const auth = request.headers.get("authorization")?.trim() ?? ""
  if (auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim()
  }
  return request.headers.get("x-revalidate-secret")?.trim() ?? ""
}

export async function POST(request: Request) {
  const secret = process.env.REVALIDATE_SECRET?.trim()
  if (!secret) {
    return Response.json({ error: "Revalidación no configurada." }, { status: 503 })
  }

  const provided = extractSecret(request)
  if (!provided || !timingSafeMatch(secret, provided)) {
    return Response.json({ error: "No autorizado." }, { status: 401 })
  }

  clearCatalogCache()
  revalidateTag("jobs-catalog", "max")
  revalidatePath("/empleos")

  return Response.json({ ok: true, revalidatedAt: new Date().toISOString() })
}
