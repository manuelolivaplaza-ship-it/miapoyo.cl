import { blankResume } from "@/lib/resume/model"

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
  { question: "¿Qué plantilla conviene para un sistema ATS?", answer: "Elige una columna, títulos de sección estándar y texto seleccionable. Las tres plantillas de MiApoyo siguen esa estructura. El formato ayuda a la lectura y el resultado también depende del sistema de selección." },
  { question: "¿Cuándo conviene enviar PDF o Word?", answer: "Sigue el formato que indique el aviso. El PDF conserva el diseño. El DOCX es útil si el portal pide Word o necesita leer sus secciones directamente." },
]

export const creatorFaq = [
  { question: "¿Necesito una cuenta para crear o descargar mi CV?", answer: "Puedes editar y descargar sin cuenta. Para guardar una copia cifrada en este navegador, ingresa y confirma que quieres guardarla." },
  { question: "¿Qué archivos se pueden importar?", answer: "Puedes importar un PDF con texto seleccionable o un archivo Word (.docx) de hasta 5 MB. Para un escaneo, usa una versión con texto o completa el editor manualmente." },
  { question: "¿Cómo se calculan el puntaje y el calce?", answer: "El puntaje de MiApoyo revisa si el CV tiene contacto, secciones claras y experiencias descritas. El calce compara términos detectados en la oferta con el texto de tu CV." },
  { question: "¿Cómo usa la IA mis datos?", answer: "Puedes autorizar que Anthropic organice las respuestas o interprete una instrucción. Los cambios se muestran para que los revises. Los campos sin respaldo quedan pendientes." },
]

export const sampleResume = {
  ...blankResume(),
  basics: { name: "Nombre Apellido", role: "Analista de datos", email: "correo@ejemplo.cl", phone: "", location: "Santiago, Chile", url: "" },
  profile: "Organizo y reviso datos para preparar reportes claros para equipos comerciales.",
  experience: [{ title: "Proyecto de análisis de ventas", organization: "", from: "", to: "", description: examples[0].text }],
  skills: ["Excel", "SQL", "Reportes"],
}
