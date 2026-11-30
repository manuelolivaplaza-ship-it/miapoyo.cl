import { isValidIndexNowKey } from "@/lib/seo/indexnow"

// Sirve la clave de IndexNow. next.config.ts reescribe /{INDEXNOW_KEY}.txt a esta ruta.
export function GET() {
  const key = process.env.INDEXNOW_KEY
  if (!isValidIndexNowKey(key)) return new Response("No encontrado", { status: 404 })
  return new Response(key, { headers: { "Content-Type": "text/plain; charset=utf-8" } })
}
