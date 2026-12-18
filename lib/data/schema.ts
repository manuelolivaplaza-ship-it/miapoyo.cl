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
  /** Correspondencia propia carrera → cargos, documentada en /metodologia#carreras y docs/mapeo-carreras-cargos.md. */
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
  /** Slug de la carrera genérica oficial en data/official/sies-carreras.json. */
  siesSlug: z.string().regex(/^[a-z0-9-]+$/).nullable().default(null),
  /** Nombre oficial de la carrera genérica en SIES (mifuturo.cl). */
  siesName: z.string().min(2).nullable().default(null),
  /** Área del conocimiento SIES. */
  siesArea: z.string().min(2).nullable().default(null),
  /** Confianza editorial de la correspondencia carrera -> cargos. */
  mappingConfidence: z.enum(["alta", "media", "baja"]).default("media"),
  /** Nota sobre criterios, excepciones o cobertura de la correspondencia. */
  mappingNote: z.string().nullable().default(null),
  /** Análisis interpretativo original de cifras SIES, duración, arancel y campo laboral. */
  analysisText: z.string().min(1),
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
  siesWarnAgeDays: z.number().int().positive().default(400),
  siesFailAgeDays: z.number().int().positive().default(450),
  siesMaxAgeDays: z.number().int().positive().default(450),
})
export type Thresholds = z.infer<typeof thresholdsSchema>

export const indexingConfigSchema = z.object({
  forceIndexCargos: z.array(z.string()),
  minCargosRegionHub: z.number().int().positive(),
  minRegionalBlocks: z.number().int().positive(),
  hysteresisDays: z.number().int().positive(),
  deindexBelowOffers: z.number().int().nonnegative(),
  deindexBelowRegion: z.number().int().nonnegative(),
  deindexBelowCompany: z.number().int().nonnegative(),
  minOffersRegionFacet: z.number().int().positive(),
  minOffersCargoFacet: z.number().int().positive(),
  minOffersCargoRegionFacet: z.number().int().positive(),
  minOffersComunaFacet: z.number().int().positive(),
  minCompanyActiveOffers: z.number().int().positive(),
  minCompaniesForHub: z.number().int().positive(),
  maxEmployerShare: z.number().positive().max(1),
  minBlocks: z.number().int().positive(),
  minInstitutionDetailForBlock: z.number().int().positive(),
  minActiveJobsForBlock: z.number().int().positive(),
  minAnalysisWords: z.number().int().positive(),
  minIndexableCareersForHub: z.number().int().positive(),
  minCareersForRanking: z.number().int().positive(),
  highEmployabilityMinPct: z.number().positive().max(100),
  careerHysteresisDays: z.number().int().positive(),
})
export type IndexingConfig = z.infer<typeof indexingConfigSchema>

export const siesInstitutionTypeSchema = z.enum(["cft", "ip", "universidad"])
export type SiesInstitutionType = z.infer<typeof siesInstitutionTypeSchema>

export const siesSourceFileMetaSchema = z.object({
  key: z.enum(["empleabilidad_ingresos", "estadisticas_carreras", "instituciones", "buscador_carreras"]),
  sourceId: z.literal("mifuturo-sies"),
  file: z.string().min(1),
  url: z.url(),
  page: z.url(),
  edition: z.string().min(1),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  downloadedAt: isoDate,
  rowCount: z.number().int().nonnegative(),
  genericCareerCount: z.number().int().nonnegative().nullable(),
})
export type SiesSourceFileMeta = z.infer<typeof siesSourceFileMetaSchema>

export const siesTuitionStatsSchema = z.object({
  edition: z.literal("2025-2026"),
  year: z.literal(2026),
  currency: z.literal("CLP"),
  ufReferenciaClp: z.number().positive(),
  ufConvertedCount: z.number().int().nonnegative(),
  sampleCount: z.number().int().nonnegative(),
  medianClp: z.number().nonnegative().nullable(),
  minClp: z.number().nonnegative().nullable(),
  maxClp: z.number().nonnegative().nullable(),
})
export type SiesTuitionStats = z.infer<typeof siesTuitionStatsSchema>

export const siesIncomeByYearSchema = z.object({
  year1: z.number().nonnegative().nullable(),
  year2: z.number().nonnegative().nullable(),
  year3: z.number().nonnegative().nullable(),
  year4: z.number().nonnegative().nullable(),
  year5: z.number().nonnegative().nullable(),
})
export type SiesIncomeByYear = z.infer<typeof siesIncomeByYearSchema>

export const siesIncomePercentilesSchema = z.object({
  p10: z.number().nonnegative().nullable(),
  p25: z.number().nonnegative().nullable(),
  p50: z.number().nonnegative().nullable(),
  p75: z.number().nonnegative().nullable(),
  p90: z.number().nonnegative().nullable(),
})
export type SiesIncomePercentiles = z.infer<typeof siesIncomePercentilesSchema>

const siesCountBreakdownSchema = z.object({
  women: z.number().int().nonnegative().nullable(),
  men: z.number().int().nonnegative().nullable(),
  total: z.number().int().nonnegative().nullable(),
})

export const siesStatRowSchema = z.object({
  siesId: z.number().int().positive().nullable(),
  institutionType: siesInstitutionTypeSchema,
  institutionTypeLabel: z.string().min(1),
  area: z.string().min(1),
  incomeAvgGrossMonthlyClp: siesIncomeByYearSchema,
  incomePricesMonth: isoMonth,
  incomeBasis: z.literal("bruto"),
  incomePercentiles1y: siesIncomePercentilesSchema,
  incomePercentiles5y: siesIncomePercentilesSchema,
  employability1y: z.number().min(0).max(1).nullable(),
  employability2y: z.number().min(0).max(1).nullable(),
  graduates2025: siesCountBreakdownSchema,
  formalDurationSemesters: z.number().nonnegative().nullable(),
  realDurationSemesters: z.number().nonnegative().nullable(),
  enrollment1y2026: siesCountBreakdownSchema,
  enrollmentTotal2026: siesCountBreakdownSchema,
  retention1yCohort2024: z.number().min(0).max(1).nullable(),
  retention2yCohort2024: z.number().min(0).max(1).nullable(),
  tuition2026: siesTuitionStatsSchema.nullable(),
})
export type SiesStatRow = z.infer<typeof siesStatRowSchema>

export const siesIncomeBracketSchema = z.object({
  label: z.string().min(1),
  minClp: z.number().nonnegative().nullable(),
  maxClp: z.number().nonnegative().nullable(),
  midpointClp: z.number().nonnegative().nullable(),
})
export type SiesIncomeBracket = z.infer<typeof siesIncomeBracketSchema>

export const siesInstitutionDetailSchema = z.object({
  institutionCode: z.string().min(1),
  institutionType: siesInstitutionTypeSchema,
  institutionTypeLabel: z.string().min(1),
  institutionName: z.string().min(1),
  accreditation: z.string().nullable(),
  accreditationYears: z.number().int().nonnegative().nullable(),
  accreditationStatus: z.string().nullable(),
  autonomy: z.string().nullable(),
  website: z.string().nullable(),
  area: z.string().min(1),
  programTitle: z.string().min(1),
  continuityOfStudiesPct: z.number().min(0).max(1).nullable(),
  retention1y: z.number().min(0).max(1).nullable(),
  realDurationSemesters: z.number().nonnegative().nullable(),
  employability1y: z.number().min(0).max(1).nullable(),
  employability2y: z.number().min(0).max(1).nullable(),
  income4yBracket: siesIncomeBracketSchema.nullable(),
  institutionMetrics2026: z
    .object({
      undergradEnrollment2026: z.number().int().nonnegative().nullable(),
      retention1yHistorical: z.number().min(0).max(1).nullable(),
      graduates2025: z.number().int().nonnegative().nullable(),
      formalDurationSemesters: z.number().nonnegative().nullable(),
      realDurationSemesters: z.number().nonnegative().nullable(),
    })
    .nullable(),
})
export type SiesInstitutionDetail = z.infer<typeof siesInstitutionDetailSchema>

export const siesGenericCareerSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  area: z.string().min(1),
  miapoyoSlug: z.string().regex(/^[a-z0-9-]+$/).nullable(),
  edition: z.literal("2026-2027"),
  pricesMonth: isoMonth,
  byInstitutionType: z.array(siesStatRowSchema),
  tuition2026: siesTuitionStatsSchema.nullable(),
  institutions: z.array(siesInstitutionDetailSchema),
})
export type SiesGenericCareer = z.infer<typeof siesGenericCareerSchema>

export const siesDatasetSchema = z.object({
  sourceId: z.literal("mifuturo-sies"),
  edition: z.literal("2026-2027"),
  tuitionEdition: z.literal("2025-2026"),
  pricesMonth: isoMonth,
  pricesMonthLabel: z.string().min(1),
  downloadedAt: isoDate,
  files: z.array(siesSourceFileMetaSchema),
  summary: z.object({
    genericCareersCount: z.number().int().nonnegative(),
    statRowsCount: z.number().int().nonnegative(),
    institutionDetailRowsCount: z.number().int().nonnegative(),
    institutionsMasterCount: z.number().int().nonnegative(),
    careerOfferingsRowsCount: z.number().int().nonnegative(),
  }),
  careers: z.array(siesGenericCareerSchema),
})
export type SiesDataset = z.infer<typeof siesDatasetSchema>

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
