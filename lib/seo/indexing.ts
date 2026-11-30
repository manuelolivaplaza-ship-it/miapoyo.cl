// Interruptor global de indexación (Prompt 7).
// Sin MIAPOYO_INDEXING=on el sitio completo va en noindex y robots.txt bloquea el rastreo:
// así quedan protegidos staging, vistas previas y el sitio antes del lanzamiento.
// Encima de este interruptor sigue mandando la regla por página (`publicable`).

export const SITE_INDEXING = process.env.MIAPOYO_INDEXING === "on"

export type RobotsValue = { index: boolean; follow: boolean }

/** Robots final de una página: indexa solo si el sitio está abierto y la página es indexable. */
export function robotsFor(pageIndexable: boolean, opts: { follow?: boolean } = {}): RobotsValue {
  return { index: SITE_INDEXING && pageIndexable, follow: opts.follow ?? true }
}
