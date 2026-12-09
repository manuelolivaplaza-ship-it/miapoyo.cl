import { readFileSync } from "node:fs"
import path from "node:path"
import { createClient } from "@supabase/supabase-js"
import type { OfferInput } from "@/lib/encaje/types"
import { runEncajeEnrichment } from "../../workers/ingesta/encaje"

// Completa una sola vez los campos de encaje de las ofertas que ya existen, a partir de la
// instantánea publicada (data/generated/jobs-snapshot.json). Las siguientes corridas de la
// ingesta reprocesan solo ofertas nuevas o cambiadas.
// Uso: npm run encaje:backfill   (usa el LLM si hay ANTHROPIC_API_KEY y Supabase si hay credenciales)

interface SnapshotOffer {
  id: string
  sourceId: string
  title: string
  regionSlug?: string
  comuna?: string
  modality?: string
  salary?: { min?: number; max?: number; currency?: string; period?: string }
  seniority?: string
  cargoSlug?: string
  ciuoCode?: string
  skills: string[]
  excerpt: string
  isInternationalRemote?: boolean
  language?: string
}

const snapshot = JSON.parse(readFileSync(path.resolve(process.cwd(), "data/generated/jobs-snapshot.json"), "utf8")) as {
  offers: SnapshotOffer[]
}

const inputs: OfferInput[] = snapshot.offers.map((o) => ({
  id: o.id,
  title: o.title,
  text: o.excerpt,
  sourceId: o.sourceId,
  modality: o.modality ?? null,
  regionSlug: o.regionSlug ?? null,
  comuna: o.comuna ?? null,
  salary: o.salary ?? null,
  seniority: o.seniority ?? null,
  cargoSlug: o.cargoSlug ?? null,
  ciuoCode: o.ciuoCode ?? null,
  skills: o.skills,
  isInternationalRemote: o.isInternationalRemote,
  language: o.language ?? null,
}))

const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
const supabase = url && key ? createClient(url, key, { auth: { persistSession: false } }) : null

runEncajeEnrichment(inputs, supabase, { textById: new Map(inputs.map((i) => [i.id, i.text])) })
  .then((stats) => console.log(JSON.stringify(stats, null, 2)))
  .catch((error: unknown) => {
    console.error(error)
    process.exit(1)
  })
