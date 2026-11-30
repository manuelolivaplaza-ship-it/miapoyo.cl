/**
 * Envía a IndexNow las URLs indexables del sitio (o una lista dada).
 *
 *   npm run seo:indexnow                      -> todas las de allIndexableUrls()
 *   npm run seo:indexnow -- /indice/2026-11   -> solo esas rutas (o URLs completas)
 *
 * Se niega a correr sin MIAPOYO_INDEXING=on y sin INDEXNOW_KEY. Ejecutar solo después de publicar.
 */
import { allIndexableUrls } from "../../lib/sitemaps"
import { buildIndexNowPayload, isValidIndexNowKey, submitIndexNow } from "../../lib/seo/indexnow"
import { siteConfig } from "../../lib/site"

async function main() {
  if (process.env.MIAPOYO_INDEXING !== "on") {
    console.error("MIAPOYO_INDEXING no está en «on». El sitio no está abierto a indexación: no se envía nada.")
    process.exit(1)
  }
  const key = process.env.INDEXNOW_KEY
  if (!isValidIndexNowKey(key)) {
    console.error("Falta INDEXNOW_KEY (8 a 128 caracteres: letras, números y guion).")
    process.exit(1)
  }

  const args = process.argv.slice(2)
  const urls = args.length
    ? args.map((a) => (a.startsWith("http") ? a : `${siteConfig.url}${a}`))
    : allIndexableUrls().map((u) => `${siteConfig.url}${u.path === "/" ? "" : u.path}`)

  const payload = buildIndexNowPayload(siteConfig.url, key, urls)
  console.log(`Enviando ${payload.urlList.length} URLs de ${payload.host} a IndexNow...`)
  const statuses = await submitIndexNow(payload)
  console.log("Respuestas HTTP:", statuses.join(", "))
  if (statuses.some((s) => s !== 200 && s !== 202)) process.exit(1)
}

main()
