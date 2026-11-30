import type { ClusterId } from "./types"

// Guías del calendario que aún no se escriben (días 61 a 90 y satélites fuera de las 15 iniciales).
// No se renderizan: el hub las muestra como «Próximamente», sin enlace, y no entran al sitemap.
// Al escribir una, crear content/guias/<slug>.ts, registrarla en index.ts y quitarla de aquí.

export interface GuideDraft {
  slug: string
  cluster: ClusterId
  /** Título de trabajo. */
  title: string
  /** Intención o palabra clave principal. */
  keyword: string
  /** Brief de 2 a 3 líneas para quien la escriba. */
  brief: string
}

export const drafts: GuideDraft[] = [
  {
    slug: "formato-de-curriculum-en-chile-2026",
    cluster: "curriculum",
    title: "Formato de currículum en Chile 2026",
    keyword: "formato curriculum chile",
    brief:
      "Largo, orden, foto, RUT, datos personales y tipografía según lo que se acostumbra en Chile. Comparar cronológico, funcional y mixto con un ejemplo propio de cada uno. Enlazar al pilar y a la guía ATS.",
  },
  {
    slug: "curriculum-para-practica-profesional",
    cluster: "curriculum",
    title: "Currículum para práctica profesional",
    keyword: "curriculum para practica profesional",
    brief:
      "Cómo presentar ramos, proyectos de la carrera y ayudantías cuando aún no hay experiencia laboral. Incluir lo que suelen pedir las universidades (carta de solicitud, convenio). Enlazar a práctica-profesional.",
  },
  {
    slug: "errores-comunes-en-el-curriculum",
    cluster: "curriculum",
    title: "Errores comunes en el currículum",
    keyword: "errores en el curriculum",
    brief:
      "Lista de errores que hacen descartar un CV (correo informal, fechas que no cuadran, objetivo genérico, archivo con nombre confuso) con la corrección de cada uno. Sin estadísticas inventadas.",
  },
  {
    slug: "curriculum-administrativo",
    cluster: "curriculum",
    title: "Currículum para cargos administrativos",
    keyword: "curriculum administrativo",
    brief:
      "Logros típicos del área (atención, archivo, facturación, Excel) y cómo escribirlos con verbos y números propios del lector. Ejemplo original. Enlazar a /sueldos/administrativo y /sueldos/asistente-administrativo.",
  },
  {
    slug: "curriculum-ventas",
    cluster: "curriculum",
    title: "Currículum para cargos de ventas",
    keyword: "curriculum ventas",
    brief:
      "Cómo mostrar metas, cartera y resultados comerciales sin exagerar. Ejemplo original para vendedor y ejecutivo comercial. Enlazar a /sueldos/vendedor y /sueldos/ejecutivo-comercial.",
  },
  {
    slug: "curriculum-contable-finanzas",
    cluster: "curriculum",
    title: "Currículum para contabilidad y finanzas",
    keyword: "curriculum contador",
    brief:
      "Sistemas contables, cierres, conciliaciones, Excel y normativa tributaria básica como palabras clave reales. Ejemplo original. Curso de Excel solo si hay relación. Enlazar a /sueldos/analista-contable.",
  },
  {
    slug: "curriculum-logistica",
    cluster: "curriculum",
    title: "Currículum para logística y bodega",
    keyword: "curriculum bodeguero",
    brief:
      "Inventarios, despacho, WMS, grúa horquilla (licencia vigente) y turnos. Ejemplo original. Enlazar a /sueldos/bodeguero y /sueldos/jefe-de-bodega.",
  },
  {
    slug: "curriculum-analista-de-datos",
    cluster: "curriculum",
    title: "Currículum para analista de datos",
    keyword: "curriculum analista de datos",
    brief:
      "Herramientas (Excel, SQL, Power BI, Python), proyectos con datos abiertos y cómo mostrar un portafolio. Ejemplo original. Cursos reales de ProgramBI con UTM. Enlazar a /sueldos/analista-de-datos.",
  },
  {
    slug: "carta-de-presentacion-sin-experiencia",
    cluster: "carta-y-postulacion",
    title: "Carta de presentación sin experiencia",
    keyword: "carta de presentacion sin experiencia",
    brief:
      "Qué contar cuando no hay trabajos previos: estudios, voluntariados, proyectos. Dos ejemplos originales de menos de 200 palabras. Enlazar al pilar de carta y a curriculum-sin-experiencia.",
  },
  {
    slug: "carta-de-presentacion-para-practica",
    cluster: "carta-y-postulacion",
    title: "Carta de presentación para práctica profesional",
    keyword: "carta para practica profesional",
    brief:
      "Estructura de la carta de solicitud de práctica, tono, qué adjuntar y a quién dirigirla. Ejemplo original. Enlazar a práctica-profesional.",
  },
  {
    slug: "pretension-de-renta",
    cluster: "carta-y-postulacion",
    title: "Cómo responder la pretensión de renta",
    keyword: "pretension de renta",
    brief:
      "Diferencia entre sueldo bruto y líquido, cómo usar un rango, cuándo y cómo negociar. Sin cifras en la guía: enlazar a /sueldos y a la ficha del cargo, que lleva los datos con fuente.",
  },
  {
    slug: "seguimiento-despues-de-postular",
    cluster: "carta-y-postulacion",
    title: "Seguimiento después de postular",
    keyword: "seguimiento postulacion trabajo",
    brief:
      "Cuándo escribir, a quién y qué decir. Dos correos modelo originales, uno tras postular y otro tras la entrevista. Enlazar a alertas si existe el centro de avisos.",
  },
  {
    slug: "entrevista-de-trabajo-por-videollamada",
    cluster: "entrevista",
    title: "Entrevista de trabajo por videollamada",
    keyword: "entrevista por videollamada",
    brief:
      "Preparación técnica (cámara, audio, fondo), lenguaje no verbal y qué hacer si se corta la conexión. Lista de revisión de 10 minutos antes.",
  },
  {
    slug: "prueba-psicolaboral",
    cluster: "entrevista",
    title: "Prueba psicolaboral: qué es y cómo prepararte",
    keyword: "prueba psicolaboral",
    brief:
      "Informativa: tipos de evaluación (cuestionarios, entrevista, casos), qué miden y cómo llegar con calma. No prometer que se pueda «aprobar» con trucos. Revisión ideal por psicólogo/a laboral real.",
  },
  {
    slug: "preguntas-para-hacerle-al-entrevistador",
    cluster: "entrevista",
    title: "Preguntas para hacerle al entrevistador",
    keyword: "preguntas para hacer al entrevistador",
    brief:
      "Diez preguntas útiles sobre el cargo, el equipo y la evaluación, y tres que conviene dejar para después de la oferta. Enlazar al pilar de entrevista.",
  },
  {
    slug: "trabajo-part-time-para-estudiantes",
    cluster: "primer-empleo",
    title: "Trabajo part time para estudiantes",
    keyword: "trabajo part time estudiantes",
    brief:
      "Dónde buscar, qué rubros suelen contratar por horas y qué debe decir el contrato. Citar a la Dirección del Trabajo para jornada parcial; si se menciona a menores de 18 años, solo con fuente en bcn.cl.",
  },
  {
    slug: "como-armar-un-portafolio",
    cluster: "primer-empleo",
    title: "Cómo armar un portafolio",
    keyword: "como armar un portafolio",
    brief:
      "Qué mostrar según el área (datos, diseño, redacción, administración), cuántos proyectos y dónde alojarlo. Ejemplo de estructura propia. Cursos de ProgramBI solo para el caso de datos.",
  },
  {
    slug: "donde-buscar-trabajo-remoto",
    cluster: "trabajo-remoto",
    title: "Dónde buscar trabajo remoto de forma legítima",
    keyword: "trabajo remoto chile donde buscar",
    brief:
      "Cómo distinguir una oferta real de una estafa (pagos por adelantado, entrevistas solo por chat). Sin listar plataformas con cifras de ofertas. Revisar términos antes de nombrar sitios.",
  },
  {
    slug: "habilidades-para-trabajo-remoto",
    cluster: "trabajo-remoto",
    title: "Habilidades que piden en trabajo remoto",
    keyword: "habilidades trabajo remoto",
    brief:
      "Comunicación escrita, autogestión y herramientas de colaboración, con ejemplos de cómo demostrarlas en el CV. No citar porcentajes que no tengan fuente.",
  },
  {
    slug: "ley-de-teletrabajo",
    cluster: "trabajo-remoto",
    title: "Ley de teletrabajo en Chile",
    keyword: "ley teletrabajo chile",
    brief:
      "Informativa con fuente oficial (Ley 21.220 en bcn.cl y orientación de dt.gob.cl): acuerdo por escrito, reversibilidad, desconexión, equipos. Aviso YMYL. Verificar vigencia antes de publicar.",
  },
  {
    slug: "becas-y-programas-publicos",
    cluster: "formacion",
    title: "Becas y programas públicos vigentes",
    keyword: "becas programas publicos capacitacion",
    brief:
      "Cómo ubicar becas y programas de SENCE y otros organismos con convocatoria abierta. Solo lo verificable en el sitio oficial el día de la revisión; revisión mensual de vigencia.",
  },
  {
    slug: "cursos-de-ia-gratis-con-certificado",
    cluster: "formacion",
    title: "Cursos de IA gratis con certificado",
    keyword: "cursos de ia gratis con certificado",
    brief:
      "Criterios para evaluar un curso gratuito (qué es gratis, qué cuesta el certificado, quién lo emite). Listar solo cursos verificados en su sitio con fecha de consulta. Revisión mensual.",
  },
  {
    slug: "como-elegir-un-curso",
    cluster: "formacion",
    title: "Cómo elegir un curso según el cargo",
    keyword: "como elegir un curso",
    brief:
      "Pasos para elegir según lo que piden las ofertas: revisar /habilidades del cargo, comparar contenido y evaluación, probar una unidad gratis. Enlace contextual a ProgramBI.",
  },
]

export const getDraft = (slug: string) => drafts.find((d) => d.slug === slug)
