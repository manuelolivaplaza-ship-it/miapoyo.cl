"use client"

import { useId, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { track } from "@/lib/analytics"
import { siteConfig } from "@/lib/site"
import { EMBED_CHARTS, embedHeight, type EmbedChartId } from "./charts"

/**
 * Botón «Insertar»: muestra el código del iframe del gráfico y lo copia.
 * API: <EmbedButton chart="desempleo-region" /> con chart = "desempleo-region" | "sueldos-grupos" | "sueldos-region".
 * Envía el evento `embed_copy` con el parámetro `chart` al copiar.
 */
export function EmbedButton({ chart }: { chart: EmbedChartId }) {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const panelId = useId()
  const areaRef = useRef<HTMLTextAreaElement>(null)

  const { title } = EMBED_CHARTS[chart]
  const snippet = `<iframe src="${siteConfig.url}/embed/${chart}" title="${title}. Fuente: MiApoyo.cl" width="100%" height="${embedHeight(chart)}" style="border:0;max-width:640px" loading="lazy"></iframe>`

  async function copy() {
    track("embed_copy", { chart })
    try {
      await navigator.clipboard.writeText(snippet)
    } catch {
      areaRef.current?.select()
      document.execCommand("copy")
    }
    setCopied(true)
  }

  return (
    <div className="mt-3">
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          setOpen((v) => !v)
          setCopied(false)
        }}
      >
        Insertar
      </Button>
      <div id={panelId} hidden={!open} className="mt-3">
        {open && (
          <>
            <label htmlFor={`${panelId}-code`} className="text-sm font-medium">
              Código para insertar «{title}»
            </label>
            <textarea
              id={`${panelId}-code`}
              ref={areaRef}
              readOnly
              rows={4}
              value={snippet}
              onFocus={(e) => e.currentTarget.select()}
              className="mt-1 block w-full rounded-lg border bg-background p-3 font-mono text-xs"
            />
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <Button type="button" size="sm" onClick={copy}>
                Copiar código
              </Button>
              <p role="status" className="text-sm text-muted-foreground">
                {copied ? "Código copiado." : ""}
              </p>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              El gráfico incluye la fuente y el crédito «Fuente: MiApoyo.cl». Licencia CC BY-SA 4.0: no quites el crédito.
            </p>
          </>
        )}
      </div>
    </div>
  )
}
