import type { GuideBlock } from "@/content/guias/types"

/** Renderiza cada tipo de bloque de una guía con HTML semántico. */
export function GuideBlocks({ blocks }: { blocks: GuideBlock[] }) {
  return (
    <>
      {blocks.map((block, i) => {
        switch (block.type) {
          case "p":
            return (
              <p key={i} className="mt-3">
                {block.text}
              </p>
            )
          case "ul":
            return (
              <ul key={i} className="mt-3 list-disc space-y-1.5 pl-5">
                {block.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )
          case "ol":
            return (
              <ol key={i} className="mt-3 list-decimal space-y-1.5 pl-5">
                {block.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ol>
            )
          case "table":
            return (
              <div key={i} className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[32rem] border-collapse text-left text-sm">
                  <caption className="pb-2 text-left text-sm font-medium">{block.caption}</caption>
                  <thead>
                    <tr className="border-b">
                      {block.headers.map((h) => (
                        <th key={h} scope="col" className="py-2 pr-4 font-medium">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, r) => (
                      <tr key={r} className="border-b align-top">
                        {row.map((cell, c) =>
                          c === 0 ? (
                            <th key={c} scope="row" className="py-2 pr-4 font-medium">
                              {cell}
                            </th>
                          ) : (
                            <td key={c} className="py-2 pr-4">
                              {cell}
                            </td>
                          ),
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          case "example":
            return (
              <figure key={i} className="mt-4 rounded-lg border">
                <figcaption className="border-b px-4 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Ejemplo de MiApoyo: {block.title}
                </figcaption>
                <div className="space-y-1.5 px-4 py-3 text-[0.9375rem]">
                  {block.lines.map((line, l) => (
                    <p key={l}>{line}</p>
                  ))}
                </div>
              </figure>
            )
          case "note":
            return (
              <p key={i} className="mt-4 border-l-2 border-foreground/40 pl-4 text-sm text-muted-foreground">
                {block.text}
              </p>
            )
        }
      })}
    </>
  )
}
