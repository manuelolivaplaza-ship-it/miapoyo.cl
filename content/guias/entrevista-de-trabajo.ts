import type { Guide } from "./types"

const guide: Guide = {
  slug: "entrevista-de-trabajo",
  cluster: "entrevista",
  pillar: true,
  status: "publicada",
  title: "Entrevista de trabajo: cómo prepararte",
  h1: "Entrevista de trabajo: cómo prepararte y qué esperar",
  description:
    "Cómo prepararte para una entrevista de trabajo en Chile: tipos de entrevista, método para responder, pretensión de renta y qué hacer el día y después.",
  answer:
    "Para una entrevista de trabajo, investiga la empresa y relee el aviso, prepara cuatro o cinco historias reales de tu experiencia, practica cómo responder sobre sueldo y define preguntas para hacer tú. Llega con diez minutos de anticipación, responde con ejemplos concretos y escribe un agradecimiento breve después.",
  keywords: ["entrevista de trabajo", "como prepararse para una entrevista de trabajo", "entrevista laboral"],
  readingMinutes: 8,
  authorSlug: "manuel-oliva-plaza",
  reviewerSlug: null,
  datePublished: "2026-11-29",
  dateModified: "2026-11-29",
  ymyl: false,
  sections: [
    {
      id: "antes",
      heading: "¿Qué hago antes de la entrevista?",
      blocks: [
        {
          type: "p",
          text: "La preparación se divide en cuatro tareas que caben en una tarde. No necesitas memorizar respuestas; necesitas tener claro qué quieres que sepan de ti.",
        },
        {
          type: "ol",
          items: [
            "Relee el aviso y subraya las tres funciones principales. Esas son las que van a preguntarte.",
            "Revisa qué hace la empresa: su sitio web, sus avisos y, si existe, su perfil en redes. Anota una cosa que te interese de verdad.",
            "Relee tu propio currículum. Cualquier cosa que esté escrito ahí puede ser tema de pregunta.",
            "Averigua cuánto se paga por el cargo, para no improvisar cuando te pregunten por tu pretensión de renta.",
          ],
        },
        {
          type: "p",
          text: "Si todavía no tienes el currículum ordenado, parte por ahí con la guía para hacer un currículum.",
        },
      ],
    },
    {
      id: "tipos",
      heading: "¿Qué tipos de entrevista existen?",
      blocks: [
        {
          type: "p",
          text: "Un mismo proceso puede combinar varias. Saber cuál te toca cambia cómo te preparas.",
        },
        {
          type: "table",
          caption: "Tipos de entrevista, qué se busca y cómo prepararte",
          headers: ["Tipo", "Qué buscan", "Cómo prepararte"],
          rows: [
            [
              "Llamada de filtro",
              "Confirmar disponibilidad, datos básicos y expectativa de renta",
              "Ten a mano el aviso y tu CV; contesta desde un lugar tranquilo",
            ],
            [
              "Con Recursos Humanos",
              "Revisar tu trayectoria, motivación y ajuste a la empresa",
              "Prepara historias cortas de tus trabajos y un motivo concreto para postular",
            ],
            [
              "Con la jefatura",
              "Ver si puedes hacer el trabajo y cómo trabajarías en el equipo",
              "Repasa las funciones del cargo y piensa ejemplos de problemas que resolviste",
            ],
            [
              "Grupal",
              "Observar cómo participas y escuchas",
              "Habla con claridad, deja hablar a otros y aporta sin acaparar",
            ],
            [
              "Técnica o con caso",
              "Comprobar una habilidad (Excel, atención de clientes, un cálculo)",
              "Practica con ejercicios similares y explica en voz alta cómo piensas",
            ],
          ],
        },
        {
          type: "p",
          text: "Si tu entrevista es por videollamada, prueba antes la cámara, el audio y la conexión, y elige un fondo ordenado.",
        },
      ],
    },
    {
      id: "como-responder",
      heading: "¿Cómo respondo las preguntas sobre mi experiencia?",
      blocks: [
        {
          type: "p",
          text: "Cuando te pidan un ejemplo («cuéntame de una vez que…»), ordena la respuesta en cuatro pasos. Se conoce como método STAR por sus siglas en inglés, y en español sería: situación, tarea, acción y resultado.",
        },
        {
          type: "ol",
          items: [
            "Situación: en qué contexto estabas, en una o dos frases.",
            "Tarea: qué te tocaba resolver.",
            "Acción: qué hiciste tú, no el equipo.",
            "Resultado: qué cambió y qué aprendiste.",
          ],
        },
        {
          type: "example",
          title: "respuesta modelo a «cuéntame de un problema que resolviste»",
          lines: [
            "Situación: «En la bodega donde trabajaba, los despachos llegaban con productos faltantes al menos una vez por semana».",
            "Tarea: «Mi jefe me pidió encontrar la causa».",
            "Acción: «Revisé cinco semanas de guías de despacho contra el inventario y vi que el error ocurría cuando se preparaban pedidos en el turno de la tarde sin segunda revisión. Propuse una lista de chequeo y la probé yo mismo durante dos semanas».",
            "Resultado: «Los faltantes bajaron y la lista quedó para todos los turnos. Aprendí a medir antes de proponer».",
          ],
        },
        {
          type: "note",
          text: "Es una respuesta de ejemplo hecha por MiApoyo. Usa una situación tuya; si inventas una, la siguiente pregunta te deja al descubierto.",
        },
        {
          type: "p",
          text: "Prepara cuatro o cinco historias de este tipo: un logro, un error del que aprendiste, un conflicto con alguien, algo que aprendiste rápido y algo en lo que lideraste. Con ellas cubres casi todas las preguntas habituales. Hay más ejemplos en la guía de preguntas frecuentes.",
        },
      ],
    },
    {
      id: "pretension-de-renta",
      heading: "¿Qué respondo cuando me preguntan por mi pretensión de renta?",
      blocks: [
        {
          type: "p",
          text: "Responde con un rango y aclara si es bruto o líquido. Un rango te deja espacio y muestra que conoces el mercado. Antes de la entrevista revisa los datos del cargo en la ficha de sueldos de MiApoyo; los datos oficiales son líquidos y por grupo ocupacional, así que úsalos como referencia y no como una cifra exacta para ese puesto.",
        },
        {
          type: "ul",
          items: [
            "Si no conoces el rango de la empresa, puedes pedirlo: «¿Cuál es el rango previsto para el cargo?».",
            "Si te piden un número y aún no sabes todo el alcance del cargo, di que depende de las funciones y los beneficios, y entrega un rango.",
            "No bajes tu expectativa solo por nervios: después es difícil subirla.",
          ],
        },
      ],
    },
    {
      id: "dia-de-la-entrevista",
      heading: "¿Qué hago el día de la entrevista?",
      blocks: [
        {
          type: "ul",
          items: [
            "Llega diez minutos antes. Revisa el trayecto el día anterior, sobre todo si dependes de locomoción pública.",
            "Lleva una copia impresa del CV, una libreta y algo para anotar.",
            "Vístete según el rubro, un nivel por encima del uniforme del cargo.",
            "Apaga el sonido del teléfono.",
            "Responde con ejemplos y no con adjetivos: en vez de «soy responsable», cuenta qué pasó cuando tuviste que serlo.",
            "Si no entiendes una pregunta, pide que te la repitan.",
          ],
        },
      ],
    },
    {
      id: "preguntas-para-hacer",
      heading: "¿Qué le pregunto yo a quien me entrevista?",
      blocks: [
        {
          type: "p",
          text: "Casi siempre cierran con «¿tienes alguna pregunta?». Responder que no deja una mala impresión. Ten tres preparadas:",
        },
        {
          type: "ul",
          items: [
            "¿Cómo sería un buen primer trimestre en este cargo?",
            "¿Con quién trabajaría a diario y cómo se organiza el equipo?",
            "¿Cuáles son los siguientes pasos del proceso y en qué plazo?",
          ],
        },
        {
          type: "p",
          text: "Deja temas como vacaciones o permisos para cuando haya una oferta.",
        },
      ],
    },
    {
      id: "despues",
      heading: "¿Qué hago después de la entrevista?",
      blocks: [
        {
          type: "p",
          text: "Envía un correo corto el mismo día o al siguiente: agradece el tiempo, menciona un punto de la conversación y reitera tu interés. Si pasa el plazo que te dieron sin respuesta, puedes escribir una vez más para preguntar cómo va el proceso. Mientras tanto, sigue postulando; revisa las alertas para no perder avisos nuevos.",
        },
      ],
    },
  ],
  faq: [
    {
      question: "¿Cuánto dura una entrevista de trabajo?",
      answer:
        "Depende del cargo y de la etapa. Una llamada de filtro puede durar unos minutos y una entrevista con la jefatura, cerca de una hora. Pregunta la duración al agendar para organizar tu día.",
    },
    {
      question: "¿Qué hago si me quedo en blanco?",
      answer:
        "Pide un momento para pensar. Decir «déjame pensarlo un segundo» es normal. Si no encuentras un ejemplo, cuenta uno parecido y dilo con honestidad.",
    },
    {
      question: "¿Es válido preguntar por el sueldo yo primero?",
      answer:
        "Sí, si el aviso no lo indica y el proceso ya avanzó. Hazlo con naturalidad y de manera directa, por ejemplo preguntando por el rango del cargo.",
    },
    {
      question: "¿Qué hago si no tengo experiencia en lo que piden?",
      answer:
        "Cuenta lo más cercano que hayas hecho: estudios, proyectos, voluntariados o trabajos informales, y cómo lo aprendiste. Muestra disposición con hechos, como un curso que ya hiciste.",
    },
  ],
  sources: [],
  related: [
    "preguntas-entrevista-de-trabajo",
    "como-hacer-un-curriculum",
    "carta-de-presentacion",
    "curriculum-ats",
    "primer-empleo",
    "trabajo-remoto",
    "sueldo-bruto-y-liquido",
    "sueldo-minimo",
    "ley-40-horas",
    "cursos-sence",
    "que-estudiar",
  ],
  internalLinks: [
    { href: "/herramientas/calculadora-sueldo-bruto", label: "Calculadora de sueldo bruto inverso" },
    { href: "/herramientas/comparador-ofertas-de-trabajo", label: "Comparador de ofertas laborales" },
    { href: "/herramientas/calculadora-sueldo-minimo", label: "Calculadora de sueldo mínimo" },
    { href: "/herramientas/calculadora-reajuste-sueldo", label: "Calculadora de reajuste IPC, UF y UTM" },
    { href: "/ruta-salarial", label: "Ruta salarial por cargo y región" },
    { href: "/empresas/publicar", label: "Publicar ofertas laborales" },
    { href: "/sueldos", label: "Sueldos por cargo y región" },
    { href: "/sueldos/ejecutivo-de-atencion-al-cliente", label: "Sueldo de ejecutivo de atención al cliente" },
    { href: "/alertas", label: "Alertas de ofertas" },
    { href: "/asistente", label: "Asistente IA de MiApoyo" },
    { href: "/herramientas/calculadora-sueldo-liquido", label: "Calculadora de sueldo líquido" },
    { href: "/herramientas/calculadora-jornada-ley-40-horas", label: "Calculadora Ley 40 horas" },
    { href: "/herramientas/calculadora-gratificacion", label: "Calculadora de gratificación" },
  ],
  courses: [],
  downloads: [],
  changelog: [{ date: "2026-11-29", summary: "Primera versión completa, en revisión editorial." }],
}

export default guide
