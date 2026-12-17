import { NextResponse } from "next/server"

const SLUG_RE = /^[a-z0-9-]+$/

export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params
  if (!slug || !SLUG_RE.test(slug)) {
    return NextResponse.json({ message: "Empresa no encontrada." }, { status: 404 })
  }
  return NextResponse.redirect(new URL(`/empresas/${slug}`, request.url), 307)
}
