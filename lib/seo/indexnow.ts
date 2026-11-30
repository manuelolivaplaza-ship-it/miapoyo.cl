// IndexNow: avisa a Bing y otros buscadores cuando una URL se publica o cambia.
// Sin dependencias de servidor: lo usan el script scripts/seo/indexnow.ts y el route handler de la clave.

export const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow"
/** Máximo de URLs por envío según el protocolo. */
export const INDEXNOW_BATCH = 10000

/** La clave son 8 a 128 caracteres: letras, números y guion. */
export const isValidIndexNowKey = (key: string | undefined): key is string => !!key && /^[A-Za-z0-9-]{8,128}$/.test(key)

export interface IndexNowPayload {
  host: string
  key: string
  keyLocation: string
  urlList: string[]
}

export function buildIndexNowPayload(siteUrl: string, key: string, urls: string[]): IndexNowPayload {
  const { host } = new URL(siteUrl)
  return { host, key, keyLocation: `${siteUrl}/${key}.txt`, urlList: urls.filter((u) => u.startsWith(siteUrl)) }
}

/** Envía en lotes. Devuelve el código HTTP de cada lote (200 o 202 = recibido). */
export async function submitIndexNow(payload: IndexNowPayload): Promise<number[]> {
  const statuses: number[] = []
  for (let i = 0; i < payload.urlList.length; i += INDEXNOW_BATCH) {
    const res = await fetch(INDEXNOW_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ ...payload, urlList: payload.urlList.slice(i, i + INDEXNOW_BATCH) }),
    })
    statuses.push(res.status)
  }
  return statuses
}
