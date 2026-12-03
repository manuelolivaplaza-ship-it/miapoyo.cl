import { blankResume, type Resume } from "@/lib/resume/model"

export const methodsCopy = [
  { id: "ia", title: "Responder preguntas", detail: "Responde siete preguntas y organiza tus respuestas en un CV editable, con o sin IA." },
  { id: "importar", title: "Importar un CV", detail: "Recupera el texto de un PDF o Word y actualiza sus secciones." },
  { id: "manual", title: "Escribir desde cero", detail: "Completa las secciones a mano y revisa al instante cómo queda tu CV." },
] as const

export const examples = [
  { title: "Analista de datos", text: "Preparé reportes mensuales en Excel para el equipo comercial y revisé diferencias en los datos antes de publicarlos." },
  { title: "Asistente administrativo/a", text: "Registré facturas y organicé la documentación que usaba el equipo en el cierre mensual." },
  { title: "Primer empleo en logística", text: "Durante mi práctica apoyé el control de inventario y preparé pedidos siguiendo el registro de bodega." },
]

export const landingFaq = [
  { question: "¿Qué pongo en un currículum sin experiencia laboral?", answer: "Incluye formación, proyectos de estudio, prácticas o voluntariado. Cuenta qué hiciste y qué herramientas usaste. Mantén al comienzo los ejemplos que mejor se relacionen con el cargo." },
  { question: "¿Qué plantilla conviene para un sistema ATS?", answer: "Elige una columna, títulos de sección estándar y texto seleccionable. Onyx y Bronzor, de Reactive Resume, y las plantillas de MiApoyo siguen esa estructura. La lectura también depende del sistema de selección." },
  { question: "¿Cuándo conviene enviar PDF o Word?", answer: "Sigue el formato que indique el aviso. El PDF conserva el diseño. El DOCX es útil si el portal pide Word o necesita leer sus secciones directamente." },
]

export const creatorFaq = [
  { question: "¿Tiene algún costo crear o descargar mi CV?", answer: "No. Todas las herramientas de MiApoyo son gratuitas al registrarte en la plataforma: puedes crear, guardar en tu cuenta, actualizar y descargar tu CV en PDF o Word sin costo." },
  { question: "¿Qué archivos se pueden importar?", answer: "Puedes importar un PDF con texto seleccionable o un archivo Word (.docx) de hasta 5 MB. Para un escaneo, usa una versión con texto o completa el editor manualmente." },
  { question: "¿Cómo se calculan el puntaje y el calce?", answer: "El puntaje de MiApoyo revisa si el CV tiene contacto, secciones claras y experiencias descritas. El calce compara términos detectados en la oferta con el texto de tu CV." },
  { question: "¿Cómo usa la IA mis datos?", answer: "Puedes autorizar que nuestro asistente organice tus respuestas o interprete una instrucción de formato y redacción. Enmascaramos RUT, correos y teléfonos antes de procesarlo y te mostramos cada cambio para que lo revises." },
]

export const sampleResume = {
  ...blankResume(),
  basics: { name: "Nombre Apellido", role: "Analista de datos", email: "correo@ejemplo.cl", phone: "", location: "Santiago, Chile", url: "" },
  profile: "Organizo y reviso datos para preparar reportes claros para equipos comerciales.",
  experience: [{ title: "Proyecto de análisis de ventas", organization: "", from: "", to: "", description: examples[0].text }],
  skills: ["Excel", "SQL", "Reportes"],
}

// CV ficticio de la demo del editor en /curriculum. La sugerencia solo reordena lo que ya dice el texto
// original (mensual, ventas, Excel, área comercial): es lo que promete el asistente, sin inventar datos.
export const showcaseEdit = {
  instruction: "Mejora la redacción de mi experiencia actual.",
  before: "Reportes mensuales de ventas, Excel, área comercial.",
  after: "Preparé los reportes mensuales de ventas en Excel para el área comercial.",
}

export const showcaseResume: Resume = {
  ...blankResume(),
  basics: { name: "Nombre Apellido", role: "Analista de datos", email: "correo@ejemplo.cl", phone: "", location: "Santiago, Chile", url: "" },
  profile: "Analista con experiencia en reportes comerciales. Ordeno datos de ventas en Excel y SQL para que el equipo decida con cifras revisadas.",
  experience: [
    { title: "Asistente comercial", organization: "Empresa de ejemplo", from: "2022", to: "Actualidad", description: showcaseEdit.before },
    { title: "Vendedor/a", organization: "Tienda de ejemplo", from: "2020", to: "2022", description: "Atención de clientes y cierre de caja." },
  ],
  education: [{ title: "Ingeniería en Administración", organization: "Instituto de ejemplo", from: "2016", to: "2020", description: "" }],
  skills: ["Excel", "SQL", "Power BI", "Reportes", "Atención de clientes"],
  languages: [{ title: "Inglés", organization: "Intermedio", from: "", to: "", description: "" }],
}

/** El mismo CV con la sugerencia aplicada; se usa en la galería de plantillas. */
export const showcaseResumeEdited: Resume = {
  ...showcaseResume,
  experience: showcaseResume.experience.map((entry, index) => index === 0 ? { ...entry, description: showcaseEdit.after } : entry),
}
