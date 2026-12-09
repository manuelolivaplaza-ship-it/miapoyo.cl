import { createHash } from "node:crypto"
import cargosJson from "@/data/official/cargos.json"
import { normalize } from "./dictionary"

// Normaliza títulos de cargo a CIUO-08 (la clasificación chilena de ocupaciones, equivalente a
// ISCO-08 y por lo tanto enlazable con ESCO). Primero la taxonomía oficial de MiApoyo
// (data/official/cargos.json) y después un diccionario de títulos frecuentes en avisos chilenos.

interface OccupationRef {
  code: string
  label: string
}

const TITLES: [string, string, string[]][] = [
  ["1120", "Gerencia general", ["gerente general", "country manager", "ceo", "director ejecutivo", "directora ejecutiva"]],
  ["1211", "Gerencia de finanzas", ["jefe de administracion y finanzas", "jefa de administracion y finanzas", "director de gestion corporativa y finanzas", "subgerente de administracion y finanzas", "gerente de finanzas", "gerente financiero", "subgerente de finanzas", "cfo", "head of finance", "finance manager"]],
  ["1212", "Gerencia de personas", ["hr director", "director de personas", "people operations manager", "gerente de personas", "gerente de recursos humanos", "hr manager", "head of people", "jefe de personas", "jefa de personas"]],
  ["1221", "Gerencia comercial y de ventas", ["jefe comercial", "jefa comercial", "supervisor de ventas", "supervisora de ventas", "business development manager", "partnerships manager", "bdm", "gerente comercial", "jefe de ventas", "jefa de ventas", "head of sales", "sales director", "key account director", "director comercial", "directora comercial", "sales manager", "gerente de ventas"]],
  ["1222", "Gerencia de marketing", ["gerente de marketing", "jefe de marketing", "jefa de marketing", "head of marketing", "marketing manager"]],
  ["1324", "Jefatura de logística", ["jefe de logistica", "jefa de logistica", "jefe de operaciones y logistica", "jefa de operaciones y logistica", "jefe de bodega", "jefa de bodega", "supply chain manager", "gerente de operaciones"]],
  ["1330", "Gerencia de tecnología", ["subgerente de sistemas", "lider ti", "chief product officer", "cpo", "jefe unidad infraestructura", "gerente de tecnologia", "gerente de ti", "jefe de ti", "jefa de ti", "cto", "head of engineering", "engineering manager", "director de tecnologia", "jefe de desarrollo", "jefa de desarrollo"]],
  ["1342", "Jefatura de servicios de salud", ["jefe de servicio clinico", "jefa de servicio clinico", "director medico"]],
  ["1345", "Dirección académica", ["director academico", "directora academica", "jefe de carrera", "jefa de carrera", "director de escuela", "jefe de programa", "jefa de programa", "coordinador academico", "coordinadora academica"]],
  ["2114", "Geología", ["geologo", "geologa", "geologist"]],
  ["2120", "Ciencia de datos y estadística", ["estudios actuariales", "ingeniero de estudios actuariales", "ingeniero junior ia", "data scientist", "cientifico de datos", "cientifica de datos", "estadistico", "estadistica", "actuario", "machine learning engineer", "ml engineer", "ai engineer", "ingeniero de machine learning", "ingeniero de ia"]],
  ["2141", "Ingeniería industrial", ["ingenieria civil industrial", "ingenieria industrial", "excelencia operacional", "ingeniero planificacion", "ingeniera planificacion", "control de procesos", "control procesos", "analista especialista de procesos", "ingeniero civil industrial", "ingeniera civil industrial", "ingeniero industrial", "ingeniera industrial", "ingeniero de procesos", "ingeniera de procesos", "ingeniero de mejora continua"]],
  ["2142", "Ingeniería civil y construcción", ["geotecnico", "geotecnica", "ingeniero geotecnico", "ingeniero civil en obras", "ingeniero civil estructural", "ingeniero de obras", "ingeniero en construccion", "constructor civil", "constructora civil", "ingeniero civil"]],
  ["2144", "Ingeniería mecánica", ["ingeniero mecanico", "ingeniera mecanica", "ingeniero de mantenimiento", "ingeniero de mantencion", "ingeniera de mantenimiento"]],
  ["2146", "Ingeniería en minas", ["perforacion y tronadura", "sondaje", "mantenimiento sondaje", "ingeniero de minas", "ingeniera de minas", "ingeniero civil de minas", "ingeniero en minas", "metalurgista"]],
  ["2151", "Ingeniería eléctrica", ["ingeniero electrico", "ingeniera electrica", "ingeniero electricista", "ingeniero en electricidad"]],
  ["2152", "Ingeniería electrónica", ["ingeniero electronico", "ingeniera electronica", "ingeniero en automatizacion", "ingeniero de automatizacion"]],
  ["2161", "Arquitectura", ["arquitecto", "arquitecta"]],
  ["2166", "Diseño gráfico y multimedia", ["disenador grafico", "disenadora grafica", "disenador multimedia", "disenadora multimedia", "graphic designer", "disenador ux", "disenadora ux", "ux designer", "ui designer", "product designer", "disenador ux ui", "motion designer", "disenador", "disenadora"]],
  ["2654", "Edición audiovisual", ["editor de video", "editora de video", "video editor", "editor audiovisual", "editora audiovisual", "productor audiovisual", "camarografo"]],
  ["2211", "Medicina", ["medico", "medica", "medico cirujano", "medica cirujana", "physician"]],
  ["2212", "Tecnología médica", ["tecnologo medico", "tecnologa medica"]],
  ["2221", "Enfermería", ["enfermero", "enfermera", "enfermero clinico", "enfermera clinica", "registered nurse", "nurse"]],
  ["2262", "Química farmacéutica", ["quimico farmaceutico", "quimica farmaceutica", "farmaceutico", "farmaceutica", "pharmacist"]],
  ["2263", "Prevención de riesgos", ["prevencion de riesgos", "seguridad y salud ocupacional", "seguridad ocupacional", "tecnico en prevencion de riesgos", "tecnico prevencion de riesgos", "asesor de prevencion de riesgos", "asesora de prevencion de riesgos", "asesor prevencion de riesgos", "prevencionista", "prevencionista de riesgos", "ingeniero en prevencion de riesgos", "ingeniera en prevencion de riesgos", "experto en prevencion de riesgos", "hse", "encargado de prevencion"]],
  ["2264", "Kinesiología", ["kinesiologo", "kinesiologa", "fisioterapeuta"]],
  ["2265", "Nutrición", ["nutricionista"]],
  ["2310", "Docencia en educación superior", ["docente", "profesor universitario", "profesora universitaria", "academico", "academica", "profesor de educacion superior"]],
  ["2320", "Formación técnica y capacitación", ["instructor", "instructora", "relator", "relatora", "capacitador", "capacitadora", "facilitador", "facilitadora"]],
  ["2330", "Docencia en enseñanza media", ["profesor de educacion media", "profesora de educacion media", "profesor de matematica", "profesor de lenguaje", "profesor de ingles", "profesora de ingles", "profesor de historia", "profesor de ciencias"]],
  ["2341", "Docencia en educación básica", ["profesor de educacion basica", "profesora de educacion basica", "profesor basico", "profesora basica"]],
  ["2342", "Educación parvularia", ["educadora de parvulos", "educador de parvulos", "educadora parvularia"]],
  ["2352", "Educación diferencial", ["educadora diferencial", "profesor diferencial", "profesora diferencial", "psicopedagogo", "psicopedagoga"]],
  ["2411", "Contabilidad y auditoría", ["contabilidad", "especialista de contabilidad", "coordinador de contabilidad", "analista de contabilidad", "profesional en contabilidad", "corporate accounting", "accounting supervisor", "accounting trainee", "accounting", "contador", "contadora", "contador auditor", "contadora auditora", "contador general", "contadora general", "auditor", "auditora", "analista contable", "jefe de contabilidad", "jefa de contabilidad", "accountant", "accounting manager"]],
  ["2412", "Asesoría financiera", ["asesor financiero", "asesora financiera", "asesor de inversiones", "asesora de inversiones", "ejecutivo de inversiones", "ejecutiva de inversiones", "asesor inmobiliario", "asesora inmobiliaria"]],
  ["2413", "Análisis financiero y de riesgo", ["credit risk", "riesgo y credito", "fx structurer", "investment associate", "research analyst", "analista control de costos", "control de costos", "estrategias de inversion", "asset management", "wealth management", "analista financiero", "analista financiera", "analista de riesgo", "analista de credito", "analista de finanzas", "controller", "analista de control de gestion", "tesorero", "tesorera", "analista de inversiones", "analista de estrategias de inversion", "financial analyst", "credit analyst", "risk analyst", "subgerente de riesgo"]],
  ["2421", "Gestión de proyectos y procesos", ["lider de proyecto", "lider de proyectos", "project engineer", "project management", "pm operaciones", "ingeniero de proyectos ti", "ingeniera de proyectos ti", "jefe proyectos", "jefa proyectos", "jefe de contrato", "jefa de contrato", "operations specialist", "operations administrator", "product owner", "product manager", "scrum master", "jefe de proyectos", "jefa de proyectos", "jefe de proyecto", "jefa de proyecto", "project manager", "analista de pmo", "pmo", "analista de procesos", "consultor de procesos", "consultora de procesos", "agile coach", "delivery manager", "program manager", "coordinador de proyectos", "coordinadora de proyectos", "consultor", "consultora"]],
  ["2423", "Recursos humanos", ["human resources generalist", "hr generalist", "especialista compensacion", "especialista en compensaciones", "analista de cultura", "reclutamiento y seleccion", "people operations", "analista de recursos humanos", "analista de rrhh", "analista de personas", "reclutador", "reclutadora", "recruiter", "analista de seleccion", "talent acquisition", "business partner", "hrbp", "psicologo laboral", "psicologa laboral", "especialista en reclutamiento", "people partner"]],
  ["2424", "Capacitación y desarrollo", ["coordinador de capacitacion", "coordinadora de capacitacion", "analista de capacitacion", "especialista en capacitacion", "encargado de capacitacion", "encargada de capacitacion", "analista de desarrollo organizacional"]],
  ["2431", "Marketing", ["social media", "social media manager", "media buyer", "paid search", "google ads specialist", "meta ads specialist", "brand manager", "brand coordinator", "demand generation", "paid social", "content strategist", "director de marketing", "directora de marketing", "analista de marketing", "especialista en marketing", "marketing digital", "ejecutivo de marketing", "ejecutiva de marketing", "community manager", "growth", "performance marketer", "marketing specialist", "coordinador de marketing", "coordinadora de marketing", "marketing coordinator", "outbound marketing"]],
  ["2432", "Comunicaciones", ["prensa y comunicaciones", "comunicaciones", "marketing communications", "communications coordinator", "coordinador de comunicaciones", "coordinadora de comunicaciones", "encargado de comunicaciones", "encargada de comunicaciones", "comunicaciones internas", "relacionador publico", "relacionadora publica"]],
  ["2433", "Ventas técnicas", ["ingeniero de ventas", "ingeniera de ventas", "visitador medico", "visitadora medica", "representante medico", "ingeniero comercial de ventas tecnicas", "sales engineer"]],
  ["2434", "Ventas de tecnología", ["software sales", "ventas de software", "especialista en venta de software"]],
  ["2511", "Análisis de sistemas y datos", ["it analyst", "analista ti", "especialista de integracion sap", "profesional erp sap", "consultor sap", "consultora sap", "implementador de sistemas", "implementadora de sistemas", "analista de sistemas", "analista funcional", "arquitecto de software", "arquitecta de software", "arquitecto de soluciones", "arquitecta de soluciones", "solutions architect", "analista de datos", "data analyst", "analista bi", "bi analyst", "analista de inteligencia de negocios", "business intelligence", "analytics", "data consultant", "analista de negocio", "business analyst", "technical product analyst"]],
  ["2512", "Desarrollo de software", ["flutter engineer", "flutter", "forward deployed engineer", "software engineers", "ingeniero de integracion", "ingeniera de integracion", "especialista desarrollo software", "practica tecnologia programacion", "programacion", "ingeniero de aplicaciones", "desarrollador de software", "desarrolladora de software", "desarrollador", "desarrolladora", "developer", "programador", "programadora", "ingeniero de software", "ingeniera de software", "software engineer", "backend", "back end", "back-end", "full stack", "fullstack", "full-stack", "mobile developer", "desarrollador mobile", "tech lead", "lider tecnico", "lider tecnica", "salesforce developer", "abap developer"]],
  ["2513", "Desarrollo web y frontend", ["frontend", "front end", "front-end", "desarrollador web", "desarrolladora web", "web developer", "frontend developer", "maquetador", "maquetadora"]],
  ["2519", "Calidad de software (QA)", ["qa", "analista qa", "tester", "quality assurance", "automatizador de pruebas", "qa engineer", "qa automation"]],
  ["2521", "Ingeniería de datos y bases de datos", ["data engineer", "ingeniero de datos", "ingeniera de datos", "administrador de bases de datos", "dba", "database administrator", "data platform", "analytics engineer", "big data"]],
  ["2522", "Infraestructura, cloud y DevOps", ["cloud technical lead", "administrador de plataformas", "administradora de plataformas", "administrador de respaldo", "administradora de respaldo", "devops", "sre", "site reliability", "ingeniero cloud", "ingeniera cloud", "cloud engineer", "ingeniero de infraestructura", "ingeniera de infraestructura", "platform engineer", "administrador de sistemas", "administradora de sistemas", "system administrator", "systems administrator", "administrador de servidores", "administradora de servidores", "sysadmin"]],
  ["2523", "Redes y telecomunicaciones", ["administrador de telecomunicaciones", "voip engineer", "radiocomunicaciones", "especialista en redes", "ingeniero de redes", "ingeniera de redes", "network engineer", "administrador de redes", "ingeniero de telecomunicaciones"]],
  ["2529", "Ciberseguridad", ["information security specialist", "fraud prevention", "defense center", "ciberseguridad", "ingeniero en ciberseguridad", "especialista en ciberseguridad", "analista de seguridad de la informacion", "analista de ciberseguridad", "security engineer", "analista soc", "soc analyst", "pentester", "seguridad de la informacion", "seguridad informatica", "security analyst", "cybersecurity"]],
  ["2611", "Abogacía", ["abogado", "abogada", "asesor legal", "asesora legal", "legal counsel", "fiscal"]],
  ["2634", "Psicología", ["psicologo", "psicologa", "psicologo clinico", "psicologa clinica"]],
  ["2635", "Trabajo social", ["trabajador social", "trabajadora social", "asistente social"]],
  ["2642", "Periodismo y contenidos", ["periodista", "redactor", "redactora", "editor de contenidos", "editora de contenidos", "content writer", "copywriter", "content manager"]],
  ["2643", "Traducción", ["traductor", "traductora", "interprete", "translator", "linguist"]],
  ["3113", "Técnico electricista", ["tecnico electrico", "tecnica electrica", "tecnico electricista", "tecnico en electricidad", "electrico de mantencion", "tecnico electrico de mantencion"]],
  ["3114", "Técnico en electrónica", ["tecnico electronico", "tecnico en electronica", "tecnico en automatizacion", "instrumentista"]],
  ["3115", "Técnico mecánico y de mantención", ["mantenedor", "mantenedora", "operador mantenedor", "tecnico o&m", "tecnico lider o&m", "jefe mantenimiento", "jefa mantenimiento", "jefe de mantenimiento", "confiabilidad", "monitoreo de condiciones", "comisionamiento", "auxiliar de mantencion", "jefe de instrumentacion", "tecnicos mecanicos", "jefe servicio tecnico", "jefa servicio tecnico", "tecnico mecanico", "tecnico en mantenimiento", "tecnico de mantencion", "tecnico de mantenimiento", "tecnico en mantencion", "planificador de mantenimiento", "planificador de mantencion", "encargado de mantencion", "encargada de mantencion", "supervisor de mantencion", "supervisor de mantenimiento"]],
  ["3119", "Técnicos de terreno", ["servicios de campo", "ingeniero servicios de campo", "tecnico c", "tecnica c", "tecnico de servicio", "tecnico de terreno", "tecnico de campo", "tecnico de servicio de campo", "tecnico b", "tecnico a"]],
  ["3122", "Supervisión de producción y operaciones", ["supervisor de produccion", "supervisora de produccion", "jefe de turno", "jefa de turno", "supervisor de planta", "supervisor de operaciones", "supervisora de operaciones", "jefe de operaciones", "jefa de operaciones"]],
  ["3123", "Supervisión de obras", ["jefe de obra", "jefa de obra", "supervisor de obra", "capataz", "jefe de terreno"]],
  ["3213", "Técnico en farmacia", ["tecnico en farmacia", "auxiliar de farmacia", "tecnico de farmacia"]],
  ["3221", "Técnico en enfermería", ["tens", "tecnico en enfermeria", "tecnica en enfermeria", "tecnico paramedico", "paramedico", "paramedica"]],
  ["3313", "Asistencia contable", ["asistente contable", "auxiliar contable", "asistente de contabilidad", "administrativo contable", "administrativa contable"]],
  ["3322", "Ejecutivos comerciales", ["preventa", "presales", "presales consultant", "ejecutivo de preventa", "ejecutiva de preventa", "payment consultant", "insurance agent", "asesor de viajes", "asesora de viajes", "ejecutivo comercial", "ejecutiva comercial", "ejecutivo de ventas", "ejecutiva de ventas", "asesor comercial", "asesora comercial", "key account", "kam", "account executive", "account manager", "sales executive", "business developer", "desarrollo de negocios", "business development", "representante de ventas", "ejecutivo de cuentas", "ejecutiva de cuentas", "asesor de ventas", "asesora de ventas", "sales representative", "sdr", "bdr", "sales development representative", "sales development", "sales specialist", "hunter", "sales intern", "asesor de inversiones inmobiliarias", "asesora de inversiones inmobiliarias"]],
  ["3323", "Compras", ["adquisiciones", "jefe de adquisiciones", "jefa de adquisiciones", "abastecimiento y compras", "abastecimiento", "planificacion abastecimiento", "comprador", "compradora", "analista de compras", "asistente de compras", "jefe de compras", "jefa de compras", "encargado de compras", "encargada de compras"]],
  ["3331", "Comercio exterior", ["comercio exterior", "importaciones", "agencia de aduana", "encargado de comercio exterior", "encargada de comercio exterior", "asistente de importaciones", "agente de aduanas", "asistente de comercio exterior", "analista de comercio exterior", "ejecutivo de comercio exterior"]],
  ["3343", "Asistencia ejecutiva", ["asistente ejecutiva", "asistente ejecutivo", "secretaria ejecutiva", "asistente de gerencia", "executive assistant"]],
  ["3411", "Asistencia jurídica", ["procurador", "procuradora", "paralegal", "asistente legal", "asistente juridico", "asistente juridica"]],
  ["3434", "Cocina profesional", ["chef", "jefe de cocina", "jefa de cocina", "sous chef"]],
  ["3512", "Soporte informático", ["support engineer", "technical support", "technical support consultant", "junior support process engineer", "soporte ti", "soporte tecnico", "soporte informatico", "mesa de ayuda", "help desk", "helpdesk", "service desk", "tecnico informatico", "tecnica informatica", "tecnico de soporte", "tecnica de soporte", "analista de soporte", "soporte n1", "soporte n2", "soporte n3", "it support", "soporte"]],
  ["3513", "Técnico en redes", ["tecnico en redes", "tecnico de redes", "tecnico en telecomunicaciones"]],
  ["4110", "Administración y oficina", ["asistente de operaciones", "auxiliar de servicios generales", "medical records clerk", "administrativo", "administrativa", "auxiliar administrativo", "auxiliar administrativa", "asistente administrativo", "asistente administrativa", "backoffice", "back office", "administrativo de produccion", "administrativa de produccion", "administrativo de ventas", "administrativa de ventas"]],
  ["4120", "Secretariado", ["secretaria", "secretario"]],
  ["4132", "Digitación", ["digitador", "digitadora", "data entry"]],
  ["4214", "Cobranza", ["ejecutivo de cobranza", "ejecutiva de cobranza", "gestor de cobranza", "gestora de cobranza", "cobranza", "cobranzas"]],
  ["4222", "Contact center", ["call center", "contact center", "teleoperador", "teleoperadora", "ejecutivo telefonico", "ejecutiva telefonica", "agente de contact center"]],
  ["4225", "Atención al cliente", ["customer support", "customer support agent", "customer care", "customer care agent", "customer experience", "onboarding specialist", "ejecutivo de atencion al cliente", "ejecutiva de atencion al cliente", "atencion al cliente", "servicio al cliente", "customer service", "customer success", "ejecutivo de servicio", "ejecutiva de servicio", "anfitrion de servicio", "anfitriona de servicio", "ejecutivo de atencion", "ejecutiva de atencion", "ejecutivo de reclamos", "ejecutiva de reclamos", "administrativo reclamos", "administrativa reclamos", "administrativo de reclamos"]],
  ["4226", "Recepción", ["receptionist", "veterinary receptionist", "recepcionista"]],
  ["4313", "Remuneraciones", ["remuneraciones", "administrativo de remuneraciones", "administrativa de remuneraciones", "analista de remuneraciones", "payroll"]],
  ["4321", "Bodega e inventario", ["bodeguero", "bodeguera", "auxiliar de bodega", "encargado de bodega", "encargada de bodega", "asistente de bodega", "operario de bodega", "operaria de bodega", "analista de inventario", "operador logistico", "operadora logistica"]],
  ["4322", "Planificación de producción", ["planificador de produccion", "planificadora de produccion"]],
  ["4323", "Transporte y despacho", ["logistics coordinator", "planificacion transporte", "jefe planificacion transporte", "analista de distribucion", "coordinador de transporte", "coordinadora de transporte", "despachador", "despachadora", "administrativo expedicion", "administrativa expedicion", "coordinador de despacho", "coordinadora de despacho"]],
  ["4416", "Asistencia de recursos humanos", ["asistente de recursos humanos", "asistente de rrhh", "asistente de personas"]],
  ["5120", "Cocina", ["cocinero", "cocinera", "maestro de cocina", "maestra de cocina"]],
  ["5131", "Garzones y meseros", ["garzon", "garzona", "mesero", "mesera"]],
  ["5132", "Barra", ["barista", "bartender"]],
  ["5153", "Conserjería", ["conserje", "mayordomo"]],
  ["5223", "Vendedores", ["vendedor", "vendedora", "promotor", "promotora", "asesor de tienda", "asesora de tienda"]],
  ["5230", "Cajeros", ["cajero", "cajera"]],
  ["5321", "Cuidado de pacientes", ["cuidador", "cuidadora", "asistente de cuidado"]],
  ["5414", "Seguridad privada", ["guardia", "guardia de seguridad", "vigilante", "supervisor de seguridad"]],
  ["7115", "Carpintería", ["carpintero", "carpintera"]],
  ["7126", "Gasfitería", ["gasfiter", "plomero"]],
  ["7212", "Soldadura", ["soldador", "soldadora"]],
  ["7231", "Mecánica automotriz", ["mecanico", "mecanica", "mecanico automotriz"]],
  ["7233", "Mecánica de maquinaria", ["mecanico de mantencion", "mecanico industrial", "mecanico de equipos pesados", "mecanico de maquinaria"]],
  ["7411", "Electricistas", ["electricista", "electrico", "electrica"]],
  ["8189", "Operación de plantas y máquinas", ["operador de maquina", "operadora de maquina", "maquinista", "operador de planta", "operadora de planta", "operador de maquinaria", "operador de equipos", "operador de proceso", "operadora de proceso"]],
  ["8322", "Conductores", ["conductor", "conductora", "chofer"]],
  ["8332", "Conductores de camión", ["conductor de camion", "chofer de camion", "conductor clase a", "chofer clase a"]],
  ["8344", "Grúa horquilla", ["operador de grua horquilla", "gruero", "operador de montacargas"]],
  ["2145", "Ingeniería química", ["ingenieria quimica","ingeniero quimico","ingeniera quimica"]],
  ["8111", "Operación minera", ["operador mina","operadora mina","operadoras es mina","operadores mina","mina rajo","mina subterranea","motoniveladora","tractor oruga","operador de equipos mineros"]],
  ["9112", "Aseo", ["auxiliar de aseo", "personal de aseo", "aseo", "limpieza", "camarera de piso"]],
  ["9329", "Operarios de producción", ["auxiliar de produccion", "auxiliar de producción por temporada", "operario", "operaria", "operario de produccion", "operaria de produccion", "ayudante de produccion", "manipulador de alimentos"]],
  ["9333", "Carga y descarga", ["pioneta", "peoneta", "cargador"]],
  ["9334", "Reposición", ["reponedor", "reponedora"]],
  ["9412", "Ayudantes de cocina", ["ayudante de cocina", "auxiliar de cocina"]],
  ["9621", "Reparto", ["repartidor", "repartidora", "delivery", "mensajero", "mensajera"]],
]

interface CargoJson {
  slug: string
  name: string
  synonyms: string[]
  ciuo?: { code: string; name: string } | null
}

const cargos = cargosJson as CargoJson[]
const aliasToOccupation: [string, OccupationRef & { source: "cargo" | "titulo" }][] = []
const labelByCode = new Map<string, string>()

for (const cargo of cargos) {
  if (!cargo.ciuo?.code) continue
  for (const alias of [cargo.name, ...cargo.synonyms]) {
    const a = normalize(alias)
    if (a) aliasToOccupation.push([a, { code: cargo.ciuo.code, label: cargo.name, source: "cargo" }])
  }
}
for (const [code, label, aliases] of TITLES) {
  labelByCode.set(code, label)
  for (const alias of aliases) {
    const a = normalize(alias)
    if (a) aliasToOccupation.push([a, { code, label, source: "titulo" }])
  }
}
aliasToOccupation.sort((a, b) => b[0].length - a[0].length)

/** Huella del diccionario de ocupaciones: si cambia, la ingesta reprocesa las ofertas. */
export const OCCUPATIONS_FINGERPRINT = createHash("sha256")
  .update(JSON.stringify(aliasToOccupation.map(([a, r]) => [a, r.code])))
  .digest("base64url")
  .slice(0, 12)

export function occupationLabel(code: string | null | undefined): string | null {
  if (!code) return null
  return labelByCode.get(code) ?? cargos.find((c) => c.ciuo?.code === code)?.name ?? null
}

/** Quita marcas de género y ruido típico de títulos de avisos («Analista (a)», «Ejecutivo/a»). */
export function cleanTitle(title: string): string {
  return normalize(
    title
      .replace(/\(\s*a\s*\)|\/\s*a\b|\(\s*o\s*\)|\/\s*o\b|\(\s*e\s*\)|\/\s*e\b/gi, " ")
      .replace(/[|–—-]/g, " ")
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, " "),
  )
}

const WEAK_ALIASES = new Set(["comunicaciones", "contabilidad", "accounting", "programacion", "abastecimiento", "importaciones", "control de costos", "operations specialist", "flutter", "consultor", "consultora", "soporte", "growth", "analytics", "delivery", "hunter", "especialista", "coordinador", "coordinadora", "business intelligence", "big data", "pmo", "backend", "back end", "frontend", "front end", "full stack", "fullstack"])

function matchOccupation(text: string): (OccupationRef & { source: "cargo" | "titulo" }) | null {
  const padded = ` ${cleanTitle(text)} `
  // En castellano el cargo va primero («Conductor administrativo» es un conductor):
  // gana el alias que aparece antes y, a igual posición, el más largo.
  // Los alias genéricos («consultor», «soporte») solo cuentan si no hay uno específico.
  let best: { at: number; weak: boolean; ref: OccupationRef & { source: "cargo" | "titulo" } } | null = null
  for (const [alias, ref] of aliasToOccupation) {
    const at = padded.indexOf(` ${alias} `)
    if (at < 0) continue
    const weak = WEAK_ALIASES.has(alias)
    if (best === null || (best.weak && !weak) || (best.weak === weak && at < best.at)) best = { at, weak, ref }
  }
  return best?.ref ?? null
}

const TITLE_SEGMENTS = /\s[-–—|]\s|[|(,:]/
const withoutGender = (title: string) => title.replace(/\(\s*[aoe]\s*\)|\/\s*[aoe]\b/gi, "")

/**
 * Encuentra la ocupación del título. Primero mira el primer tramo: en «SDR - Cybersecurity»
 * el cargo es SDR, no ciberseguridad.
 */
export function occupationForTitle(title: string): (OccupationRef & { source: "cargo" | "titulo" }) | null {
  const clean = withoutGender(title)
  const head = clean.split(TITLE_SEGMENTS)[0] ?? clean
  return (head.trim() && head !== clean ? matchOccupation(head) : null) ?? matchOccupation(clean)
}

const TEACHING_CODES = new Set(["2310", "2320", "2330", "2341", "2342", "1345"])

/** Segunda ocupación del título, si el resto nombra otra («Gerente de Finanzas - Contador»). */
export function secondaryOccupationForTitle(title: string): string | null {
  const main = occupationForTitle(title)
  // En «Docente - Desarrollo Fullstack» lo que sigue es el ramo, no otro cargo.
  if (main && TEACHING_CODES.has(main.code)) return null
  for (const part of withoutGender(title).split(TITLE_SEGMENTS).slice(1)) {
    const occ = matchOccupation(part)
    if (occ && occ.code !== main?.code) return occ.code
  }
  return null
}

/** Ocupaciones vecinas que la jerarquía CIUO no junta (soporte TI → administración de sistemas). */
const ADJACENT: [string, string[]][] = [
  ["3512", ["2522", "2523", "3513", "2529"]],
  ["3513", ["2523", "2522"]],
  ["2511", ["2521", "2120", "2413", "2421"]],
  ["2512", ["2513", "2519", "2522", "2521", "2511"]],
  ["2513", ["2512", "2166"]],
  ["2521", ["2120", "2511", "2512", "2522"]],
  ["2522", ["2523", "2529", "2512", "3512"]],
  ["2529", ["2522", "2523"]],
  ["2411", ["2413", "3313", "2412"]],
  ["2413", ["2411", "2412", "2511"]],
  ["3322", ["2433", "2434", "1221", "4225", "2412", "5223"]],
  ["4110", ["4225", "4222", "4120", "3343", "4132", "4323"]],
  ["4225", ["4222", "4110", "3322"]],
  ["2166", ["2431", "2432", "2642", "2513"]],
  ["2431", ["2166", "2432", "1222", "3322"]],
  ["2421", ["1330", "2511"]],
  ["2423", ["4313", "4416", "2424", "1212"]],
  ["4313", ["2423", "3313", "4416"]],
  ["3113", ["7411", "3115", "2151"]],
  ["3115", ["7233", "3113", "2144"]],
  ["2310", ["2320", "2330"]],
  ["2320", ["2310"]],
]
const adjacency = new Map<string, Set<string>>()
for (const [a, list] of ADJACENT) {
  for (const b of list) {
    if (!adjacency.has(a)) adjacency.set(a, new Set())
    if (!adjacency.has(b)) adjacency.set(b, new Set())
    adjacency.get(a)!.add(b)
    adjacency.get(b)!.add(a)
  }
}

export function adjacentOccupations(a: string, b: string): boolean {
  return adjacency.get(a)?.has(b) ?? false
}

export function occupationForCargoSlug(slug: string | null | undefined): OccupationRef | null {
  if (!slug) return null
  const cargo = cargos.find((c) => c.slug === slug)
  return cargo?.ciuo?.code ? { code: cargo.ciuo.code, label: cargo.name } : null
}

/** Palabras de un cargo que no dicen nada del tema («analista», «jefe», «de»…). */
const GENERIC_ROLE_WORDS = new Set(
  (
    "de del la las los el en y o para con a al un una senior junior semi sr ssr jr lead lider practica practicante " +
    "trainee intern analista analyst ingeniero ingeniera engineer jefe jefa head manager gerente subgerente director directora " +
    "ejecutivo ejecutiva asistente auxiliar tecnico tecnica especialista specialist coordinador coordinadora encargado encargada " +
    "supervisor supervisora profesional docente profesor profesora instructor instructora relator relatora consultor consultora " +
    "administrativo administrativa operador operadora desarrollador desarrolladora developer staff principal civil chile remoto " +
    "remote hibrido presencial sede jornada diurna vespertina campus plazo fijo reemplazo software sw ti it tecnologia " +
    "tecnologias area empresa importante lider rubro sector nacional"
  ).split(" "),
)

const TOKEN_EQUIVALENTS: Record<string, string> = {
  data: "datos",
  sales: "ventas",
  security: "seguridad",
  marketing: "marketing",
  software: "software",
  nurse: "enfermer",
  teacher: "docen",
  accounting: "contab",
  accountant: "contab",
  pharmacy: "farmac",
  electrical: "electr",
  maintenance: "manten",
  mantencion: "manten",
  mantenimiento: "manten",
  design: "disen",
  designer: "disen",
  people: "personas",
  payroll: "remuneraciones",
  logistics: "logist",
  cloud: "cloud",
  frontend: "front",
  backend: "back",
}

/** Raíz corta para comparar temas («electricidad» y «eléctricas» → «electr»). */
export function topicStem(word: string): string {
  const w = TOKEN_EQUIVALENTS[word] ?? word
  return w.length > 6 ? w.slice(0, 6) : w
}

/** Palabras temáticas de un cargo: lo que queda al quitar «analista», «docente», etc. */
export function topicWords(role: string): string[] {
  return cleanTitle(role)
    .split(" ")
    .filter((w) => w.length > 2 && !GENERIC_ROLE_WORDS.has(w))
    .map(topicStem)
}
