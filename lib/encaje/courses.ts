// Habilidad del diccionario de encaje → curso de ProgramBI relacionado (data/programbi/cursos.ts).
// Solo habilidades con un curso que de verdad las enseña.

const COURSE_BY_SKILL: Record<string, { id: string; path: string }> = {
  excel: { id: "excel", path: "/cursos/excel" },
  "excel avanzado": { id: "excel", path: "/cursos/excel" },
  "power bi": { id: "power-bi", path: "/cursos/power-bi" },
  sql: { id: "sql", path: "/cursos/sql-server" },
  "sql server": { id: "sql", path: "/cursos/sql-server" },
  postgresql: { id: "sql", path: "/cursos/sql-server" },
  mysql: { id: "sql", path: "/cursos/sql-server" },
  python: { id: "python", path: "/cursos/python" },
  "analisis de datos": { id: "analisis-de-datos", path: "/cursos/analisis-de-datos" },
  estadistica: { id: "analisis-de-datos", path: "/cursos/analisis-de-datos" },
  etl: { id: "analisis-de-datos", path: "/cursos/analisis-de-datos" },
}

export function courseForSkill(skill: string): { id: string; path: string } | null {
  return COURSE_BY_SKILL[skill] ?? null
}
