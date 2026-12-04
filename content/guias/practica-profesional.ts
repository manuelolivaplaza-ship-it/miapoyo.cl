import type { Guide } from "./types"

const guide: Guide = {
  slug: "practica-profesional",
  cluster: "primer-empleo",
  pillar: false,
  status: "publicada",
  title: "Práctica profesional en Chile: cómo conseguirla",
  h1: "Práctica profesional en Chile: qué es, qué dice la ley y cómo conseguirla",
  description:
    "Qué es la práctica profesional, si hay contrato y pago según la Dirección del Trabajo, cómo buscarla y qué preguntar antes de aceptar.",
  answer:
    "La práctica profesional es el periodo que tu institución exige para titularte, y se hace en una empresa u organización. Según la Dirección del Trabajo, no genera contrato de trabajo, pero la empresa debe darte colación y movilización, o una asignación equivalente. Para conseguirla, parte con tiempo, pide los documentos a tu institución y postula con currículum y carta.",
  keywords: [
    "práctica profesional",
    "cómo conseguir práctica profesional",
    "práctica profesional contrato",
    "práctica profesional pagada",
    "buscar práctica profesional",
  ],
  readingMinutes: 6,
  authorSlug: "manuel-oliva-plaza",
  reviewerSlug: null,
  datePublished: "2026-11-29",
  dateModified: "2026-11-29",
  ymyl: true,
  sections: [
    {
      id: "que-es-y-que-dice-la-ley",
      heading: "¿Qué es la práctica profesional y qué dice la ley?",
      blocks: [
        {
          type: "p",
          text: "Es un periodo de trabajo supervisado que tu carrera o liceo técnico-profesional exige como requisito para titularte. Lo haces en una empresa o institución, aplicas lo que estudiaste y la entidad educativa suele pedir un informe o una evaluación al final.",
        },
        {
          type: "p",
          text: "El Código del Trabajo la trata de forma especial. Según la Dirección del Trabajo (DT), el inciso 3° del artículo 8° establece que los servicios que presta un alumno o egresado de educación superior, o de enseñanza media técnico-profesional, para cumplir su práctica no generan una relación laboral. Por eso, dice la DT, no corresponde escriturar un contrato de trabajo.",
        },
        {
          type: "p",
          text: "Eso no significa que la empresa pueda no darte nada. La misma DT indica que el empleador debe entregar al alumno el beneficio de colación y movilización, o pagar una asignación compensatoria por ese concepto, que no es remuneración para ningún efecto.",
        },
        {
          type: "note",
          text: "Información referencial; no reemplaza asesoría legal. Los criterios de la DT pueden cambiar: si tienes un caso concreto, consúltala directamente.",
        },
      ],
    },
    {
      id: "te-pagan-en-una-practica",
      heading: "¿Te pagan en una práctica profesional?",
      blocks: [
        {
          type: "p",
          text: "Lo que la DT exige es la colación y la movilización, o su equivalente en dinero. Más allá de eso, cualquier monto adicional lo acuerdan tú y la empresa. Por eso conviene preguntarlo antes de aceptar, no al final.",
        },
        {
          type: "table",
          caption: "Qué está definido y qué debes preguntar",
          headers: ["Tema", "Qué indica la DT", "Qué preguntar tú"],
          rows: [
            ["Contrato de trabajo", "No corresponde escriturarlo en una práctica profesional.", "Qué documento firman: normalmente un convenio con tu institución."],
            ["Colación y movilización", "La empresa debe darlas o pagar una asignación equivalente.", "Cómo se entregan y cuándo se pagan."],
            ["Pago adicional", "Lo acuerdan las partes.", "Si habrá un monto, de cuánto y en qué fecha."],
            ["Duración y horario", "Lo define el requisito de tu institución.", "Cuántas horas semanales y si calzan con tus ramos."],
          ],
        },
        {
          type: "p",
          text: "Para orientarte sobre cuánto se paga en el cargo al que apuntas cuando ya trabajes, mira las fichas de /sueldos. Son datos del gran grupo ocupacional, no de prácticas.",
        },
      ],
    },
    {
      id: "como-buscar-practica",
      heading: "¿Cómo buscar práctica profesional paso a paso?",
      blocks: [
        {
          type: "ol",
          items: [
            "Pregunta en tu institución qué exige: horas, documentos, quién firma y si tienen convenios con empresas o una bolsa de prácticas.",
            "Define el área en que quieres practicar y haz una lista de 15 a 20 empresas u organizaciones de ese rubro, incluidas las pequeñas.",
            "Prepara tu currículum y una carta corta. Si no tienes experiencia, la guía de currículum sin experiencia te muestra cómo ordenarlo.",
            "Postula en los portales de empleo generales y en la bolsa de tu institución. Escribe también directo a jefaturas o a recursos humanos.",
            "Pide ayuda a profesores, ayudantes y compañeros que ya hicieron práctica: muchas plazas se llenan por recomendación.",
            "Lleva un registro simple: empresa, fecha, a quién escribiste y cuándo hacer seguimiento.",
          ],
        },
        {
          type: "p",
          text: "Empieza con anticipación. Buscar una práctica toma semanas y varias respuestas pueden llegar tarde.",
        },
      ],
    },
    {
      id: "que-poner-en-el-curriculum",
      heading: "¿Qué poner en el currículum para una práctica?",
      blocks: [
        {
          type: "p",
          text: "Como aún no tienes cargos, tu currículum se apoya en lo que sí hiciste: ramos, proyectos, trabajos de curso, herramientas que dominas y actividades fuera de clases. Pon primero la formación y los proyectos relevantes para el área, y la fecha estimada de término de tu práctica o de tu titulación.",
        },
        {
          type: "example",
          title: "Ejemplo propio de MiApoyo: perfil breve para una práctica en administración",
          lines: [
            "Estudiante de último año de Ingeniería Comercial, busca práctica profesional de 3 meses en el área de administración y finanzas.",
            "Proyecto de curso: armé un presupuesto mensual en Excel para una pyme ficticia, con tablas dinámicas y un resumen de gastos.",
            "Herramientas: Excel intermedio, Word, correo y videollamadas.",
            "Disponibilidad: jornada completa desde marzo, con apoyo de mi institución para el convenio.",
          ],
        },
        {
          type: "p",
          text: "Es un modelo de formato: reemplaza cada dato por los tuyos y no escribas nada que no puedas explicar en una entrevista. Si quieres revisar tu documento, usa el analizador de MiApoyo en /curriculum.",
        },
      ],
    },
    {
      id: "mensaje-de-postulacion",
      heading: "¿Cómo escribir el mensaje para postular?",
      blocks: [
        {
          type: "p",
          text: "Un correo corto funciona mejor que uno largo. Di quién eres, qué necesitas y qué puedes aportar, y adjunta el currículum.",
        },
        {
          type: "example",
          title: "Ejemplo propio de MiApoyo: correo a una empresa",
          lines: [
            "Asunto: Postulación a práctica profesional, Contabilidad.",
            "Hola, equipo de Administración. Soy estudiante de Contabilidad y busco práctica profesional de 400 horas desde marzo.",
            "He trabajado con planillas de conciliación bancaria en proyectos de curso y manejo Excel intermedio.",
            "Adjunto mi currículum. Mi institución puede enviar el convenio cuando ustedes lo indiquen. Quedo atento a una conversación breve.",
            "Saludos, Nombre Apellido, teléfono.",
          ],
        },
        {
          type: "p",
          text: "Ajusta las horas al número que exija tu institución y cambia el rubro. Para cartas más completas, mira la guía de carta de presentación.",
        },
      ],
    },
    {
      id: "que-preguntar-antes-de-aceptar",
      heading: "¿Qué preguntar antes de aceptar una práctica?",
      blocks: [
        {
          type: "ul",
          items: [
            "¿Qué tareas haré y quién será mi tutor o jefatura directa?",
            "¿Cuántas horas semanales y en qué horario?",
            "¿Cómo se entregan la colación y la movilización, o la asignación?",
            "¿Qué documentos necesita la empresa de mi institución y cuándo?",
            "¿Habrá evaluación o informe al final, y quién lo firma?",
            "¿Existe posibilidad de continuar después de la práctica?",
          ],
        },
        {
          type: "p",
          text: "Pide que las condiciones queden por escrito, en el convenio o en un correo. Si algo no coincide con lo que te prometieron, habla primero con tu tutor y luego con la coordinación de prácticas de tu institución. Para dudas sobre derechos, puedes consultar a la Dirección del Trabajo.",
        },
      ],
    },
    {
      id: "despues-de-la-practica",
      heading: "¿Qué hacer cuando termina la práctica?",
      blocks: [
        {
          type: "p",
          text: "Pide el documento de término que tu institución solicite y, si fue buena la relación, una carta o mensaje de recomendación. Actualiza tu currículum con tareas concretas que hiciste y herramientas que usaste.",
        },
        {
          type: "p",
          text: "Si quieres seguir en la empresa, avísalo con tiempo a tu jefatura. Si no hay vacante, pregunta si pueden recomendarte. Cuando salgas a buscar, revisa los trabajos de entrada en la guía de trabajo sin experiencia y activa avisos en /alertas.",
        },
      ],
    },
  ],
  faq: [
    {
      question: "¿La práctica profesional tiene contrato de trabajo?",
      answer:
        "Según la Dirección del Trabajo, no corresponde escriturar un contrato de trabajo a un alumno o egresado que hace su práctica profesional, por el inciso 3° del artículo 8° del Código del Trabajo. Lo habitual es un convenio con tu institución.",
    },
    {
      question: "¿Me tienen que pagar la práctica?",
      answer:
        "La empresa debe darte colación y movilización, o pagar una asignación equivalente, según la Dirección del Trabajo. Un pago adicional depende de lo que acuerdes con ella.",
    },
    {
      question: "¿Cuántas horas dura la práctica profesional?",
      answer:
        "Lo define tu institución. Revisa el reglamento de tu carrera o consulta en la coordinación de prácticas antes de postular.",
    },
    {
      question: "¿Cuándo debo empezar a buscar práctica?",
      answer:
        "Con varias semanas de anticipación. Define el área, prepara el currículum y postula a muchas opciones a la vez.",
    },
  ],
  sources: [
    {
      label: "Dirección del Trabajo: ¿Debe escriturarse contrato de trabajo a los alumnos en práctica profesional? (Dictamen 0859/008, 2013)",
      url: "https://dt.gob.cl/portal/1628/w3-article-60783.html",
      consultedAt: "2026-11-29",
    },
    {
      label: "Dirección del Trabajo: Dictamen 1983/100 de 1995 sobre servicios de alumnos o egresados en práctica profesional",
      url: "https://dt.gob.cl/legislacion/1624/w3-article-89001.html",
      consultedAt: "2026-11-29",
    },
    {
      label: "Biblioteca del Congreso Nacional: Código del Trabajo, artículo 8°",
      url: "https://www.bcn.cl/leychile/navegar?idNorma=207436",
      consultedAt: "2026-11-29",
    },
  ],
  related: [
    "primer-empleo",
    "trabajo-sin-experiencia",
    "curriculum-sin-experiencia",
    "carta-de-presentacion",
    "como-hacer-un-curriculum",
    "entrevista-de-trabajo",
    "preguntas-entrevista-de-trabajo",
    "sueldo-minimo",
    "ley-40-horas",
    "cursos-gratis",
    "que-estudiar",
  ],
  internalLinks: [
    { href: "/herramientas/calculadora-jornada-ley-40-horas", label: "Calculadora Ley 40 horas" },
    { href: "/herramientas/calculadora-indemnizacion-anos-de-servicio", label: "Calculadora de indemnización por años de servicio" },
    { href: "/herramientas/calculadora-seguro-de-cesantia", label: "Calculadora de Seguro de Cesantía AFC" },
    { href: "/herramientas/calculadora-costo-empleador", label: "Calculadora de costo empleador" },
    { href: "/herramientas/calculadora-licencia-medica", label: "Calculadora de licencia médica" },
    { href: "/nuestra-promesa", label: "Nuestra promesa pública" },
    { href: "/empresas/publicar", label: "Publicar ofertas laborales" },
    { href: "/curriculum", label: "Analizador de currículum" },
    { href: "/alertas", label: "Alertas de empleo" },
    { href: "/sueldos/administrativo", label: "Sueldo de administrativo" },
    { href: "/guias/como-hacer-un-curriculum", label: "Cómo hacer un currículum" },
    { href: "/herramientas/calculadora-sueldo-liquido", label: "Calculadora de sueldo líquido" },
  ],
  courses: [],
  downloads: [],
  changelog: [{ date: "2026-11-29", summary: "Primera versión, en revisión." }],
}

export default guide
