"use client"

import {
  ArrowUpRightIcon, BadgeCheckIcon, BuildingIcon, MapPinIcon, MessagesSquareIcon, PenLineIcon, SearchIcon, SlidersHorizontalIcon,
  WalletIcon,
} from "lucide-react"
import Link from "next/link"
import type { JobResult, JobSearch } from "@/lib/assistant/cards"
import { cn } from "@/lib/utils"

const chipAction =
  "inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-[0.8125rem] font-medium text-foreground shadow-[inset_0_0_0_1px_rgb(0_0_0/0.12)] transition-[box-shadow,background-color] hover:bg-[#f6f6f5] hover:shadow-[inset_0_0_0_1px_rgb(0_0_0/0.22)] disabled:opacity-50"

function postedLabel(iso: string) {
  const days = Math.floor((Date.now() - Date.parse(`${iso}T12:00:00`)) / 86_400_000)
  if (!Number.isFinite(days) || days < 0) return null
  if (days === 0) return "Hoy"
  if (days === 1) return "Ayer"
  if (days < 30) return `Hace ${days} días`
  return null
}

function Initial({ name }: { name: string }) {
  const letter = name.trim()[0]?.toUpperCase() ?? "?"
  let hash = 0
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  const palette = [
    ["#e8edff", "#3346d3"],
    ["#e3f8f1", "#0c8f68"],
    ["#fef1e1", "#c46a00"],
    ["#f2e9fc", "#7a22d4"],
    ["#e6f4fe", "#0b7fd1"],
    ["#ffe9ec", "#d12a43"],
  ]
  const [bg, fg] = palette[hash % palette.length]
  return (
    <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-2xl text-base font-semibold" style={{ background: bg, color: fg }}>
      {letter}
    </span>
  )
}

function JobRow({
  item,
  busy,
  canInterview,
  onInterview,
  onLetter,
}: {
  item: JobResult
  busy: boolean
  canInterview: boolean
  onInterview: (item: JobResult) => void
  onLetter: (item: JobResult) => void
}) {
  const posted = postedLabel(item.publicado)
  const href = `/empleos/aviso/${encodeURIComponent(item.id)}`
  return (
    <li className="group relative px-4 py-4 transition-colors hover:bg-[#fafaf9] sm:px-5">
      <div className="flex gap-3.5">
        <Initial name={item.empresa} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Link
              href={href}
              className="text-[0.9375rem] leading-snug font-semibold text-foreground underline-offset-4 after:absolute after:inset-0 after:content-[''] hover:underline"
            >
              {item.titulo}
            </Link>
            {item.nueva && (
              <span className="rounded-full bg-[#e6f4fe] px-1.5 py-0.5 text-[0.625rem] font-semibold text-[#0b7fd1]">Nueva</span>
            )}
          </div>
          <p className="mt-0.5 flex items-center gap-1 text-[0.8125rem] text-muted-foreground">
            <BuildingIcon className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{item.empresa}</span>
            {item.verificada && (
              <BadgeCheckIcon className="size-3.5 shrink-0 text-[#1e9bf0]" aria-label="Empresa verificada" />
            )}
          </p>
          <ul className="mt-2.5 flex flex-wrap gap-1.5 text-xs">
            <li className="inline-flex items-center gap-1 rounded-full bg-[#f4f4f3] px-2 py-1 text-foreground/80">
              <MapPinIcon className="size-3" aria-hidden="true" />
              {item.lugar}
              {item.modalidad ? ` · ${item.modalidad}` : ""}
            </li>
            <li
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-1",
                item.sueldo.startsWith("Sueldo no") ? "bg-[#f4f4f3] text-muted-foreground" : "bg-[#e3f8f1] font-medium text-[#0a6b4e]",
              )}
            >
              <WalletIcon className="size-3" aria-hidden="true" />
              {item.sueldo}
            </li>
            {item.sinExperiencia && <li className="rounded-full bg-[#fef1e1] px-2 py-1 text-[#a35700]">Sin experiencia</li>}
            {posted && <li className="px-1 py-1 text-muted-foreground">{posted}</li>}
          </ul>
          {/* Acciones sobre la tarjeta: van encima del enlace que cubre la fila. */}
          <div className="relative z-10 mt-3 flex flex-wrap gap-1.5">
            {canInterview && (
              <button type="button" disabled={busy} onClick={() => onInterview(item)} className={chipAction}>
                <MessagesSquareIcon className="size-3.5 text-[#7a22d4]" aria-hidden="true" />
                Practicar entrevista
              </button>
            )}
            <button type="button" disabled={busy} onClick={() => onLetter(item)} className={chipAction}>
              <PenLineIcon className="size-3.5 text-[#c46a00]" aria-hidden="true" />
              Carta para este aviso
            </button>
          </div>
        </div>
        <ArrowUpRightIcon
          className="mt-1 size-4 shrink-0 text-foreground/25 transition-colors group-hover:text-foreground"
          aria-hidden="true"
        />
      </div>
    </li>
  )
}

/** Resultados de la búsqueda de empleos dentro del chat, con atajos para preparar la postulación. */
export function JobSearchCard({
  data,
  busy,
  canInterview,
  onInterview,
  onLetter,
  onRefine,
}: {
  data: JobSearch
  busy: boolean
  canInterview: (item: JobResult) => boolean
  onInterview: (item: JobResult) => void
  onLetter: (item: JobResult) => void
  onRefine: () => void
}) {
  const filters = [data.region ?? "Todo Chile", data.modalidad, data.sinExperiencia ? "Sin experiencia" : null].filter(
    (f): f is string => Boolean(f),
  )
  return (
    <article
      aria-label={`Ofertas de empleo${data.consulta ? ` para ${data.consulta}` : ""}`}
      className="overflow-hidden rounded-[1.5rem] bg-white text-foreground shadow-[inset_0_0_0_1px_rgb(0_0_0/0.08),0_18px_40px_-28px_rgb(16_24_40/0.35)]"
    >
      <header className="flex items-start gap-3 border-b border-black/[0.07] px-4 py-4 sm:px-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#e8edff] text-[#3346d3]">
          <SearchIcon className="size-[1.125rem]" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[0.9375rem] leading-tight font-semibold">
            {data.total > 0
              ? `${data.total.toLocaleString("es-CL")} ${data.total === 1 ? "oferta abierta" : "ofertas abiertas"}`
              : "Sin ofertas por ahora"}
            {data.consulta ? <span className="font-normal text-muted-foreground"> para «{data.consulta}»</span> : null}
          </h3>
          <ul aria-label="Filtros" className="mt-1.5 flex flex-wrap gap-1">
            {filters.map((f) => (
              <li key={f} className="rounded-full bg-[#f4f4f3] px-2 py-0.5 text-[0.6875rem] font-medium text-foreground/75">
                {f}
              </li>
            ))}
          </ul>
        </div>
        <button type="button" onClick={onRefine} disabled={busy} className={cn(chipAction, "shrink-0")}>
          <SlidersHorizontalIcon className="size-3.5" aria-hidden="true" />
          <span className="max-sm:sr-only">Ajustar</span>
        </button>
      </header>

      {data.items.length === 0 ? (
        <div className="px-4 py-7 text-center sm:px-5">
          <p className="text-sm text-foreground">No encontré ofertas abiertas con esos filtros.</p>
          <p className="mt-1 text-[0.8125rem] text-muted-foreground">Prueba con otro nombre del cargo o en todo Chile.</p>
          <div className="mt-4 flex justify-center gap-2">
            <button type="button" onClick={onRefine} disabled={busy} className={chipAction}>
              Cambiar búsqueda
            </button>
            <Link href="/empleos" className={chipAction}>
              Ver todas las ofertas
            </Link>
          </div>
        </div>
      ) : (
        <>
          <ol className="divide-y divide-black/[0.06]">
            {data.items.map((item) => (
              <JobRow
                key={item.id}
                item={item}
                busy={busy}
                canInterview={canInterview(item)}
                onInterview={onInterview}
                onLetter={onLetter}
              />
            ))}
          </ol>
          {data.total > data.items.length && (
            <footer className="border-t border-black/[0.07] px-4 py-3 sm:px-5">
              <Link
                href={data.verMas}
                className="inline-flex min-h-10 items-center gap-1.5 text-[0.8125rem] font-semibold text-foreground underline-offset-4 hover:underline"
              >
                Ver las {data.total.toLocaleString("es-CL")} ofertas en Empleos
                <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
              </Link>
            </footer>
          )}
        </>
      )}
    </article>
  )
}
