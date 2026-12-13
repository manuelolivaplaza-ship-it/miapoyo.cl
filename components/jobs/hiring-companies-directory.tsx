"use client"

import { ArrowUpRightIcon } from "lucide-react"
import { useMemo, useState } from "react"
import { CompanyLogo } from "@/components/jobs/company-logo"
import { track } from "@/lib/analytics"
import type { HiringCompanyEntry } from "@/lib/jobs/hiring-directory"
import { cn } from "@/lib/utils"

interface HiringCompaniesDirectoryProps {
  companies: HiringCompanyEntry[]
  compact?: boolean
}

export function HiringCompaniesDirectory({ companies, compact = false }: HiringCompaniesDirectoryProps) {
  const [selectedSector, setSelectedSector] = useState<string>("todos")

  const sectors = useMemo(() => {
    const counts = new Map<string, number>()
    for (const c of companies) {
      const s = c.sector || "general"
      counts.set(s, (counts.get(s) ?? 0) + 1)
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "es-CL"))
      .slice(0, compact ? 6 : 12)
  }, [companies, compact])

  const visible = useMemo(() => {
    const filtered =
      selectedSector === "todos" ? companies : companies.filter((c) => (c.sector || "general") === selectedSector)
    return compact ? filtered.slice(0, 6) : filtered
  }, [companies, selectedSector, compact])

  if (companies.length === 0) return null

  return (
    <section id="empresas-contratando" className={cn("space-y-4", compact ? "mt-6" : "mt-12 border-t border-black/[0.08] pt-10")}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className={cn("font-semibold text-foreground", compact ? "text-base" : "text-xl")}>
            Empresas que están contratando
          </h2>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            Enlace directo al portal oficial de vacantes de cada empresa ({companies.length} verificadas).
          </p>
        </div>
      </div>

      {sectors.length > 1 && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedSector("todos")}
            className={cn(
              "inline-flex min-h-8 items-center rounded-full border px-3 text-xs font-medium transition-colors",
              selectedSector === "todos"
                ? "border-foreground bg-[#121210] text-white"
                : "border-black/[0.1] bg-background text-foreground hover:border-black/25",
            )}
          >
            Todos ({companies.length})
          </button>
          {sectors.map(([sector, count]) => (
            <button
              key={sector}
              type="button"
              onClick={() => setSelectedSector(sector)}
              className={cn(
                "inline-flex min-h-8 items-center rounded-full border px-3 text-xs font-medium capitalize transition-colors",
                selectedSector === sector
                  ? "border-foreground bg-[#121210] text-white"
                  : "border-black/[0.1] bg-background text-foreground hover:border-black/25",
              )}
            >
              {sector} ({count})
            </button>
          ))}
        </div>
      )}

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((company) => (
          <li
            key={company.slug}
            className="flex h-full flex-col justify-between gap-3 rounded-2xl border border-black/[0.09] bg-background p-5"
          >
            <div className="flex items-start gap-3">
              <CompanyLogo
                name={company.nombre}
                logoUrl={company.logoUrl}
                logoUrl192={company.logoUrl192}
                size="md"
              />
              <div className="min-w-0 space-y-1">
                <h3 className="text-base font-semibold leading-snug text-foreground">{company.nombre}</h3>
                <p className="text-xs capitalize text-muted-foreground">
                  Sector: {company.sector || "general"}
                  {company.region ? ` · ${company.region}` : ""}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-black/[0.06] pt-3">
              <span className="text-[11px] text-muted-foreground">{company.plataforma}</span>
              {company.url_vacantes && !/trabajando\.c/i.test(company.url_vacantes) ? (
                <a
                  href={company.url_vacantes}
                  target="_blank"
                  rel="nofollow noopener noreferrer"
                  onClick={() =>
                    track("job_click_source", {
                      company: company.slug,
                      sector: company.sector,
                      platform: company.plataforma,
                      directory: "empresas_contratando",
                    })
                  }
                  className="inline-flex min-h-9 items-center gap-1 rounded-full border border-black/[0.12] bg-background px-3.5 text-xs font-medium text-foreground hover:border-black/25"
                >
                  <span>Ver sus vacantes</span>
                  <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                </a>
              ) : (
                <span className="text-[11px] text-muted-foreground">Sin enlace externo</span>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
