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
  { question: "¿Qué plantilla conviene para un sistema ATS?", answer: "Elige una columna, títulos de sección estándar y texto seleccionable. Clásica una columna, Ejecutiva centrada y las plantillas de MiApoyo siguen esa estructura. La lectura también depende del sistema de selección." },
  { question: "¿Cuándo conviene enviar PDF o Word?", answer: "Sigue el formato que indique el aviso. El PDF conserva el diseño. El DOCX es útil si el portal pide Word o necesita leer sus secciones directamente." },
]

export const creatorFaq = [
  { question: "¿Tiene algún costo crear o descargar mi CV?", answer: "No. Puedes crear, editar y descargar tu CV en PDF o Word gratis y sin crear cuenta. Si decides registrarte gratis, además podrás guardarlo en la nube y conectarlo con tu Radar de empleos." },
  { question: "¿Qué archivos se pueden importar?", answer: "Puedes importar un PDF con texto seleccionable o un archivo Word (.docx) de hasta 5 MB. Para un escaneo, usa una versión con texto o completa el editor manualmente." },
  { question: "¿Cómo se calculan el puntaje y el calce?", answer: "El puntaje de MiApoyo revisa si el CV tiene contacto, secciones claras y experiencias descritas. El calce compara términos detectados en la oferta con el texto de tu CV." },
  { question: "¿Cómo usa la IA mis datos?", answer: "Puedes autorizar que nuestro asistente organice tus respuestas o interprete una instrucción de formato y redacción. Enmascaramos RUT, correos y teléfonos antes de procesarlo y te mostramos cada cambio para que lo revises." },
]

export const sampleResume = {
  ...blankResume(),
  basics: { name: "Camila Rojas Soto", role: "Analista de datos", email: "camila.rojas@ejemplo.cl", phone: "+56 9 0000 0000", location: "Providencia, Santiago, Chile", url: "" },
  profile: "Organizo y reviso datos para preparar reportes claros para equipos comerciales.",
  experience: [{ title: "Proyecto de análisis de ventas", organization: "Comercial Andina Ltda.", from: "2022", to: "Actualidad", description: examples[0].text }],
  skills: ["Excel avanzado", "SQL", "Power BI"],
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
  basics: { name: "Camila Rojas Soto", role: "Analista de datos", email: "camila.rojas@ejemplo.cl", phone: "+56 9 0000 0000", location: "Providencia, Santiago, Chile", url: "" },
  profile: "Analista con experiencia en reportes comerciales. Ordeno datos de ventas en Excel y SQL para que el equipo decida con cifras revisadas.",
  experience: [
    { title: "Asistente comercial", organization: "Comercial Andina Ltda.", from: "2022", to: "Actualidad", description: showcaseEdit.before },
    { title: "Analista junior", organization: "Distribuidora Pacífico SpA", from: "2020", to: "2022", description: "Control semanal de inventario y reportes de sucursales." },
  ],
  education: [{ title: "Ingeniería Comercial", organization: "Universidad de ejemplo, Santiago", from: "2016", to: "2020", description: "" }],
  skills: ["Excel avanzado", "SQL", "Power BI", "Python"],
  languages: [{ title: "Inglés", organization: "Intermedio", from: "", to: "", description: "" }],
}

/** El mismo CV con la sugerencia aplicada; se usa en la galería de plantillas. */
export const showcaseResumeEdited: Resume = {
  ...showcaseResume,
  experience: showcaseResume.experience.map((entry, index) => index === 0 ? { ...entry, description: showcaseEdit.after } : entry),
}
