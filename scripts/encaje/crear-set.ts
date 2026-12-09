import { readFileSync, writeFileSync, mkdirSync } from "node:fs"
import path from "node:path"

// Arma los candidatos del set de evaluación del puntaje de encaje (data/eval/encaje-candidatos.json).
// No usa el puntaje: elige avisos por palabras del área de cada persona más distractores al azar,
// para que la etiqueta (relevante o no) la ponga alguien que no ve el cálculo.
// Uso: npx tsx scripts/encaje/crear-set.ts

interface SnapshotOffer {
  id: string
  sourceId: string
  title: string
  company: string
  regionSlug?: string
  comuna?: string
  modality?: string
  schedule?: string
  salary?: { min?: number; max?: number; currency?: string; period?: string }
  seniority?: string
  cargoSlug?: string
  ciuoCode?: string
  skills: string[]
  excerpt: string
  isInternationalRemote?: boolean
  availability?: string
  datePosted: string
}

export interface EvalPersona {
  id: string
  descripcion: string
  perfil: {
    roles: string[]
    skills: string[]
    years: number | null
    region: string
    comuna: string
    locationMode: "local" | "remoto" | "ambas"
    modality: "" | "presencial" | "hibrido" | "remoto"
    minSalary: number | null
    education: "" | "media" | "tecnica" | "universitaria" | "postgrado"
    english: "" | "basico" | "intermedio" | "avanzado"
  }
  campo: string
  cercano: string
}

const personas: EvalPersona[] = [
  {
    id: "dev-backend",
    descripcion: "Desarrolladora backend con 4 años en Python, Go y SQL. Vive en Santiago y acepta híbrido o remoto. Inglés intermedio.",
    perfil: { roles: ["Desarrolladora backend"], skills: ["Python", "Go", "SQL", "PostgreSQL", "Docker", "Git", "APIs REST"], years: 4, region: "metropolitana", comuna: "Ñuñoa", locationMode: "ambas", modality: "", minSalary: 1_800_000, education: "universitaria", english: "intermedio" },
    campo: "backend|back-end|desarrollador|developer|software engineer|golang|python|programador",
    cercano: "frontend|data engineer|devops|qa|soporte",
  },
  {
    id: "dev-frontend",
    descripcion: "Desarrollador frontend junior (2 años) con React, TypeScript y CSS. Santiago, prefiere remoto o híbrido.",
    perfil: { roles: ["Desarrollador frontend"], skills: ["React", "TypeScript", "JavaScript", "CSS", "HTML", "Git"], years: 2, region: "metropolitana", comuna: "Providencia", locationMode: "ambas", modality: "", minSalary: 1_200_000, education: "tecnica", english: "basico" },
    campo: "front-end|frontend|front end|react|angular|web developer|desarrollador web|ui developer|full ?stack",
    cercano: "backend|diseñ|ux|qa|mobile",
  },
  {
    id: "analista-datos",
    descripcion: "Analista de datos con 3 años: SQL, Power BI, Excel avanzado y algo de Python. Santiago, presencial o híbrido.",
    perfil: { roles: ["Analista de datos"], skills: ["SQL", "Power BI", "Excel avanzado", "Python", "Análisis de datos"], years: 3, region: "metropolitana", comuna: "Santiago", locationMode: "local", modality: "", minSalary: 1_300_000, education: "universitaria", english: "intermedio" },
    campo: "datos|data analyst|analytics|business intelligence|\\bbi\\b|power bi|analista de",
    cercano: "data engineer|financ|control de gestion|riesgo",
  },
  {
    id: "ejecutivo-ventas",
    descripcion: "Ejecutivo comercial con 5 años en ventas B2B en terreno, manejo de CRM y cartera de clientes. Santiago, presencial.",
    perfil: { roles: ["Ejecutivo comercial"], skills: ["Ventas", "CRM", "Negociación", "Prospección", "Atención al cliente", "Excel"], years: 5, region: "metropolitana", comuna: "Maipú", locationMode: "local", modality: "presencial", minSalary: 900_000, education: "tecnica", english: "" },
    campo: "ventas|vendedor|comercial|key account|account executive|asesor",
    cercano: "atencion al cliente|marketing|cobranza|call center",
  },
  {
    id: "contador",
    descripcion: "Contador auditor con 6 años: contabilidad general, IFRS, impuestos, SAP y Excel. Santiago, presencial.",
    perfil: { roles: ["Contador auditor"], skills: ["Contabilidad", "IFRS", "Impuestos", "SAP", "Excel avanzado", "Conciliaciones"], years: 6, region: "metropolitana", comuna: "Las Condes", locationMode: "local", modality: "", minSalary: 1_500_000, education: "universitaria", english: "basico" },
    campo: "contab|contador|auditor|tesorer|finanz|remuneraciones",
    cercano: "administrativ|riesgo|credito|cobranza",
  },
  {
    id: "soporte-ti",
    descripcion: "Técnico en informática con 2 años en soporte TI y mesa de ayuda: Windows, redes, Office 365 y atención a usuarios. Santiago.",
    perfil: { roles: ["Soporte TI"], skills: ["Soporte técnico", "Windows", "Redes", "Office 365", "Mesa de ayuda", "Active Directory"], years: 2, region: "metropolitana", comuna: "La Florida", locationMode: "local", modality: "presencial", minSalary: 700_000, education: "tecnica", english: "basico" },
    campo: "soporte|mesa de ayuda|helpdesk|help desk|tecnico|infraestructura|redes",
    cercano: "administrador de sistemas|devops|qa|ciberseguridad",
  },
  {
    id: "docente-electricidad",
    descripcion: "Técnico electricista con 8 años en mantención industrial que quiere hacer clases en un instituto técnico. Región Metropolitana o Biobío.",
    perfil: { roles: ["Docente de electricidad"], skills: ["Electricidad industrial", "Mantención", "Automatización", "Docencia", "Tableros eléctricos"], years: 8, region: "metropolitana", comuna: "", locationMode: "local", modality: "presencial", minSalary: null, education: "tecnica", english: "" },
    campo: "electric|mantencion|mantenimiento|automatizacion|energia",
    cercano: "docente|mecanic|instalaciones",
  },
  {
    id: "disenadora",
    descripcion: "Diseñadora gráfica con 3 años en marketing digital: Adobe Illustrator, Photoshop, Figma y redes sociales. Santiago, híbrido.",
    perfil: { roles: ["Diseñadora gráfica"], skills: ["Adobe Illustrator", "Photoshop", "Figma", "Redes sociales", "Diseño gráfico"], years: 3, region: "metropolitana", comuna: "Santiago", locationMode: "ambas", modality: "", minSalary: 900_000, education: "universitaria", english: "intermedio" },
    campo: "diseñ|disen|marketing|community|contenido|creativ|ux|ui",
    cercano: "comunicacion|publicidad|producto",
  },
  {
    id: "product-owner",
    descripcion: "Jefe de proyectos TI con 7 años, Scrum y Jira, ahora product owner. Santiago, híbrido.",
    perfil: { roles: ["Product owner", "Jefe de proyectos TI"], skills: ["Scrum", "Jira", "Gestión de proyectos", "Agile", "Product management"], years: 7, region: "metropolitana", comuna: "Las Condes", locationMode: "ambas", modality: "", minSalary: 2_500_000, education: "universitaria", english: "avanzado" },
    campo: "product owner|product manager|proyecto|project|scrum|jefe de|lider|lead",
    cercano: "analista funcional|consultor|qa",
  },
  {
    id: "rrhh",
    descripcion: "Analista de recursos humanos con 4 años en remuneraciones, selección y Excel. Santiago, presencial.",
    perfil: { roles: ["Analista de recursos humanos"], skills: ["Remuneraciones", "Reclutamiento", "Excel", "Legislación laboral", "Gestión de personas"], years: 4, region: "metropolitana", comuna: "Santiago", locationMode: "local", modality: "", minSalary: 1_000_000, education: "universitaria", english: "" },
    campo: "recursos humanos|rrhh|remuneraciones|reclut|personas|talento|seleccion",
    cercano: "administrativ|contab|docente",
  },
  {
    id: "ciberseguridad",
    descripcion: "Ingeniero en ciberseguridad con 5 años: SIEM, ISO 27001, gestión de vulnerabilidades y cloud. Santiago o remoto.",
    perfil: { roles: ["Ingeniero en ciberseguridad"], skills: ["Ciberseguridad", "SIEM", "ISO 27001", "Gestión de vulnerabilidades", "AWS", "Redes"], years: 5, region: "metropolitana", comuna: "", locationMode: "ambas", modality: "", minSalary: 2_000_000, education: "universitaria", english: "intermedio" },
    campo: "seguridad|ciberseguridad|security|soc\\b|pentest|riesgo tecnolog",
    cercano: "infraestructura|devops|cloud|redes",
  },
  {
    id: "practica-comercial",
    descripcion: "Estudiante de último año de ingeniería comercial buscando práctica o primer empleo. Excel y PowerPoint. Santiago.",
    perfil: { roles: ["Práctica ingeniería comercial"], skills: ["Excel", "PowerPoint", "Análisis financiero"], years: 0, region: "metropolitana", comuna: "", locationMode: "local", modality: "", minSalary: null, education: "universitaria", english: "intermedio" },
    campo: "practica|practicante|trainee|intern|junior|recien",
    cercano: "analista|comercial|asistente",
  },
  {
    id: "administrativa",
    descripcion: "Administrativa con 3 años en atención de público, Office y gestión documental. Santiago, presencial.",
    perfil: { roles: ["Administrativa"], skills: ["Microsoft Office", "Atención de público", "Gestión documental", "Excel"], years: 3, region: "metropolitana", comuna: "Puente Alto", locationMode: "local", modality: "presencial", minSalary: 600_000, education: "media", english: "" },
    campo: "administrativ|asistente|recepcion|secretari|atencion|ejecutivo de atencion|backoffice|back office",
    cercano: "bodega|cajer|logistic|reclamos",
  },
  {
    id: "data-engineer",
    descripcion: "Data engineer con 5 años: AWS, Spark, SQL, Python y Airflow. Prefiere remoto desde Chile. Inglés avanzado.",
    perfil: { roles: ["Data engineer"], skills: ["Python", "SQL", "Spark", "AWS", "Airflow", "ETL"], years: 5, region: "metropolitana", comuna: "", locationMode: "remoto", modality: "remoto", minSalary: 2_500_000, education: "universitaria", english: "avanzado" },
    campo: "data engineer|ingenier[oa] de datos|data platform|etl|big data|data|datos",
    cercano: "backend|cloud|devops|analytics",
  },
  {
    id: "docente-farmacia",
    descripcion: "Químico farmacéutico con 6 años en farmacia clínica que busca docencia en técnico en farmacia o salud.",
    perfil: { roles: ["Docente de farmacia"], skills: ["Farmacia", "Farmacología", "Docencia", "Salud pública"], years: 6, region: "metropolitana", comuna: "", locationMode: "local", modality: "presencial", minSalary: null, education: "universitaria", english: "" },
    campo: "farmac|quimic|salud|enfermer|nutricion|clinic",
    cercano: "docente|laboratorio|medic",
  },
]

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")

// Generador pseudoaleatorio con semilla: el set debe salir igual cada vez.
function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffle<T>(items: T[], rnd: () => number): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

const snapshotPath = path.resolve(process.cwd(), "data/generated/jobs-snapshot.json")
const snapshot = JSON.parse(readFileSync(snapshotPath, "utf8")) as { generatedAt: string; offers: SnapshotOffer[] }
const pool = snapshot.offers.filter((o) => o.availability !== "closed")
const rnd = mulberry32(20261208)
const POOL_SIZE = 20

const candidatos = personas.map((persona) => {
  const field = new RegExp(norm(persona.campo))
  const near = new RegExp(norm(persona.cercano))
  const text = (o: SnapshotOffer) => norm(`${o.title} ${o.excerpt}`)
  const inField = shuffle(pool.filter((o) => field.test(norm(o.title))), rnd)
  const inFieldText = shuffle(pool.filter((o) => !field.test(norm(o.title)) && field.test(text(o))), rnd)
  const nearField = shuffle(pool.filter((o) => near.test(norm(o.title)) && !field.test(norm(o.title))), rnd)
  const random = shuffle(pool, rnd)

  const chosen = new Map<string, SnapshotOffer>()
  const take = (list: SnapshotOffer[], n: number) => {
    for (const o of list) {
      if (chosen.size >= POOL_SIZE || n <= 0) break
      if (!chosen.has(o.id)) {
        chosen.set(o.id, o)
        n--
      }
    }
  }
  take(inField, 11)
  take(inFieldText, 3)
  take(nearField, 3)
  take(random, POOL_SIZE)

  return {
    persona,
    ofertas: shuffle([...chosen.values()], rnd).map((o) => ({
      id: o.id,
      sourceId: o.sourceId,
      title: o.title,
      company: o.company,
      regionSlug: o.regionSlug ?? null,
      comuna: o.comuna ?? null,
      modality: o.modality ?? null,
      schedule: o.schedule ?? null,
      salary: o.salary ?? null,
      seniority: o.seniority ?? null,
      cargoSlug: o.cargoSlug ?? null,
      ciuoCode: o.ciuoCode ?? null,
      skills: o.skills,
      excerpt: o.excerpt,
      isInternationalRemote: Boolean(o.isInternationalRemote),
      datePosted: o.datePosted,
    })),
  }
})

const out = path.resolve(process.cwd(), "data/eval/encaje-candidatos.json")
mkdirSync(path.dirname(out), { recursive: true })
writeFileSync(
  out,
  JSON.stringify(
    {
      creado: new Date().toISOString().slice(0, 10),
      snapshot: snapshot.generatedAt,
      nota: "Candidatos sin etiqueta. Las etiquetas viven en data/eval/encaje-etiquetas.json.",
      personas: candidatos,
    },
    null,
    1,
  ),
)
console.log(`Listo: ${candidatos.length} personas, ${candidatos.reduce((n, c) => n + c.ofertas.length, 0)} parejas → ${out}`)
