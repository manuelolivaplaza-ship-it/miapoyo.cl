// Cloudflare Turnstile invisible en el navegador. Solo actúa si existe NEXT_PUBLIC_TURNSTILE_SITE_KEY.
// TODO: sin la clave no hay desafío anti bots; el servidor tampoco lo exige (ver lib/ai/turnstile.ts).

interface TurnstileApi {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string
  execute: (id: string) => void
  reset: (id: string) => void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
export const turnstileSiteKey = SITE_KEY || null

function loadScript() {
  return new Promise<void>((resolve, reject) => {
    if (window.turnstile) return resolve()
    const s = document.createElement("script")
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => reject(new Error("turnstile"))
    document.head.appendChild(s)
  })
}

/** Devuelve un token nuevo, o null si Turnstile no está configurado. */
export async function getTurnstileToken(container: HTMLElement): Promise<string | null> {
  if (!SITE_KEY) return null
  await loadScript()
  return new Promise<string>((resolve, reject) => {
    const api = window.turnstile
    if (!api) return reject(new Error("turnstile"))
    container.innerHTML = ""
    const id = api.render(container, {
      sitekey: SITE_KEY,
      execution: "execute",
      appearance: "interaction-only",
      callback: (token: string) => resolve(token),
      "error-callback": () => reject(new Error("turnstile")),
      "timeout-callback": () => reject(new Error("turnstile")),
    })
    api.execute(id)
  })
}
