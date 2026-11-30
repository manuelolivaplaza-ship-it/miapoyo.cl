import type { Course, CourseId } from "@/types"

// Cursos reales de ProgramBI (no es dato de ejemplo) (títulos y rutas tomados de programbi.com/cursos).
// La relación habilidad -> cargo es de ejemplo hasta tener datos de ofertas.
export const courses: Course[] = [
  {
    id: "excel",
    title: "Excel",
    path: "/cursos/excel",
    skill: "Excel avanzado",
    useCase: "Tablas dinámicas, BUSCARX y control de datos para reportes que hoy haces a mano.",
    roles: ["administrativo", "asistente-contable", "analista-de-datos"],
  },
  {
    id: "power-bi",
    title: "Curso Power BI",
    path: "/cursos/power-bi",
    skill: "Power BI",
    useCase: "Tableros que se actualizan solos y que tu jefatura puede revisar sin pedirte un Excel.",
    roles: ["analista-de-datos", "analista-financiero", "analista-de-control-de-gestion"],
  },
  {
    id: "sql",
    title: "SQL Server",
    path: "/cursos/sql-server",
    skill: "SQL",
    useCase: "Sacar datos directo de la base de la empresa, sin depender de que alguien te exporte un archivo.",
    roles: ["analista-de-datos", "desarrollador-de-software", "analista-de-control-de-gestion"],
  },
  {
    id: "python",
    title: "Python para Datos",
    path: "/cursos/python",
    skill: "Python",
    useCase: "Automatizar limpiezas de datos y procesos repetitivos que hoy toman horas.",
    roles: ["analista-de-datos", "desarrollador-de-software"],
  },
  {
    id: "analisis-de-datos",
    title: "Análisis de Datos",
    path: "/cursos/analisis-de-datos",
    skill: "Análisis de datos",
    useCase: "Pasar de mirar números a explicar qué cambió, por qué y qué conviene hacer.",
    roles: ["analista-de-datos", "analista-financiero", "ejecutivo-comercial"],
  },
]

export function getCourse(id: CourseId): Course {
  const course = courses.find((c) => c.id === id)
  if (!course) throw new Error(`Curso desconocido: ${id}`)
  return course
}
