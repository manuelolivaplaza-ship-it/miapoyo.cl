import { offerSources } from "@/lib/jobs/sources"
import type { SourceStatus } from "@/lib/jobs/types"

const statusLabel: Record<SourceStatus, string> = {
  activa: "Activa",
  pendiente: "Sin permiso todavía",
  excluida: "Prohibido por política",
}

// Estado real de cada fuente, leído de data/config/fuentes-ofertas.json.
export function SourcesStatus() {
  const rows = [...offerSources].sort((a, b) => Number(a.status === "excluida") - Number(b.status === "excluida"))
  return (
    <div className="overflow-x-auto rounded-xl border">
      <table className="w-full min-w-[32rem] text-left text-sm">
        <caption className="sr-only">Fuentes de ofertas y su estado</caption>
        <thead>
          <tr className="border-b text-muted-foreground">
            <th scope="col" className="px-4 py-3 font-medium">
              Fuente
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Estado
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((s) => (
            <tr key={s.id}>
              <th scope="row" className="px-4 py-3 font-medium">
                {s.name}
              </th>
              <td className="px-4 py-3">{statusLabel[s.status]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
