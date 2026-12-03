import Link from "next/link"
import { JsonLd } from "@/components/site/json-ld"
import { PageHeader } from "@/components/site/page-header"
import { Badge } from "@/components/ui/badge"
import { getSource, longDate, rollingQuarterLabel, sources } from "@/lib/data/official"
import type { Source } from "@/lib/data/schema"
import { breadcrumbSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"

export const metadata = buildMetadata({
  title: "Fuentes y licencias de los datos",
  description:
    "Qué fuentes usa MiApoyo, con qué licencia, cuándo se descargaron por última vez y cuáles quedan fuera hasta tener permiso de reutilización.",
  path: "/fuentes",
  ogKicker: "Transparencia",
})

const STATUS_LABEL: Record<Source["status"], string> = {
  activa: "Activa",
  pendiente: "Pendiente",
  excluida: "Excluida",
}

const GRANULARITY_LABEL: Record<Source["id"], string> = {
  "ine-esi": "Gran grupo ocupacional CIUO (1 dígito) y total regional",
  "ine-ene": "Gran grupo ocupacional CIUO (1 dígito) y región",
  "ine-ipc": "Índice nacional mensual",
  "bcentral-bde": "Índice nacional mensual",
  "mdsf-casen": "Ocupación CIUO-08 a 4 dígitos (oficio4_08) y región",
  "empleos-publicos": "Cargo específico público con renta publicada",
  "transparencia-eus": "Cargo, estamento y grado (Escala Única de Sueldos)",
  bne: "Aviso individual (renta declarada cuando el empleador la informa)",
  "sence-sabe": "Ocupación CIUO-08 a 4 dígitos (habilidades y demanda)",
  "mifuturo-sies": "Carrera genérica e institución de educación superior",
  "sp-afc": "Rama de actividad, tamaño de empresa y región (sin cargo)",
}

function statusReason(s: Source) {
  if (s.status === "activa") return "Su licencia permite reutilizar los datos y ya alimenta las cifras publicadas."
  if (s.status === "excluida")
    return "No pudimos confirmar que sus términos permitan reutilizar los datos, así que no se usa."
  if (s.id === "bcentral-bde") return "Sirve como alternativa para el IPC. Todavía no se usa."
  return "No publica una licencia de reutilización. Sus datos aparecen como «sin dato» hasta tener permiso."
}

// El campo `notes` de la fuente del Banco Central es una nota interna de trabajo.
const hideNotes: Source["id"][] = ["bcentral-bde"]

function period(s: Source) {
  if (!s.latestPeriod) return "sin dato"
  return /^\d{4}-\d{2}\/\d{4}-\d{2}$/.test(s.latestPeriod) ? rollingQuarterLabel(s.latestPeriod) : s.latestPeriod
}

export default function FuentesPage() {
  return (
    <>
      <JsonLd
        data={breadcrumbSchema([
          { name: "Inicio", path: "/" },
          { name: "Fuentes", path: "/fuentes" },
        ])}
      />
      <PageHeader
        title="Fuentes y licencias de los datos"
        description="Cada cifra de MiApoyo viene de una fuente oficial con permiso de reutilización. Aquí está el registro completo, incluidas las fuentes que no usamos."
        crumbs={[{ href: "/", label: "Inicio" }]}
      />
      <div className="container-page max-w-4xl py-10">
        <p className="leading-relaxed">
          No extraemos datos de portales privados de empleo. Si una fuente no publica una licencia que permita
          reutilizar sus datos, la dejamos fuera o mostramos «sin dato».{" "}
          <Link href="/metodologia#fuentes" className="underline underline-offset-4 hover:no-underline">
            Cómo usamos cada fuente en la metodología
          </Link>
          .
        </p>

        <ul className="mt-8 space-y-6">
          {sources.map((s) => {
            const src = getSource(s.id)
            return (
              <li key={s.id}>
                <article aria-labelledby={`${s.id}-t`} className="rounded-xl border p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 id={`${s.id}-t`} className="text-xl font-semibold">
                        {s.name}
                      </h2>
                      <p className="text-sm text-muted-foreground">{s.publisher}</p>
                    </div>
                    <Badge variant={s.status === "activa" ? "default" : "outline"}>{STATUS_LABEL[s.status]}</Badge>
                  </div>
                  <p className="mt-3">{statusReason(s)}</p>

                  <dl className="mt-5 grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="font-medium">Fuente</dt>
                      <dd className="mt-1 break-words">
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noopener"
                          className="underline underline-offset-4 hover:no-underline"
                        >
                          Sitio de la fuente<span className="sr-only"> (abre en una pestaña nueva)</span>
                        </a>
                      </dd>
                    </div>
                    <div>
                      <dt className="font-medium">Licencia</dt>
                      <dd className="mt-1">
                        {s.license.url ? (
                          <a
                            href={s.license.url}
                            target="_blank"
                            rel="noopener"
                            className="underline underline-offset-4 hover:no-underline"
                          >
                            {s.license.name}
                            <span className="sr-only"> (abre en una pestaña nueva)</span>
                          </a>
                        ) : (
                          s.license.name
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-medium">Reutilización permitida</dt>
                      <dd className="mt-1">{s.license.reuseAllowed ? "Sí" : "No confirmada"}</dd>
                    </div>
                    <div>
                      <dt className="font-medium">Términos de uso</dt>
                      <dd className="mt-1">
                        <a
                          href={s.termsUrl}
                          target="_blank"
                          rel="noopener"
                          className="underline underline-offset-4 hover:no-underline"
                        >
                          Ver términos<span className="sr-only"> (abre en una pestaña nueva)</span>
                        </a>
                      </dd>
                    </div>
                    <div>
                      <dt className="font-medium">Última descarga</dt>
                      <dd className="mt-1">{s.lastDownload ? longDate(s.lastDownload) : "sin descarga"}</dd>
                    </div>
                    <div>
                      <dt className="font-medium">Último periodo</dt>
                      <dd className="mt-1">{period(s)}</dd>
                    </div>
                    <div>
                      <dt className="font-medium">Frecuencia</dt>
                      <dd className="mt-1">{s.cadence}</dd>
                    </div>
                    <div>
                      <dt className="font-medium">Próxima publicación</dt>
                      <dd className="mt-1">{s.nextExpectedRelease ?? "sin fecha publicada"}</dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="font-medium">Nivel de granularidad</dt>
                      <dd className="mt-1">{GRANULARITY_LABEL[s.id]}</dd>
                    </div>
                  </dl>

                  {s.license.conditions && (
                    <p className="mt-5 text-sm text-muted-foreground">
                      <span className="font-medium text-foreground">Condiciones: </span>
                      {s.license.conditions}
                    </p>
                  )}
                  {s.notes && !hideNotes.includes(s.id) && (
                    <p className="mt-2 text-sm text-muted-foreground">
                      <span className="font-medium text-foreground">Notas: </span>
                      {s.notes}
                    </p>
                  )}
                </article>
              </li>
            )
          })}
        </ul>
      </div>
    </>
  )
}
