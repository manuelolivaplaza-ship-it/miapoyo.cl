import { blankResume, type Resume } from "../../lib/resume/model"

export const cvFixture: Resume = {
  ...blankResume(),
  basics: { name: "Persona de Prueba", role: "Analista de datos", email: "prueba@example.invalid", phone: "", location: "Santiago, Chile", url: "" },
  profile: "Preparación y análisis de reportes para equipos comerciales, con revisión de datos y documentación de avances semanales.",
  experience: [{ title: "Analista de datos", organization: "Equipo de Prueba", from: "2023", to: "2024", description: "Realicé la preparación de 24 reportes mensuales en Excel. Revisé los datos antes de publicar.\nPreparé reportes semanales." }],
  education: [{ title: "Programa de análisis de datos", organization: "Institución de Prueba", from: "2022", to: "", description: "" }],
  skills: ["Excel", "SQL", "Reportes"],
  courses: [],
  languages: [{ title: "Español", organization: "Nativo", from: "", to: "", description: "" }],
}
