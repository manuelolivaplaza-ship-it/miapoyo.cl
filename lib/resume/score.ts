import { normalizeText } from "@/lib/jobs/match"
import { documentLines, type Resume } from "./model"

export const courseTerms = [
  { term: "Power BI", id: "power-bi", aliases: ["power bi", "powerbi"] },
  { term: "Excel", id: "excel", aliases: ["excel", "microsoft excel", "ms excel"] },
  { term: "SQL", id: "sql", aliases: ["sql", "sql server", "t-sql"] },
  { term: "Python", id: "python", aliases: ["python"] },
] as const

const phrases = [
  ...courseTerms.map(({ term, aliases }) => ({ term, aliases })),
  ...["atención al cliente", "control de inventario", "análisis de datos", "gestión de proyectos", "trabajo en equipo",
    "tablas dinámicas", "inteligencia de negocios", "servicio al cliente", "contabilidad", "inglés", "ventas", "logística",
    "comunicación", "reportes", "facturación", "conciliaciones", "trabajo remoto", "Google Sheets", "SAP", "CRM", "ERP",
    "Tableau", "PowerPoint", "JavaScript", "TypeScript", "React", "Git", "PostgreSQL", "enfermería", "seguridad laboral",
    "prevención de riesgos", "marketing digital", "Excel avanzado", "visualización de datos", "automatización"].map((term) => ({
    term, aliases: [normalizeText(term)],
  })),
]

const stopWords = new Set("para como sobre tener contar desde hasta entre experiencia trabajo buscamos requisitos funciones beneficios empresa cargo personas equipo años año nivel ideal deseable excluyente jornada completa parcial remuneracion sueldo contacto enviar postulacion ubicacion chile santiago oferta perfil conocimiento conocimientos capacidad capacidades manejo manejo profesional contar debes formar parte ofrecemos segun empleo incluye etc nuestro nuestra valoramos trabajo responsabilidad responsabilidades contar habilidades similares experiencia presencial hibrida modalidad ingles ingleses mas valor conocimientos estudios conocimientos titulado titulo carrera tecnico profesional universitario persona persona actividades area areas empresa empresas candidatos candidato seleccion conocimiento conocer uso usar realizar encargara ambiente excelente requisitos importante buscamos requerimos ofrecemos responsabilidades requisito perfil ideal conocimientos educacion avanzadas avanzado intermedio basico minima minimo".split(" "))

function padded(text: string) {
  return " " + normalizeText(text).replace(/[.]+/g, " ").trim() + " "
}

export function hasTerm(text: string, term: string) {
  return padded(text).includes(padded(term))
}

export function offerMatch(resume: Resume, offer: string) {
  const cvText = documentLines(resume).filter(({ kind }) => kind !== "contact" && kind !== "name" && kind !== "heading").map(({ text }) => text).join(" ")
  const source = offer.trim()
  const recognized = phrases.filter(({ aliases }) => aliases.some((alias) => hasTerm(source, alias)))
  const frequency = new Map<string, number>()
  for (const word of normalizeText(source).match(/[a-z][a-z0-9+#-]{3,}/g) ?? []) {
    if (!stopWords.has(word) && !recognized.some(({ aliases }) => aliases.some((alias) => alias.split(" ").includes(word)))) {
      frequency.set(word, (frequency.get(word) ?? 0) + 1)
    }
  }
  const repeated = [...frequency.entries()].filter(([, count]) => count >= 2).sort((a, b) => b[1] - a[1])
  const terms = [...recognized, ...repeated.map(([term]) => ({ term, aliases: [term] }))].slice(0, 20)
  const present = terms.filter(({ aliases }) => aliases.some((alias) => hasTerm(cvText, alias)))
  const missing = terms.filter((item) => !present.includes(item))
  const courses = courseTerms.filter(({ aliases }) => aliases.some((alias) => hasTerm(source, alias)) &&
    !aliases.some((alias) => hasTerm(cvText, alias)))
  return {
    percent: terms.length ? Math.round(present.length * 100 / terms.length) : null,
    present: present.map(({ term }) => term),
    missing: missing.map(({ term }) => term),
    courses,
  }
}

export function scoreResume(resume: Resume) {
  const { name, role, email, phone } = resume.basics
  const experiences = resume.experience.filter(({ title, description }) => title.trim() || description.trim())
  const checks = [
    { points: 10, ok: Boolean(name.trim()), fix: "Agrega tu nombre." },
    { points: 10, ok: /@\S+\.\S+/.test(email) || phone.replace(/\D/g, "").length >= 8, fix: "Incluye un correo o teléfono válido." },
    { points: 10, ok: Boolean(role.trim()), fix: "Indica el cargo al que quieres postular." },
    { points: 15, ok: resume.profile.trim().split(/\s+/).length >= 12, fix: "Resume en dos o tres líneas qué haces y qué puedes aportar." },
    { points: 15, ok: experiences.some(({ title, description }) => title.trim() && description.trim()), fix: "Describe una experiencia, práctica, voluntariado o proyecto real." },
    { points: 10, ok: experiences.length > 0 && experiences.every(({ title, from, to }) => title.trim() && (from.trim() || to.trim())), fix: "Pon un cargo y periodo en cada experiencia." },
    { points: 10, ok: resume.education.some(({ title, organization }) => title.trim() && organization.trim()), fix: "Agrega tus estudios y la institución." },
    { points: 10, ok: resume.skills.filter((skill) => skill.trim()).length >= 3, fix: "Anota al menos tres habilidades que puedas demostrar." },
    { points: 10, ok: experiences.some(({ description }) => description.trim().split(/\s+/).length >= 8), fix: "Cuenta qué hiciste y qué resultado tuvo. Añade cifras solo si las conoces." },
  ]
  return { value: checks.reduce((sum, item) => sum + (item.ok ? item.points : 0), 0), improvements: checks.filter(({ ok }) => !ok).map(({ fix }) => fix) }
}
