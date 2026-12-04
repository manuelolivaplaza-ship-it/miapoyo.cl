import type { Guide } from "./types"

const guide: Guide = {
  slug: "cursos-sence",
  cluster: "formacion",
  pillar: false,
  status: "publicada",
  title: "Cursos SENCE: cómo postular paso a paso",
  h1: "Cursos SENCE: requisitos y cómo postular",
  description:
    "Cómo postular a los cursos SENCE: Clave Única, buscador oficial, requisitos por situación laboral y qué hacer cuando una convocatoria figura cerrada.",
  answer:
    "Para postular a un curso SENCE entra con tu Clave Única al buscador oficial (eligetucurso.sence.cl), elige el programa según tu situación laboral, revisa sus requisitos de edad y estudios y haz clic en «Postula aquí». Algunos cursos en línea no tienen cupos limitados; otros programas abren y cierran convocatorias durante el año.",
  keywords: [
    "cursos sence",
    "cursos sence gratis",
    "como postular a cursos sence",
    "sence postulación",
    "cursos sence para cesantes",
  ],
  readingMinutes: 6,
  authorSlug: "manuel-oliva-plaza",
  reviewerSlug: null,
  datePublished: "2026-11-29",
  dateModified: "2026-11-29",
  ymyl: false,
  sections: [
    {
      id: "que-es-sence",
      heading: "¿Qué son los cursos SENCE?",
      blocks: [
        {
          type: "p",
          text: "SENCE es el Servicio Nacional de Capacitación y Empleo. Su sitio reúne programas de capacitación para personas sin trabajo, para trabajadores de micro y pequeñas empresas y para trabajadores de empresas, además de subsidios al empleo y orientación laboral. Algunos cursos son gratuitos; en otros, las condiciones de costo dependen del programa. La ficha de cada uno dice cuál es su caso.",
        },
        {
          type: "p",
          text: "Esta guía explica el trámite de postulación, paso a paso y con los requisitos que SENCE publica. Si buscas un listado de cursos gratuitos con certificado, revisa la guía principal de cursos gratis.",
        },
      ],
    },
    {
      id: "paso-a-paso",
      heading: "¿Cómo postulo a un curso SENCE?",
      blocks: [
        {
          type: "ol",
          items: [
            "Consigue tu Clave Única y confirma que tu RUT está vigente. El ingreso a los trámites de SENCE se hace con Clave Única.",
            "Entra a sence.gob.cl/personas y elige la sección que calza contigo: personas sin trabajo, trabajador o trabajadora de pequeño negocio o trabajador o trabajadora de empresa.",
            "Abre la ficha del programa y revisa edad mínima, nivel de estudios, situación laboral y si la postulación está abierta o cerrada.",
            "Postula con el botón «Postula aquí», que te lleva al buscador oficial. Allí eliges el curso y la sede o modalidad.",
            "Guarda el comprobante de tu postulación y revisa tu correo: la matrícula suele quedar condicionada a que confirmes tus requisitos.",
          ],
        },
        {
          type: "p",
          text: "El buscador oficial de cursos está en eligetucurso.sence.cl. Para cursos de empresa existe una sección propia en eligemejor.sence.cl. Si necesitas ayuda, el centro de llamadas atiende al 600 712 0028 o al ✽8088 (lunes a jueves de 9:00 a 18:00 y viernes de 9:00 a 17:00), por videollamada de lunes a viernes de 9:00 a 17:00 o en el Buzón Ciudadano.",
        },
      ],
    },
    {
      id: "requisitos",
      heading: "¿Qué requisitos piden?",
      blocks: [
        {
          type: "p",
          text: "No hay un requisito único: cada programa define los suyos. Estos son los que publica SENCE en sus fichas, revisados el 29 de noviembre de 2026.",
        },
        {
          type: "table",
          caption: "Requisitos de programas SENCE según sus fichas oficiales",
          headers: ["Programa", "Requisitos publicados", "Estado a la fecha"],
          rows: [
            [
              "Cursos en línea (tecnología, emprendimiento y liderazgo)",
              "Mayores de 18 años",
              "Disponible; sin límite de cupos salvo iniciativas puntuales",
            ],
            [
              "Microsoft y SENCE (inteligencia artificial)",
              "Mayor de 18 años, Clave Única y RUT vigente",
              "ExperiencIA disponible hasta el 31 de diciembre de 2026",
            ],
            [
              "Potencia+ (eClass)",
              "Mayor de 16 años, RUT vigente y Clave Única (el listado general dice 18; confirma en la ficha)",
              "Disponible; cupos ilimitados",
            ],
            [
              "Fórmate para el Trabajo, Registro Especial",
              "Desde los 16 años, 60 % más vulnerable del Registro Social de Hogares y no estar en otro curso SENCE",
              "Disponible en la lista de personas sin trabajo",
            ],
            [
              "Gradúate",
              "Mayor de 18 años, RUT vigente y Clave Única",
              "Cupos ilimitados; las fechas de examen las fija el Mineduc",
            ],
          ],
        },
        {
          type: "p",
          text: "Un ejemplo de por qué conviene leer las bases: la convocatoria de abril de 2026 de Reinvéntate y Talento Digital pedía estar cesante, tener más de 18 años y enseñanza media completa, un ingreso bruto promedio de hasta $1.200.000 en los últimos 12 meses y al menos 3 cotizaciones en los últimos 36 meses. La postulación se hacía en dos pasos, con Clave Única y luego en el portal del programa, y la prueba debía rendirse dentro de 72 horas. Esa convocatoria figura cerrada, pero muestra el tipo de requisitos que suelen aparecer.",
        },
      ],
    },
    {
      id: "convocatoria-cerrada",
      heading: "¿Qué hago si el programa aparece cerrado?",
      blocks: [
        {
          type: "ul",
          items: [
            "Anota el nombre exacto del programa y vuelve a revisar su ficha cada cierto tiempo: las convocatorias se abren por periodos.",
            "Mientras tanto, usa los cursos en línea, que no tienen la misma restricción de cupos.",
            "Consulta en la Oficina Municipal de Información Laboral (OMIL) de tu comuna, que SENCE lista entre sus servicios, o en tu oficina regional de SENCE.",
            "Si recibes el Fondo de Cesantía Solidario, revisa las Becas FCS, pensadas para quienes lo reciben. En la fecha de revisión figuraban cerradas.",
          ],
        },
      ],
    },
    {
      id: "despues-de-postular",
      heading: "¿Qué pasa después de postular?",
      blocks: [
        {
          type: "p",
          text: "En los cursos en línea, ingresas a la plataforma con tu Clave Única y avanzas a tu ritmo, dentro del plazo de cada curso. En programas con cupos, la postulación es solo la primera etapa: la matrícula depende de que cumplas los requisitos y de que haya cupos. El diploma lo entrega la institución que ejecuta el curso.",
        },
        {
          type: "p",
          text: "Cuando termines, agrega el curso a tu currículum con su nombre exacto, la institución y el año. Si quieres elegir bien qué estudiar, mira cuánto se paga en los cargos de tu interés.",
        },
      ],
    },
  ],
  faq: [
    {
      question: "¿Los cursos SENCE son gratis?",
      answer:
        "SENCE describe como gratuitos los cursos en línea de alta demanda laboral, los de Microsoft y SENCE y Fórmate para el Trabajo. Las fichas de Potencia+ y Gradúate no detallan el costo, y en otros programas depende de cada caso. Confirma las condiciones en la ficha oficial antes de inscribirte.",
    },
    {
      question: "¿Necesito Clave Única?",
      answer:
        "El ingreso a los trámites de SENCE se hace con Clave Única, y varios programas lo exigen de forma expresa junto con RUT vigente.",
    },
    {
      question: "¿Puedo postular si trabajo?",
      answer:
        "Sí. SENCE tiene secciones para trabajadores de pequeños negocios y de empresas, y cursos en línea para personas mayores de 18 años. Cada programa define sus requisitos.",
    },
    {
      question: "¿Dónde pido ayuda con mi postulación?",
      answer:
        "En el centro de llamadas 600 712 0028 o ✽8088, por videollamada, en el Buzón Ciudadano de SENCE o en tu oficina regional.",
    },
  ],
  sources: [
    {
      label: "SENCE: Inicio, programas y servicios para personas",
      url: "https://sence.gob.cl",
      consultedAt: "2026-11-29",
    },
    {
      label: "SENCE: Personas sin trabajo",
      url: "https://sence.gob.cl/personas/personassintrabajo",
      consultedAt: "2026-11-29",
    },
    {
      label: "SENCE: Trabajador/a de pequeño negocio",
      url: "https://sence.gob.cl/personas/trabajadorpequenonegocio",
      consultedAt: "2026-11-29",
    },
    {
      label: "SENCE: Cursos en línea",
      url: "https://sence.gob.cl/personas/cursos-en-linea",
      consultedAt: "2026-11-29",
    },
    {
      label: "SENCE: Microsoft y Sence",
      url: "https://sence.gob.cl/personas/microsoft-y-sence",
      consultedAt: "2026-11-29",
    },
    {
      label: "SENCE: Potencia+ Tu Futuro Laboral",
      url: "https://sence.gob.cl/personas/potencia-tu-futuro-laboral",
      consultedAt: "2026-11-29",
    },
    {
      label: "SENCE: Fórmate para el Trabajo, Registro Especial",
      url: "https://sence.gob.cl/personas/formate-para-el-trabajo-registro-especial",
      consultedAt: "2026-11-29",
    },
    {
      label: "SENCE: Gradúate",
      url: "https://sence.gob.cl/personas/graduate",
      consultedAt: "2026-11-29",
    },
    {
      label: "SENCE: Bases de postulación Becas Reinvéntate SENCE y Talento Digital (abril 2026)",
      url: "https://sence.gob.cl/sites/default/files/bases_postulacion_reinv_sence-td_abril_2026.pdf",
      consultedAt: "2026-11-29",
    },
  ],
  related: [
    "cursos-gratis",
    "que-estudiar",
    "seguro-de-cesantia",
    "finiquito",
    "indemnizacion-por-anos-de-servicio",
    "carta-de-renuncia",
    "trabajo-remoto",
    "curriculum-ats",
  ],
  internalLinks: [
    { href: "/herramientas/calculadora-costo-empleador", label: "Calculadora de costo empleador" },
    { href: "/herramientas/calculadora-indemnizacion-anos-de-servicio", label: "Calculadora de indemnización por años de servicio" },
    { href: "/herramientas/calculadora-seguro-de-cesantia", label: "Calculadora de Seguro de Cesantía AFC" },
    { href: "/herramientas/calculadora-sueldo-minimo", label: "Calculadora de sueldo mínimo" },
    { href: "/herramientas/calculadora-licencia-medica", label: "Calculadora de licencia médica" },
    { href: "/ruta-salarial", label: "Ruta salarial por cargo y región" },
    { href: "/empresas/publicar", label: "Publicar ofertas laborales" },
    { href: "/sueldos", label: "Sueldos por cargo" },
    { href: "/curriculum", label: "Revisa tu currículum" },
    { href: "/herramientas/calculadora-finiquito", label: "Calculadora de finiquito" },
    { href: "/herramientas/calculadora-horas-extra", label: "Calculadora de horas extra" },
    { href: "/herramientas/calculadora-vacaciones-proporcionales", label: "Calculadora de vacaciones proporcionales" },
    { href: "/herramientas/calculadora-gratificacion", label: "Calculadora de gratificación" },
  ],
  courses: [],
  downloads: [],
  changelog: [{ date: "2026-11-29", summary: "Versión inicial; requisitos tomados de las fichas oficiales de SENCE." }],
}

export default guide
