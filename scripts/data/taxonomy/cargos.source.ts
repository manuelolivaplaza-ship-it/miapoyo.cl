// Fuente editable de la taxonomía de cargos. `npm run data:build` la convierte en
// data/official/cargos.json y la valida con el esquema.
// Códigos verificados contra el clasificador oficial CIUO-08.CL (INE, ciuo-08-cl.pdf).

type Row = [
  slug: string,
  name: string,
  synonyms: string[],
  code: string,
  code4Name: string,
  relatedCareers: string[],
  courses: ("power-bi" | "excel" | "sql" | "python" | "analisis-de-datos")[],
  confidence: "alta" | "media" | "baja",
  note: string | null,
]

/** Grandes grupos CIUO-08.CL (nombres oficiales). El 0 se publica como 10 en la ENE/ESI. */
export const majorGroups: Record<string, string> = {
  "1": "Directores, gerentes y administradores",
  "2": "Profesionales, científicos e intelectuales",
  "3": "Técnicos y profesionales de nivel medio",
  "4": "Personal de apoyo administrativo",
  "5": "Trabajadores de los servicios y vendedores de comercios y mercados",
  "6": "Agricultores y trabajadores calificados agropecuarios, forestales y pesqueros",
  "7": "Artesanos y operarios de oficios",
  "8": "Operadores de instalaciones, máquinas y ensambladores",
  "9": "Ocupaciones elementales",
  "10": "Ocupaciones de las Fuerzas Armadas",
}

export const cargoRows: Row[] = [
  ["analista-de-datos", "Analista de datos", ["analista de datos", "data analyst", "analista BI", "analista de inteligencia de negocios"], "2511", "Analistas de sistemas", ["ingenieria-en-computacion-e-informatica", "ingenieria-civil-industrial", "ingenieria-comercial"], ["excel", "sql", "power-bi", "python", "analisis-de-datos"], "media", "CIUO-08.CL no nombra «analista de datos». Se usa 2511, como ESCO; alternativas: 2120 (estadísticos) o 2529."],
  ["medico", "Médico/a", ["médico", "médica", "doctor", "doctora", "médico general"], "2211", "Médicos generales", ["medicina"], [], "alta", "Médicos especialistas: 2212."],
  ["enfermero", "Enfermero/a", ["enfermero", "enfermera", "enfermera universitaria"], "2221", "Enfermeros profesionales", ["enfermeria"], [], "alta", null],
  ["psicologo", "Psicólogo/a", ["psicólogo", "psicóloga", "psicólogo clínico", "psicólogo organizacional"], "2634", "Psicólogos", ["psicologia"], [], "alta", null],
  ["abogado", "Abogado/a", ["abogado", "abogada"], "2611", "Abogados", ["derecho"], [], "alta", null],
  ["analista-financiero", "Analista financiero/a", ["analista financiero", "analista financiera", "analista de finanzas"], "2413", "Analistas financieros", ["ingenieria-comercial", "contador-auditor"], ["excel", "power-bi", "sql"], "alta", null],
  ["analista-de-control-de-gestion", "Analista de control de gestión", ["control de gestión", "analista de gestión"], "2421", "Especialistas y asesores de gestión", ["ingenieria-comercial", "ingenieria-civil-industrial"], ["excel", "power-bi", "sql", "analisis-de-datos"], "media", "Podría codificarse 2413 si el foco es financiero."],
  ["analista-contable", "Analista contable", ["analista contable", "contador", "contadora"], "2411", "Contadores", ["contador-auditor"], ["excel", "power-bi"], "media", "Si el cargo es técnico: 3313."],
  ["asistente-contable", "Asistente contable", ["asistente contable", "ayudante contable", "técnico contable"], "3313", "Técnicos y asistentes en contabilidad", ["contador-auditor"], ["excel"], "media", "Alternativa: 4311 (auxiliares de contabilidad)."],
  ["administrativo", "Administrativo/a", ["administrativo", "administrativa", "administrativo contable"], "4110", "Trabajadores de tareas administrativas generales", [], ["excel"], "alta", null],
  ["asistente-administrativo", "Asistente administrativo/a", ["asistente administrativo", "asistente administrativa", "auxiliar administrativo"], "4110", "Trabajadores de tareas administrativas generales", [], ["excel"], "alta", "Mismo código que administrativo/a."],
  ["secretaria", "Secretario/a", ["secretaria", "secretario", "secretaria administrativa"], "4120", "Secretarios generales", [], ["excel"], "media", "Secretaria ejecutiva o de gerencia: 3343."],
  ["recepcionista", "Recepcionista", ["recepcionista", "anfitriona"], "4226", "Recepcionistas (funciones generales)", [], [], "alta", "Recepcionista de hotel: 4224."],
  ["analista-de-remuneraciones", "Analista de remuneraciones", ["analista de remuneraciones", "encargado de remuneraciones", "analista de nóminas"], "4313", "Empleados encargados de las nóminas o registros de remuneraciones", [], ["excel"], "media", "Si el cargo es profesional: 2423."],
  ["asistente-de-recursos-humanos", "Asistente de recursos humanos", ["asistente de RRHH", "asistente de personas"], "4416", "Empleados y asistentes de recursos humanos", [], ["excel"], "alta", null],
  ["analista-de-recursos-humanos", "Analista de recursos humanos", ["analista de RRHH", "analista de personas", "analista de selección"], "2423", "Especialistas en políticas y servicios de personal", ["psicologia", "ingenieria-comercial"], ["excel", "power-bi"], "media", "Capacitación: 2424."],
  ["analista-de-compras", "Analista de compras", ["analista de compras", "analista de abastecimiento"], "3323", "Agentes responsables de adquisiciones", ["ingenieria-comercial"], ["excel"], "media", "Mismo código que comprador/a."],
  ["comprador", "Comprador/a", ["comprador", "compradora", "encargado de compras"], "3323", "Agentes responsables de adquisiciones", [], ["excel"], "alta", null],
  ["analista-de-inventario", "Analista de inventario", ["analista de inventario", "controlador de inventario"], "4321", "Empleados encargados del control de abastecimiento e inventario", [], ["excel", "power-bi"], "media", null],
  ["ejecutivo-comercial", "Ejecutivo/a comercial", ["ejecutivo comercial", "ejecutiva comercial", "ejecutivo de cuentas"], "3322", "Representantes comerciales (excepto venta de productos y servicios industriales, farmacéuticos y de TIC)", ["ingenieria-comercial"], ["excel", "analisis-de-datos"], "media", "Venta técnica o TIC: 2433 o 2434."],
  ["ejecutivo-de-ventas", "Ejecutivo/a de ventas", ["ejecutivo de ventas", "ejecutiva de ventas"], "3322", "Representantes comerciales (excepto venta de productos y servicios industriales, farmacéuticos y de TIC)", [], ["excel", "analisis-de-datos"], "media", "Mismo código que ejecutivo/a comercial."],
  ["jefe-de-ventas", "Jefe/a de ventas", ["jefe de ventas", "jefa de ventas", "gerente comercial"], "1221", "Directores, gerentes y administradores de comercialización", ["ingenieria-comercial"], ["excel", "power-bi"], "media", "Jefe de tienda: 5222."],
  ["vendedor", "Vendedor/a", ["vendedor", "vendedora", "asistente de ventas"], "5223", "Vendedores y asistentes de venta de tiendas, almacenes y puestos de mercado", [], ["excel"], "alta", null],
  ["cajero", "Cajero/a", ["cajero", "cajera"], "5230", "Vendedores de entradas (entretenciones y eventos deportivos) y cajeros de comercio", [], [], "alta", "Cajero de banco: 4211."],
  ["reponedor", "Reponedor/a", ["reponedor", "reponedora"], "9334", "Reponedores de estanterías", [], [], "alta", null],
  ["ejecutivo-de-atencion-al-cliente", "Ejecutivo/a de atención al cliente", ["ejecutivo de atención al cliente", "ejecutiva de servicio al cliente", "ejecutivo call center"], "4222", "Empleados de centros de llamadas de informaciones", [], [], "baja", "Atención presencial: 4225."],
  ["supervisor-de-operaciones", "Supervisor/a de operaciones", ["supervisor de operaciones", "supervisora de operaciones"], "3122", "Supervisores de industrias manufactureras", ["ingenieria-civil-industrial"], ["excel", "power-bi"], "baja", "Depende del rubro: 1324, 5222 o 3123."],
  ["jefe-de-bodega", "Jefe/a de bodega", ["jefe de bodega", "jefa de bodega", "encargado de bodega"], "1324", "Directores, gerentes y administradores de empresas de abastecimiento, almacenamiento y distribución", [], ["excel", "power-bi"], "media", "Bodega pequeña: 4321."],
  ["bodeguero", "Bodeguero/a", ["bodeguero", "bodeguera", "auxiliar de bodega"], "4321", "Empleados encargados del control de abastecimiento e inventario", [], ["excel"], "media", "Solo carga y descarga: 9333."],
  ["operador-logistico", "Operador/a logístico", ["operador logístico", "operaria logística"], "4321", "Empleados encargados del control de abastecimiento e inventario", [], ["excel"], "baja", "Alternativas: 9333, 8344 o 4323."],
  ["conductor", "Conductor/a", ["conductor", "conductora", "chofer"], "8322", "Conductores de automóviles, taxis y camionetas", [], [], "baja", "Buses: 8331. Camiones pesados: 8332."],
  ["guardia-de-seguridad", "Guardia de seguridad", ["guardia", "guardia de seguridad", "vigilante"], "5414", "Guardias de seguridad", [], [], "alta", null],
  ["auxiliar-de-aseo", "Auxiliar de aseo", ["auxiliar de aseo", "personal de aseo"], "9112", "Auxiliares de aseo de oficinas, hoteles y otros establecimientos", [], [], "alta", "Casa particular: 9111."],
  ["digitador", "Digitador/a", ["digitador", "digitadora"], "4132", "Digitadores de datos", [], ["excel"], "alta", null],
  ["tecnico-en-enfermeria", "Técnico/a en enfermería (TENS)", ["TENS", "técnico en enfermería", "técnica en enfermería"], "3221", "Profesionales de nivel medio de enfermería", ["tecnico-en-enfermeria"], [], "alta", null],
  ["desarrollador-de-software", "Desarrollador/a de software", ["desarrollador de software", "programador", "software developer", "desarrollador web"], "2512", "Desarrolladores de software", ["ingenieria-en-computacion-e-informatica"], ["python", "sql"], "alta", "Aplicaciones web y multimedia: 2513."],
  ["soporte-informatico", "Técnico/a de soporte informático", ["soporte informático", "soporte TI", "mesa de ayuda TI", "técnico en soporte"], "3512", "Técnicos en asistencia al usuario de tecnología de la información y las comunicaciones", ["ingenieria-en-computacion-e-informatica"], ["excel", "sql"], "alta", "Operaciones y redes: 3511 o 3513."],
  ["procurador-juridico", "Procurador/a y asistente jurídico", ["procurador", "procuradora", "asistente jurídico", "técnico jurídico"], "3411", "Técnicos y profesionales del nivel medio del derecho y servicios conexos", ["derecho"], ["excel"], "alta", null],
  ["jefe-de-servicio-clinico", "Jefe/a o coordinador/a de servicio de salud", ["jefe de servicio clínico", "coordinador clínico", "director de centro de salud", "enfermera coordinadora"], "1342", "Directores y gerentes de servicios de salud", ["medicina", "enfermeria"], ["excel", "power-bi"], "media", null],
  ["asistente-de-cuidado-clinico", "Asistente de cuidado y atención de pacientes", ["cuidador de pacientes", "asistente de enfermos", "cuidador clínico"], "5321", "Trabajadores de los cuidados personales en instituciones", ["tecnico-en-enfermeria"], [], "alta", "Atención domiciliaria: 5322."],
]

export function buildCargos() {
  return cargoRows.map(([slug, name, synonyms, code, code4Name, relatedCareers, courses, confidence, note]) => ({
    slug,
    name,
    synonyms,
    ciuo: { code, name: code4Name, level: 4 as const },
    dataGroup: { code: code[0], name: majorGroups[code[0]], level: 1 as const },
    relatedCareers,
    courses,
    pilot: true,
    mappingConfidence: confidence,
    mappingNote: note,
  }))
}
