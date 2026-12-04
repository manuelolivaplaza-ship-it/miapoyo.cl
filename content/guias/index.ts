import { getAuthor } from "@/content/autores"
import type { ClusterId, Guide } from "./types"
import comoHacerUnCurriculum from "./como-hacer-un-curriculum"
import cartaDePresentacion from "./carta-de-presentacion"
import entrevistaDeTrabajo from "./entrevista-de-trabajo"
import curriculumAts from "./curriculum-ats"
import curriculumSinExperiencia from "./curriculum-sin-experiencia"
import practicaProfesional from "./practica-profesional"
import trabajoSinExperiencia from "./trabajo-sin-experiencia"
import primerEmpleo from "./primer-empleo"
import preguntasEntrevistaDeTrabajo from "./preguntas-entrevista-de-trabajo"
import trabajoRemoto from "./trabajo-remoto"
import finiquito from "./finiquito"
import seguroDeCesantia from "./seguro-de-cesantia"
import cursosGratis from "./cursos-gratis"
import cursosSence from "./cursos-sence"
import queEstudiar from "./que-estudiar"
import ley40Horas from "./ley-40-horas"
import sueldoMinimo from "./sueldo-minimo"
import indemnizacionPorAnosDeServicio from "./indemnizacion-por-anos-de-servicio"
import cartaDeRenuncia from "./carta-de-renuncia"
import sueldoBrutoYLiquido from "./sueldo-bruto-y-liquido"
import licenciaMedica from "./licencia-medica"

// Registro de guías. Agregar aquí cada guía nueva.
export const guides: Guide[] = [
  comoHacerUnCurriculum,
  cartaDePresentacion,
  entrevistaDeTrabajo,
  curriculumAts,
  curriculumSinExperiencia,
  practicaProfesional,
  trabajoSinExperiencia,
  primerEmpleo,
  preguntasEntrevistaDeTrabajo,
  trabajoRemoto,
  finiquito,
  seguroDeCesantia,
  cursosGratis,
  cursosSence,
  queEstudiar,
  ley40Horas,
  sueldoMinimo,
  indemnizacionPorAnosDeServicio,
  cartaDeRenuncia,
  sueldoBrutoYLiquido,
  licenciaMedica,
]

export const clusters: { id: ClusterId; name: string; pillar: string }[] = [
  { id: "curriculum", name: "Currículum", pillar: "como-hacer-un-curriculum" },
  { id: "carta-y-postulacion", name: "Carta y postulación", pillar: "carta-de-presentacion" },
  { id: "entrevista", name: "Entrevista", pillar: "entrevista-de-trabajo" },
  { id: "primer-empleo", name: "Primer empleo y práctica", pillar: "primer-empleo" },
  { id: "trabajo-remoto", name: "Trabajo remoto", pillar: "trabajo-remoto" },
  { id: "termino-de-contrato", name: "Término de contrato", pillar: "finiquito" },
  { id: "formacion", name: "Formación", pillar: "cursos-gratis" },
]

export const getGuide = (slug: string) => guides.find((g) => g.slug === slug)
/** Guías visibles (escritas). Las publicadas son indexables; las «revision» van en noindex. */
export const visibleGuides = () => guides.filter((g) => g.status !== "borrador")
export const publishedGuides = () =>
  guides.filter((g) => g.status === "publicada" && Boolean(getAuthor(g.authorSlug)))
