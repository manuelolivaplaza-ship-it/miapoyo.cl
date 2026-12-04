import { z } from "zod"

// Esquema de los datos oficiales de MiApoyo. Todo archivo de /data/official se valida
// contra este esquema al cargarse (en el build y en `npm run data:validate`).
// Regla: un registro sin fuente, periodo o fecha de descarga no pasa.

export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha ISO AAAA-MM-DD")
/** Mes de referencia, por ejemplo "2026-10". */
export const isoMonth = z.string().regex(/^\d{4}-\d{2}$/, "Mes AAAA-MM")

export const sourceIdSchema = z.enum([
  "ine-esi",
  "ine-ene",
  "ine-ipc",
  "sence-sabe",
  "mifuturo-sies",
  "bcentral-bde",
  "empleos-publicos",
  "bne",
  "mdsf-casen",
  "transparencia-eus",
  "sp-afc",
])
export type SourceId = z.infer<typeof sourceIdSchema>

export const salaryLevelSchema = z.enum(["grupo-ciuo1", "ocupacion-ciuo4", "cargo-aviso", "cargo-publico"])
export type SalaryLevel = z.infer<typeof salaryLevelSchema>

/** Registro de licencias: una fuente sin permiso de reutilización no se usa. */
export const sourceSchema = z.object({
  id: sourceIdSchema,
  name: z.string().min(3),
  publisher: z.string().min(2),
  url: z.url(),
  termsUrl: z.url(),
  license: z.object({
    name: z.string().min(2),
    url: z.url().nullable(),
    reuseAllowed: z.boolean(),
    attribution: z.string().min(3),
    conditions: z.string().nullable(),
    /** Se puede incluir en los CSV abiertos de MiApoyo. */
    relicensable: z.boolean(),
  }),
  cadence: z.string().min(3),
  lastDownload: isoDate.nullable(),
  latestPeriod: z.string().nullable(),
  nextExpectedRelease: z.string().nullable(),
  /** "activa": integrada. "pendiente": sin permiso o sin descargar. "excluida": términos no lo permiten. */
  status: z.enum(["activa", "pendiente", "excluida"]),
  notes: z.string().nullable(),
})
export type Source = z.infer<typeof sourceSchema>

/** Procedencia obligatoria de cada cifra publicada. */
export const provenanceSchema = z.object({
  sourceId: sourceIdSchema,
  /** Serie, tabla o archivo exacto, por ejemplo "ESI 2025, base de personas". */
  series: z.string().min(3),
  referencePeriod: z.string().min(4),
  downloadedAt: isoDate,
  /** Ancla en /metodologia que explica el cálculo. */
  methodAnchor: z.string().min(2),
  /** Granularidad de la cifra publicada. */
  nivel: salaryLevelSchema.default("grupo-ciuo1"),
})
export type Provenance = z.infer<typeof provenanceSchema>

export const ciuoLevel = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)])
export const qualitySchema = z.enum(["fiable", "poco fiable", "no fiable"])
export type Quality = z.infer<typeof qualitySchema>

export const regionSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  /** Código oficial INE de región (1 a 16). */
  ineCode: z.number().int().min(1).max(16),
  name: z.string(),
  officialName: z.string(),
  gentilicio: z.string().nullable(),
})
export type OfficialRegion = z.infer<typeof regionSchema>

export const courseIdSchema = z.enum(["power-bi", "excel", "sql", "python", "analisis-de-datos"])

export const cargoSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string(),
  /** Variantes de búsqueda y género: «ejecutiva comercial», «ejecutivo/a comercial». */
  synonyms: z.array(z.string()),
  ciuo: z.object({ code: z.string().regex(/^\d{1,4}$/), name: z.string(), level: ciuoLevel }),
  /** Grupo CIUO con que se publica el dato de sueldo (puede ser más amplio que el cargo). */
  dataGroup: z.object({ code: z.string().regex(/^\d{1,2}$/), name: z.string(), level: ciuoLevel }),
  relatedCareers: z.array(z.string()),
  /** Cursos reales y vigentes de ProgramBI relacionados con el cargo (relación editorial). */
  courses: z.array(courseIdSchema),
  pilot: z.boolean(),
  mappingConfidence: z.enum(["alta", "media", "baja"]),
  mappingNote: z.string().nullable(),
})
export type Cargo = z.infer<typeof cargoSchema>

/** Una estimación con su error y su calidad según el estándar INE. */
export const statSchema = z.object({
  value: z.number(),
  /** null cuando el error no se puede estimar (por ejemplo, un solo conglomerado o valor 0). */
  se: z.number().nonnegative().nullable(),
  cv: z.number().nonnegative().nullable(),
  quality: qualitySchema,
})

export const salaryStatSchema = statSchema.extend({
  /** Valor en pesos nominales del periodo de referencia (antes de deflactar). */
  valueNominal: z.number(),
})

export const salaryKeys = ["p10", "p25", "p50", "p75", "p90", "media"] as const

/** Sueldo de un grupo CIUO en una región (o nacional), con todos sus estadísticos. */
export const salaryEstimateSchema = z.object({
  /** Gran grupo CIUO-08.CL (1 dígito; "10" = Fuerzas Armadas) o "total". */
  ciuoCode: z.string().regex(/^(\d{1,2}|total)$/),
  ciuoLevel,
  /** Slug de región o "nacional". */
  region: z.string(),
  /** Registros sin expandir (recuento no ponderado). */
  n: z.number().int().nonnegative(),
  /** Grados de libertad: conglomerados − estratos en el dominio. */
  gdl: z.number().int().nonnegative(),
  population: z.number().nonnegative(),
  basis: z.enum(["liquido", "bruto"]),
  prices: z.enum(["nominal", "real"]),
  /** Mes de los pesos (deflactado con IPC). */
  pricesMonth: isoMonth,
  stats: z.object({
    p10: salaryStatSchema,
    p25: salaryStatSchema,
    p50: salaryStatSchema,
    p75: salaryStatSchema,
    p90: salaryStatSchema,
    media: salaryStatSchema,
  }),
  provenance: provenanceSchema,
})
export type SalaryEstimate = z.infer<typeof salaryEstimateSchema>

export const unemploymentSexSchema = z.object({
  rate: z.number().min(0).max(100),
  se: z.number().nonnegative(),
  n: z.number().int().nonnegative(),
  gdl: z.number().int().nonnegative(),
  quality: qualitySchema,
  yearChangePp: z.number().nullable(),
})

export const searchDurationBucketSchema = z.object({
  key: z.string(),
  label: z.string(),
  pct: z.number().min(0).max(100),
  se: z.number().nonnegative(),
  n: z.number().int().nonnegative(),
  gdl: z.number().int().nonnegative(),
  quality: qualitySchema,
})

export const searchDurationSchema = z.object({
  n: z.number().int().nonnegative(),
  gdl: z.number().int().nonnegative(),
  medianMonths: z.number().nullable(),
  buckets: z.array(searchDurationBucketSchema),
})

export const unemploymentSchema = z.object({
  region: z.string(),
  /** Trimestre móvil, por ejemplo "2026-08/2026-10". */
  period: z.string().regex(/^\d{4}-\d{2}\/\d{4}-\d{2}$/),
  rate: z.number().min(0).max(100),
  se: z.number().nonnegative(),
  n: z.number().int().nonnegative(),
  gdl: z.number().int().nonnegative(),
  quality: qualitySchema,
  /** Variación en puntos porcentuales frente al mismo trimestre del año anterior. */
  yearChangePp: z.number().nullable(),
  bySex: z
    .object({
      men: unemploymentSexSchema,
      women: unemploymentSexSchema,
    })
    .optional(),
  searchDuration: searchDurationSchema.nullable().optional(),
  provenance: provenanceSchema,
})
export type Unemployment = z.infer<typeof unemploymentSchema>

export const employedSchema = z.object({
  ciuoCode: z.string().regex(/^\d{1,2}$/),
  region: z.string(),
  period: z.string(),
  employed: statSchema,
  n: z.number().int().nonnegative(),
  gdl: z.number().int().nonnegative(),
  yearChange: z.number().nullable(),
  yearChangePct: z.number().nullable(),
  informality: statSchema.nullable(),
  provenance: provenanceSchema,
})
export type Employed = z.infer<typeof employedSchema>

export const informalitySchema = z.object({
  region: z.string(),
  period: z.string(),
  rate: z.number().min(0).max(100),
  se: z.number().nonnegative(),
  quality: qualitySchema,
  yearChangePp: z.number().nullable(),
  provenance: provenanceSchema,
})
export type Informality = z.infer<typeof informalitySchema>

export const ipcSchema = z.object({
  month: isoMonth,
  index: z.number().positive(),
  base: z.string(),
  provenance: provenanceSchema,
})

export const careerSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string(),
  /** Correspondencia propia carrera → cargos, documentada en /metodologia#carreras. */
  cargoSlugs: z.array(z.string()),
  /** Indicadores mifuturo/SIES. Vacío mientras no haya permiso de reutilización. */
  indicators: z.array(
    z.object({
      indicator: z.enum(["empleabilidad_1er_anio", "ingreso_4to_anio"]),
      value: z.number().nonnegative(),
      unit: z.string(),
      provenance: provenanceSchema,
    }),
  ),
  /** Ficha equivalente en programbi.com/datos/carreras/{slug}, para el control de diferenciación. */
  programbiSlug: z.string().nullable(),
})
export type Career = z.infer<typeof careerSchema>

export const publicationSchema = z.object({
  path: z.string().startsWith("/"),
  publicable: z.boolean(),
  reason: z.string(),
  threshold: z.string(),
  warnings: z.array(z.string()),
  updatedAt: isoDate,
})
export type Publication = z.infer<typeof publicationSchema>

export const thresholdsSchema = z.object({
  minN: z.number().int().positive(),
  minGdl: z.number().int().positive(),
  maxCvReliable: z.number().positive(),
  maxCvLowReliability: z.number().positive(),
  publishQualities: z.array(qualitySchema),
  standardName: z.string(),
  standardSource: z.string(),
  notes: z.string(),
  paramsWarnAgeDays: z.number().int().positive().default(35),
  paramsFailAgeDays: z.number().int().positive().default(60),
})
export type Thresholds = z.infer<typeof thresholdsSchema>

export const laborParamDetailSchema = z.object({
  valor: z.number(),
  unidad: z.string().min(1),
  vigenteDesde: isoDate,
  vigenteHasta: isoDate,
  fuente: z.string().min(2),
  url: z.url(),
  consultadoEl: isoDate,
})

export const laborParamsSchema = z.object({
  version: z.string().regex(/^\d{4}\.\d{2}$/, "Versión AAAA.MM"),
  vigenteDesde: isoDate,
  revisadoEl: isoDate,
  vigenteHasta: isoDate,
  fuentes: z.array(z.object({ nombre: z.string().min(3), url: z.url() })).min(1),
  ufReferenciaClp: z.number().positive(),
  utmReferenciaClp: z.number().positive(),
  ingresoMinimoMensualClp: z.number().positive(),
  ingresoMinimoMenor18Mayor65Clp: z.number().positive(),
  topeImponibleAfpSaludUf: z.number().positive(),
  topeImponibleAfcUf: z.number().positive(),
  topeIndemnizacionUf: z.number().positive(),
  topeAniosServicio: z.number().int().positive(),
  saludMinimaPct: z.number().positive(),
  afpCotizacionObligatoriaPct: z.number().positive(),
  sisEmpleadorPct: z.number().nonnegative(),
  mutualBasePct: z.number().nonnegative(),
  cotizacionEmpleadorReformaPct: z.number().nonnegative(),
  afcTrabajadorIndefinidoPct: z.number().nonnegative(),
  afcEmpleadorIndefinidoPct: z.number().nonnegative(),
  afcEmpleadorPlazoFijoPct: z.number().nonnegative(),
  gratificacionTopeImmFactor: z.number().positive(),
  parametrosDetalle: z.record(z.string(), laborParamDetailSchema),
  afps: z.array(z.object({ nombre: z.string().min(1), comisionPct: z.number().nonnegative() })).min(1),
  tramosSiiUtm: z
    .array(
      z.object({
        hastaUtm: z.number().positive().nullable(),
        factor: z.number().min(0).max(1),
        rebajaUtm: z.number().nonnegative(),
      }),
    )
    .min(2),
  jornadaLey21561: z
    .array(
      z.object({
        desde: isoDate,
        hasta: isoDate.nullable(),
        horasSemanales: z.number().positive(),
      }),
    )
    .min(1),
  afcPorcentajesIndefinido: z.array(z.number().nonnegative()).min(1),
  afcPorcentajesPlazoFijo: z.array(z.number().nonnegative()).min(1),
  afcFondoSolidarioTopes: z
    .array(
      z.object({
        mes: z.number().int().positive(),
        pct: z.number().nonnegative(),
        minClp: z.number().nonnegative(),
        maxClp: z.number().nonnegative(),
      }),
    )
    .min(1),
  feriadosLegales2026: z.array(isoDate),
})
export type LaborParamsSchemaType = z.infer<typeof laborParamsSchema>

export const changelogSchema = z.object({
  date: isoDate,
  sourceIds: z.array(sourceIdSchema),
  summary: z.string(),
  affectedPaths: z.array(z.string()),
})
export type ChangelogEntry = z.infer<typeof changelogSchema>

export const datasetFileSchema = z.object({
  /** Nombre de archivo estable en /datos/. */
  file: z.string().regex(/^[a-z0-9-]+\.csv$/),
  title: z.string(),
  description: z.string(),
  rows: z.number().int().nonnegative(),
  sourceIds: z.array(sourceIdSchema),
  license: z.string(),
  licenseUrl: z.url(),
  attribution: z.string(),
  temporalCoverage: z.string(),
  updatedAt: isoDate,
  methodAnchor: z.string(),
})
export type DatasetFile = z.infer<typeof datasetFileSchema>
