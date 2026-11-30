import { NextResponse, type NextRequest } from "next/server"
import removed from "@/data/config/removed-urls.json"

// 410 Gone para URLs retiradas a propósito (data/config/removed-urls.json: lista de rutas exactas).
// Next no tiene convención de página 410; el proxy responde con un HTML corto con enlaces útiles.
const REMOVED = new Set(removed as string[])

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  if (pathname === "/asistente" && request.nextUrl.searchParams.has("chat")) {
    const res = NextResponse.next()
    res.headers.set("X-Robots-Tag", "noindex, nofollow")
    return res
  }
  // Listados filtrados de /empleos (P6): noindex, follow; el canonical de la página apunta al hub.
  if (pathname === "/empleos" && search) {
    const res = NextResponse.next()
    res.headers.set("X-Robots-Tag", "noindex, follow")
    return res
  }
  if (!REMOVED.has(pathname)) return NextResponse.next()
  return new NextResponse(
    `<!doctype html><html lang="es-CL"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Esta página ya no existe · MiApoyo</title></head><body style="font:16px/1.5 system-ui,sans-serif;max-width:40rem;margin:4rem auto;padding:0 1rem"><h1>Esta página ya no existe</h1><p>La retiramos a propósito. Puedes seguir por aquí:</p><ul><li><a href="/">Inicio</a></li><li><a href="/sueldos">Sueldos por cargo</a></li><li><a href="/guias">Guías</a></li><li><a href="/indice">Índice MiApoyo</a></li></ul></body></html>`,
    { status: 410, headers: { "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex" } },
  )
}

export const config = {
  // Solo rutas de página: excluye internos de Next y archivos estáticos.
  // Ojo: el punto va escapado dos veces («\\.») porque es un string de JS.
  matcher: ["/((?!_next/|api/|.*\\.[a-zA-Z0-9]+$).*)"],
}
