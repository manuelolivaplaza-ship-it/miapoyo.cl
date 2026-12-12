import "server-only"
import { z } from "zod"
import { visibleGuides } from "@/content/guias"
import type { OpenAiTool } from "./client"
import {
  careers,
  getCareer,
  isPublishable,
  longDate,
  pricesMonthLabel,
  regions,
  rollingQuarterLabel,
  sourceNote,
  type SourceNote,
} from "@/lib/data/official"
import { salaryCells, salarySourceNote, unemploymentFor } from "@/lib/data/views"
import { formatCLP, formatRate } from "@/lib/format"
import { findCargos, findRegion, normalize } from "./match"

// Herramientas que el modelo puede llamar. Corren en el servidor sobre los datos validados de
// MiApoyo y devuelven cada cifra con su fuente, periodo y página de MiApoyo. Si no hay dato,
// lo dicen: el modelo no debe completar nada por su cuenta.

export const TOOLS: OpenAiTool[] = [
  {
    type: "function",
    function: {
      name: "buscar_sueldo",
      description:
        "Sueldo líquido mensual (percentiles 25, 50 y 75 y media) de un cargo en Chile o en una región, con su fuente. El dato es del gran grupo ocupacional INE del cargo, no solo del cargo. Úsala para cualquier pregunta de cuánto se gana.",
      parameters: {
        type: "object",
        properties: {
          cargo: { type: "string", description: "Nombre del cargo, por ejemplo «analista de datos» o «enfermera»." },
          region: { type: "string", description: "Nombre de la región. Omítelo para el dato nacional." },
        },
        required: ["cargo"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "desempleo",
      description: "Tasa de desocupación del último trimestre móvil, nacional o de una región, con su fuente (INE).",
      parameters: {
        type: "object",
        properties: { region: { type: "string", description: "Nombre de la región. Omítelo para el dato nacional." } },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "carrera",
      description:
        "Ficha de una carrera de MiApoyo: a qué cargos se relaciona y qué indicadores (empleabilidad, ingreso) hay disponibles. Acepta el nombre o el slug de la carrera.",
      parameters: {
        type: "object",
        properties: { slug: { type: "string", description: "Slug o nombre de la carrera, por ejemplo «ingenieria-comercial»." } },
        required: ["slug"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "buscar_guia",
      description:
        "Busca guías de MiApoyo sobre un tema (currículum, entrevista, finiquito, seguro de cesantía, cursos, etc.). Devuelve el título, la página, una respuesta breve y las fuentes oficiales de la guía.",
      parameters: {
        type: "object",
        properties: { tema: { type: "string", description: "Tema o pregunta, por ejemplo «cómo hacer un currículum»." } },
        required: ["tema"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "buscar_empleos",
      description:
        "Busca ofertas de empleo abiertas en el catálogo de MiApoyo (Chile) y las muestra como tarjetas en el chat. Úsala cuando la persona quiera encontrar trabajo, ver ofertas o avisos de un cargo, o pregunte si hay vacantes. Nunca inventes ofertas: muestra solo las que devuelve.",
      parameters: {
        type: "object",
        properties: {
          consulta: { type: "string", description: "Cargo o palabras clave, por ejemplo «analista de datos» o «vendedor retail»." },
          region: { type: "string", description: "Nombre de la región. Omítelo para todo Chile." },
          modalidad: { type: "string", enum: ["presencial", "hibrido", "remoto"], description: "Omítelo si no la pidió." },
          sin_experiencia: { type: "boolean", description: "true si busca su primer empleo o no tiene experiencia." },
        },
        required: ["consulta"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "abrir_herramienta",
      description:
        "Muestra en el chat un formulario interactivo de MiApoyo. «aviso»: analizar un aviso de empleo contra el perfil. «sueldo»: comparar una oferta de sueldo con el INE. «carta»: escribir una carta de presentación. «entrevista»: simular una entrevista. «empleos»: buscar ofertas con filtros. Úsala cuando la persona quiera hacer una de esas cosas y aún no te dio los datos.",
      parameters: {
        type: "object",
        properties: {
          herramienta: { type: "string", enum: ["aviso", "sueldo", "carta", "entrevista", "empleos"] },
        },
        required: ["herramienta"],
      },
    },
  },
]

const sueldoInput = z.object({ cargo: z.string().min(1).max(120), region: z.string().max(80).optional() })
const desempleoInput = z.object({ region: z.string().max(80).optional() })
const carreraInput = z.object({ slug: z.string().min(1).max(120) })
const guiaInput = z.object({ tema: z.string().min(1).max(200) })

const NO_DATA = "sin dato suficiente (no cumple el estándar de calidad del INE)"

function fuente(note: SourceNote) {
  return {
    nombre: note.sourceName,
    url: note.sourceUrl,
    serie: note.series,
    periodo: note.period,
    descargado: longDate(note.downloadedAt),
    metodo: note.method,
    metodologia_miapoyo: `/metodologia#${note.methodAnchor}`,
  }
}

const money = (v: number | null) => (v === null ? NO_DATA : formatCLP(v))

function buscarSueldo(raw: unknown) {
  const { cargo: q, region: rq } = sueldoInput.parse(raw)
  const { best, candidates } = findCargos(q)
  if (!best) {
    return {
      encontrado: false,
      mensaje: candidates.length
        ? "No hay un cargo único con ese nombre. Pregunta a la persona cuál de estos cargos quiere."
        : "MiApoyo no tiene dato de sueldo para ese cargo.",
      cargos_cercanos: candidates.map((c) => c.name),
    }
  }
  const region = findRegion(rq)
  if (!region) {
    return { encontrado: false, mensaje: "No reconocí la región.", regiones_disponibles: regions.map((r) => r.name) }
  }
  const slug = region === "nacional" ? "nacional" : region.slug
  const cells = salaryCells(best.dataGroup.code, slug)
  if (!cells) {
    return { encontrado: false, mensaje: "MiApoyo no tiene dato de sueldo para esa combinación de cargo y región." }
  }
  const note = salarySourceNote(cells.estimate)
  return {
    encontrado: true,
    cargo: best.name,
    alcance: region === "nacional" ? "Chile" : region.name,
    nivel: cells.estimate.provenance.nivel,
    pagina_grupo: `/sueldos/grupo/${best.dataGroup.code}`,
    aclaracion: `Sueldo del grupo ${best.dataGroup.name} (INE ESI), donde se ubica ${best.name}. Es sueldo líquido mensual en pesos de ${pricesMonthLabel(cells.estimate.pricesMonth)}.`,
    sueldo_liquido_mensual: {
      percentil_25: money(cells.p25),
      mediana: money(cells.p50),
      percentil_75: money(cells.p75),
      media: money(cells.media),
    },
    fuente: fuente(note),
    pagina_miapoyo: `/sueldos/${best.slug}`,
  }
}

function desempleo(raw: unknown) {
  const { region: rq } = desempleoInput.parse(raw)
  const region = findRegion(rq)
  if (!region) {
    return { encontrado: false, mensaje: "No reconocí la región.", regiones_disponibles: regions.map((r) => r.name) }
  }
  const slug = region === "nacional" ? "nacional" : region.slug
  const u = unemploymentFor(slug)
  if (!u) return { encontrado: false, mensaje: "MiApoyo no tiene dato de desempleo para esa región." }
  const note = sourceNote(u.provenance, "Tasa de desocupación del trimestre móvil", u.n)
  return {
    encontrado: true,
    alcance: region === "nacional" ? "Chile" : region.name,
    trimestre_movil: rollingQuarterLabel(u.period),
    tasa_desocupacion: isPublishable(u.quality) ? formatRate(u.rate) : NO_DATA,
    variacion_anual_puntos_porcentuales: isPublishable(u.quality) ? u.yearChangePp : null,
    fuente: fuente(note),
    pagina_miapoyo: "/datos/desempleo",
  }
}

function carrera(raw: unknown) {
  const { slug } = carreraInput.parse(raw)
  const q = normalize(slug)
  const career =
    getCareer(slug) ??
    careers.find((c) => normalize(c.name) === q) ??
    careers.find((c) => normalize(c.name).includes(q) || q.includes(normalize(c.name)))
  if (!career) {
    return {
      encontrado: false,
      mensaje: "MiApoyo no tiene ficha para esa carrera.",
      carreras_disponibles: careers.map((c) => ({ nombre: c.name, slug: c.slug })),
    }
  }
  return {
    encontrado: true,
    carrera: career.name,
    cargos_relacionados: career.cargoSlugs.map((s) => ({ slug: s, pagina_miapoyo: `/sueldos/${s}` })),
    indicadores: career.indicators.length
      ? career.indicators.map((i) => ({
          indicador: i.indicator,
          valor: i.value,
          unidad: i.unit,
          fuente: fuente(sourceNote(i.provenance, "Indicador de la carrera")),
        }))
      : "sin dato: empleabilidad e ingreso por carrera (mifuturo/SIES) aún no están disponibles en MiApoyo",
    pagina_miapoyo: `/carreras/${career.slug}`,
  }
}

function buscarGuia(raw: unknown) {
  const { tema } = guiaInput.parse(raw)
  const tokens = normalize(tema)
    .split(" ")
    .filter((t) => t.length > 2)
  const scored = visibleGuides()
    .map((g) => {
      const hay = normalize([g.title, g.h1, g.description, ...g.keywords, ...g.sections.map((s) => s.heading)].join(" "))
      const titleHay = normalize(`${g.title} ${g.h1} ${g.keywords.join(" ")}`)
      let score = 0
      for (const t of tokens) {
        if (titleHay.includes(t)) score += 3
        else if (hay.includes(t)) score += 1
      }
      return { g, score }
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
  if (scored.length === 0) return { encontrado: false, mensaje: "MiApoyo no tiene una guía sobre ese tema." }
  return {
    encontrado: true,
    guias: scored.map(({ g }) => ({
      titulo: g.h1,
      pagina_miapoyo: `/guias/${g.slug}`,
      respuesta_breve: g.answer || null,
      estado: g.status === "publicada" ? "publicada" : "en revisión editorial",
      fuentes_oficiales: g.sources.map((s) => ({ nombre: s.label, url: s.url })),
      aviso: g.ymyl ? "Información referencial; no reemplaza asesoría legal." : null,
    })),
  }
}

/** Ejecuta una herramienta. Nunca lanza: un error vuelve como resultado para que el modelo diga que no tiene el dato. */
export function runTool(name: string, input: unknown): { content: string; isError: boolean } {
  try {
    let out: unknown
    if (name === "buscar_sueldo") out = buscarSueldo(input)
    else if (name === "desempleo") out = desempleo(input)
    else if (name === "carrera") out = carrera(input)
    else if (name === "buscar_guia") out = buscarGuia(input)
    else return { content: JSON.stringify({ error: "Herramienta desconocida" }), isError: true }
    return { content: JSON.stringify(out), isError: false }
  } catch {
    return {
      content: JSON.stringify({ error: "Entrada inválida o dato no disponible. Responde «No tengo ese dato»." }),
      isError: true,
    }
  }
}
