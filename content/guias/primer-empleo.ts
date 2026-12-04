import type { Guide } from "./types"

const guide: Guide = {
  slug: "primer-empleo",
  cluster: "primer-empleo",
  pillar: true,
  status: "publicada",
  title: "Primer empleo en Chile: guía paso a paso",
  h1: "Primer empleo en Chile: cómo conseguirlo, paso a paso",
  description:
    "Guía para conseguir tu primer empleo o práctica en Chile: qué camino elegir, qué preparar, cómo postular, qué revisar en tu primer contrato y dónde seguir.",
  answer:
    "Para conseguir tu primer empleo, elige primero el camino que te sirve (práctica, trabajo de entrada, media jornada o proyectos propios), arma un currículum con lo que ya has hecho, postula de forma ordenada a muchos avisos y prepara la entrevista. Al aceptar, pide tu contrato por escrito y revisa tu liquidación.",
  keywords: [
    "primer empleo",
    "primer empleo Chile",
    "cómo conseguir mi primer trabajo",
    "buscar primer trabajo",
    "primer trabajo recién egresado",
  ],
  readingMinutes: 7,
  authorSlug: "manuel-oliva-plaza",
  reviewerSlug: null,
  datePublished: "2026-11-29",
  dateModified: "2026-11-29",
  ymyl: true,
  sections: [
    {
      id: "por-donde-partir",
      heading: "¿Por dónde partir si nunca has trabajado?",
      blocks: [
        {
          type: "p",
          text: "Parte por decidir qué tipo de primer paso necesitas, porque cada uno tiene reglas y herramientas distintas. No tienes que elegir el trabajo de tu vida: el objetivo del primer empleo es sumar experiencia comprobable y referencias.",
        },
        {
          type: "table",
          caption: "Cuatro caminos para un primer empleo",
          headers: ["Camino", "Para quién sirve", "Dónde profundizar"],
          rows: [
            ["Práctica profesional", "Quien necesita titularse y tiene que hacer práctica", "Guía de práctica profesional"],
            ["Trabajo de entrada", "Quien busca empleo y aún no tiene experiencia formal", "Guía de trabajo sin experiencia"],
            ["Media jornada o part time", "Quien estudia y necesita compatibilizar horarios", "Más abajo en esta guía"],
            ["Proyectos propios o voluntariado", "Quien quiere mostrar habilidades antes de la primera oferta", "Más abajo en esta guía"],
          ],
        },
        {
          type: "p",
          text: "Puedes combinar dos caminos. Lo importante es que cada uno te deje algo concreto que escribir en el currículum.",
        },
      ],
    },
    {
      id: "que-preparar",
      heading: "¿Qué debes preparar antes de postular?",
      blocks: [
        {
          type: "ol",
          items: [
            "Un currículum de una página con formación, proyectos, herramientas y datos de contacto. La guía de cómo hacer un currículum explica la estructura.",
            "Una versión de ese currículum para cada tipo de cargo al que apuntas, con las palabras que usan los avisos.",
            "Una carta o mensaje breve que puedas adaptar a cada postulación.",
            "Un correo con nombre serio y un perfil de LinkedIn al día, si el rubro lo usa.",
            "Una lista con lo que haces bien: tres ejemplos concretos que puedas contar en una entrevista.",
          ],
        },
        {
          type: "p",
          text: "Con tu documento listo, puedes revisarlo con el analizador de MiApoyo en /curriculum. Y si no tienes cargos que mostrar, la guía de currículum sin experiencia te da ideas.",
        },
      ],
    },
    {
      id: "donde-y-como-postular",
      heading: "¿Dónde y cómo postular a tu primer empleo?",
      blocks: [
        {
          type: "p",
          text: "Combina tres frentes a la vez: portales de empleo, contacto directo con empresas y tu red. Depender de uno solo alarga la búsqueda.",
        },
        {
          type: "ul",
          items: [
            "Portales de empleo y la Bolsa Nacional de Empleo, con alertas para recibir avisos nuevos.",
            "La Oficina Municipal de Información Laboral (OMIL) de tu comuna.",
            "Bolsa de trabajo y prácticas de tu institución de estudios.",
            "Contactos directos: profesores, familiares, conocidos y gente que ya trabaja en tu rubro.",
          ],
        },
        {
          type: "p",
          text: "Activa avisos en /alertas y lleva una planilla simple para no perder el hilo.",
        },
        {
          type: "example",
          title: "Ejemplo propio de MiApoyo: planilla de seguimiento",
          lines: [
            "Columnas: empresa, cargo, fecha de postulación, enlace del aviso, contacto, respuesta, próxima acción.",
            "Fila de muestra: Comercial Ejemplo, vendedor/a, 3 de marzo, enlace, correo de RR. HH., sin respuesta, escribir seguimiento el 10 de marzo.",
          ],
        },
      ],
    },
    {
      id: "entrevista",
      heading: "¿Cómo prepararte para tu primera entrevista?",
      blocks: [
        {
          type: "p",
          text: "Investiga qué hace la empresa, repasa el aviso y prepara respuestas para las preguntas más comunes. Para cada una, usa un ejemplo real tuyo, aunque sea de estudios o voluntariado. Ensayar en voz alta con alguien cercano ayuda más que leer en silencio.",
        },
        {
          type: "p",
          text: "Las guías de entrevista de trabajo y de preguntas de entrevista tienen respuestas modelo que puedes adaptar. Llega con tiempo, lleva tu currículum y confirma el lugar o el enlace el día anterior.",
        },
      ],
    },
    {
      id: "trabajo-para-estudiantes",
      heading: "¿Hay una modalidad especial para estudiantes que trabajan?",
      blocks: [
        {
          type: "p",
          text: "Sí. La Ley 21.165 creó una jornada parcial alternativa para estudiantes trabajadores. Según la Dirección del Trabajo, es para personas de 18 a 24 años inclusive que cursan estudios regulares o un proceso de tesis en una institución reconocida. El estudiante debe presentar un certificado de su institución que acredite su calidad de alumno.",
        },
        {
          type: "p",
          text: "Si calzas con esos requisitos, pregunta al empleador si esa modalidad está disponible. Los detalles, como el tope de horas por día y el permiso para rendir exámenes, están en el dictamen de la Dirección del Trabajo que figura en las fuentes.",
        },
        {
          type: "note",
          text: "Información referencial; no reemplaza asesoría legal.",
        },
      ],
    },
    {
      id: "primer-contrato",
      heading: "¿Qué revisar al aceptar tu primer trabajo?",
      blocks: [
        {
          type: "ul",
          items: [
            "Pide el contrato por escrito y una copia firmada antes de empezar.",
            "Revisa cargo y funciones, jornada y horario, lugar de trabajo, sueldo y fecha de pago.",
            "Pregunta por beneficios y cómo se calculan, como colación, movilización o bonos.",
            "Guarda tus liquidaciones: ahí aparecen los descuentos previsionales y de salud.",
            "Si algo no queda claro o no coincide con lo conversado, consulta antes de firmar.",
          ],
        },
        {
          type: "p",
          text: "Para saber qué esperar del cargo, mira las fichas de /sueldos. Son datos de grupo ocupacional, no ofertas. Ante dudas de derechos, puedes consultar a la Dirección del Trabajo.",
        },
      ],
    },
    {
      id: "sin-red-de-contactos",
      heading: "¿Qué hago si no tengo contactos en ningún rubro?",
      blocks: [
        {
          type: "p",
          text: "Es lo más común en el primer empleo, y se construye. Cuéntale a profesores, compañeros mayores y familiares qué cargo buscas, con una frase concreta y no con un «cualquier cosa». Escribe a personas que ya trabajan en el rubro y pídeles diez minutos para preguntarles cómo partieron. Un mensaje amable y breve suele recibir respuesta.",
        },
        {
          type: "example",
          title: "Ejemplo propio de MiApoyo: mensaje a una persona del rubro",
          lines: [
            "Hola, Nombre. Soy estudiante de Logística y vi que trabajas en bodega en una empresa de distribución. Estoy buscando mi primer empleo en el área. ¿Podrías contarme en diez minutos cómo partiste y qué conviene mostrar en un currículum? Gracias de antemano.",
          ],
        },
      ],
    },
    {
      id: "que-hacer-despues",
      heading: "¿Qué hacer durante los primeros meses?",
      blocks: [
        {
          type: "p",
          text: "Pregunta, toma nota y cumple los plazos. Pide retroalimentación a tu jefatura al mes y a los tres meses, y guarda ejemplos de lo que lograste. Eso será el contenido de tu próximo currículum.",
        },
      ],
    },
  ],
  faq: [
    {
      question: "¿Qué hago si no tengo experiencia para mi primer trabajo?",
      answer:
        "Usa lo que sí tienes: estudios, proyectos, voluntariado y trabajos informales. Postula a cargos de entrada y cuéntalos en tu currículum como logros concretos.",
    },
    {
      question: "¿Cuánto tarda en salir el primer empleo?",
      answer:
        "Depende del rubro, la comuna y de cuántas postulaciones hagas. Postular de forma constante y pedir retroalimentación acorta el proceso.",
    },
    {
      question: "¿Un estudiante puede trabajar part time?",
      answer:
        "Sí. Existe una jornada parcial alternativa para estudiantes trabajadores de 18 a 24 años, según la Dirección del Trabajo. También hay empleos con horarios flexibles que pacta cada empresa.",
    },
    {
      question: "¿Práctica profesional y primer empleo son lo mismo?",
      answer:
        "No. La práctica es un requisito para titularte y, según la Dirección del Trabajo, no genera contrato de trabajo. El empleo sí tiene contrato.",
    },
  ],
  sources: [
    {
      label: "Dirección del Trabajo: ORD. 4533/28 de 2019, jornada parcial alternativa para trabajadores estudiantes (Ley 21.165)",
      url: "https://www.dt.gob.cl/legislacion/1624/w3-article-117561.html",
      consultedAt: "2026-11-29",
    },
    {
      label: "Dirección del Trabajo: ¿Debe escriturarse contrato de trabajo a los alumnos en práctica profesional?",
      url: "https://dt.gob.cl/portal/1628/w3-article-60783.html",
      consultedAt: "2026-11-29",
    },
  ],
  related: [
    "practica-profesional",
    "trabajo-sin-experiencia",
    "curriculum-sin-experiencia",
    "carta-de-presentacion",
    "entrevista-de-trabajo",
    "sueldo-minimo",
    "sueldo-bruto-y-liquido",
    "ley-40-horas",
    "cursos-sence",
    "que-estudiar",
    "seguro-de-cesantia",
  ],
  internalLinks: [
    { href: "/herramientas/calculadora-sueldo-liquido", label: "Calculadora de sueldo líquido" },
    { href: "/herramientas/calculadora-sueldo-bruto", label: "Calculadora de sueldo bruto inverso" },
    { href: "/herramientas/calculadora-sueldo-minimo", label: "Calculadora de sueldo mínimo" },
    { href: "/herramientas/comparador-ofertas-de-trabajo", label: "Comparador de ofertas laborales" },
    { href: "/herramientas/calculadora-impuesto-aguinaldo-bonos", label: "Calculadora de impuesto a aguinaldo y bonos" },
    { href: "/herramientas/calculadora-reajuste-sueldo", label: "Calculadora de reajuste IPC, UF y UTM" },
    { href: "/nuestra-promesa", label: "Nuestra promesa pública" },
    { href: "/curriculum", label: "Analizador de currículum" },
    { href: "/alertas", label: "Alertas de empleo" },
    { href: "/sueldos", label: "Sueldos por cargo" },
    { href: "/sueldos/asistente-administrativo", label: "Sueldo de asistente administrativo/a" },
    { href: "/guias/como-hacer-un-curriculum", label: "Cómo hacer un currículum" },
    { href: "/herramientas/calculadora-gratificacion", label: "Calculadora de gratificación" },
    { href: "/herramientas/calculadora-jornada-ley-40-horas", label: "Calculadora Ley 40 horas" },
  ],
  courses: [],
  downloads: [],
  changelog: [{ date: "2026-11-29", summary: "Primera versión, en revisión." }],
}

export default guide
