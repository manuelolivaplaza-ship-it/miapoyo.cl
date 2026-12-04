import type { Guide } from "./types"

const guide: Guide = {
  slug: "carta-de-presentacion",
  cluster: "carta-y-postulacion",
  pillar: true,
  status: "publicada",
  title: "Carta de presentación: cómo escribirla",
  h1: "Carta de presentación: cómo escribirla y qué poner",
  description:
    "Cómo escribir una carta de presentación en tres párrafos, con un ejemplo completo propio, errores comunes y una plantilla en Word para descargar.",
  answer:
    "Una carta de presentación es un texto de media página que acompaña tu currículum y explica por qué postulas a ese cargo y a esa empresa. Tiene tres párrafos: quién eres y a qué postulas, qué evidencia tienes que responde al aviso, y qué puedes aportar. Se adapta en cada postulación.",
  keywords: ["carta de presentacion", "carta de presentacion ejemplo", "como hacer una carta de presentacion"],
  readingMinutes: 6,
  authorSlug: "manuel-oliva-plaza",
  reviewerSlug: null,
  datePublished: "2026-11-29",
  dateModified: "2026-11-29",
  ymyl: false,
  sections: [
    {
      id: "para-que-sirve",
      heading: "¿Para qué sirve una carta de presentación y cuándo se pide?",
      blocks: [
        {
          type: "p",
          text: "El currículum enumera lo que hiciste. La carta explica por qué eso importa para este cargo en particular. Sirve para unir los puntos que el CV no puede: por qué cambias de área, qué te atrae de la empresa o cuál de tus trabajos se parece más a lo que buscan.",
        },
        {
          type: "p",
          text: "No todas las postulaciones la piden. Si el aviso la solicita, escríbela. Si no la menciona, no es obligatoria, pero un correo breve con tres o cuatro líneas bien escritas cumple la misma función cuando postulas por correo directo.",
        },
      ],
    },
    {
      id: "estructura",
      heading: "¿Qué estructura tiene una carta de presentación?",
      blocks: [
        {
          type: "p",
          text: "Media página, tres párrafos y un tono cordial y directo. Esta es la estructura que recomendamos:",
        },
        {
          type: "ol",
          items: [
            "Primer párrafo: cargo al que postulas, dónde viste el aviso y una razón concreta por la que te interesa esa empresa.",
            "Segundo párrafo: dos o tres cosas de tu experiencia o estudios que responden a lo que pide el aviso, cada una con un hecho.",
            "Tercer párrafo: qué puedes aportar, tu disponibilidad para una entrevista y un cierre simple.",
          ],
        },
        {
          type: "p",
          text: "Arriba van tu nombre, contacto y la fecha. Si conoces el nombre de quien selecciona, dirígete a esa persona; si no, escribe «Equipo de Selección». Agrega el asunto con el nombre exacto del cargo.",
        },
      ],
    },
    {
      id: "ejemplo",
      heading: "¿Cómo se ve una carta de presentación completa?",
      blocks: [
        {
          type: "p",
          text: "Este ejemplo es para un cargo administrativo en una empresa de distribución. Los datos son ficticios.",
        },
        {
          type: "example",
          title: "postulación a Asistente Administrativo",
          lines: [
            "Asunto: Postulación a Asistente Administrativo",
            "Estimado equipo de Selección:",
            "Les escribo para postular al cargo de Asistente Administrativo que publicaron esta semana. Me interesa porque la empresa distribuye a comercios de regiones, y trabajé tres años en una operación parecida donde la coordinación diaria con bodega y ventas era lo central.",
            "En mi último trabajo emitía y registraba facturas, llevaba el control de pagos pendientes en Excel y atendía a clientes por teléfono y correo. Con una planilla que armé para seguir las facturas por vencer, logramos que el equipo de cobranza supiera cada lunes qué llamar primero. Además, manejo Excel con tablas dinámicas, que el aviso menciona como requisito.",
            "Puedo aportar orden en los documentos y rapidez en la atención desde el primer mes. Tengo disponibilidad inmediata y quedo atenta a coordinar una entrevista cuando les acomode.",
            "Saludos cordiales,",
            "[Nombre y apellido], +56 9 [número], [correo]",
          ],
        },
        {
          type: "note",
          text: "No copies este texto. Si lo copias tal cual, quien revisa varias cartas lo nota. Úsalo como molde y cambia los hechos por los tuyos.",
        },
      ],
    },
    {
      id: "como-adaptar",
      heading: "¿Cómo adapto la carta a cada empresa?",
      blocks: [
        {
          type: "p",
          text: "Cambia tres cosas cada vez: el nombre del cargo, la razón por la que te interesa esa empresa y los logros que eliges destacar. Esa razón no puede ser genérica. Revisa la página de la empresa, sus avisos y lo que hace; con dos minutos basta para escribir algo verdadero y específico.",
        },
        {
          type: "ul",
          items: [
            "Lee el aviso y elige dos requisitos para los que tengas una prueba concreta.",
            "Usa las mismas palabras del aviso cuando describas lo que sabes hacer, siempre que sea cierto.",
            "Guarda una versión base y reescribe el segundo párrafo en cada postulación.",
          ],
        },
      ],
    },
    {
      id: "errores",
      heading: "¿Qué errores conviene evitar?",
      blocks: [
        {
          type: "ul",
          items: [
            "Repetir el currículum con otras palabras.",
            "Empezar con «me dirijo a ustedes para presentarme» sin decir a qué cargo postulas.",
            "Escribir sobre lo que quieres recibir en vez de lo que puedes aportar.",
            "Dejar el nombre de otra empresa por no revisar un texto pegado.",
            "Pasarse de una página.",
          ],
        },
      ],
    },
    {
      id: "pretension-de-renta",
      heading: "¿Debo incluir la pretensión de renta en la carta?",
      blocks: [
        {
          type: "p",
          text: "Solo si el aviso la pide de forma explícita. En ese caso, pon un rango y aclara si hablas de sueldo bruto o líquido. Para elegir el rango, mira los datos oficiales del cargo en las fichas de sueldos de MiApoyo, que muestran cómo se calcularon y de qué periodo son.",
        },
      ],
    },
    {
      id: "enviar",
      heading: "¿Cómo la envío?",
      blocks: [
        {
          type: "p",
          text: "Si postulas por un portal, pega el texto en el campo de carta o adjúntala en PDF. Si postulas por correo, puedes escribirla en el cuerpo del mensaje y adjuntar el currículum. Pon en el asunto el cargo y tu nombre, por ejemplo «Postulación Asistente Administrativo, Nombre Apellido».",
        },
        {
          type: "p",
          text: "Cuando el aviso no pide carta, una versión de cuatro líneas en el cuerpo del correo cumple la misma función y se lee en el celular sin abrir ningún archivo.",
        },
        {
          type: "example",
          title: "versión corta para el cuerpo de un correo",
          lines: [
            "Hola, postulo al cargo de Asistente Administrativo publicado esta semana. Trabajé tres años en facturación y cobranza, y manejo Excel con tablas dinámicas, como piden en el aviso.",
            "Adjunto mi currículum en PDF. Tengo disponibilidad inmediata y puedo reunirme cuando les acomode.",
            "Saludos, [Nombre y apellido], +56 9 [número]",
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: "¿La carta de presentación es obligatoria?",
      answer:
        "Solo cuando el aviso la pide. Aun así, una carta breve y bien dirigida puede ayudarte en cargos donde el CV deja dudas, como un cambio de área o poca experiencia.",
    },
    {
      question: "¿Cuánto debe medir una carta de presentación?",
      answer:
        "Media página, de unas 150 a 250 palabras. Nadie la lee con atención si ocupa más de una página.",
    },
    {
      question: "¿Puedo usar la misma carta para todos los avisos?",
      answer:
        "Puedes usar la misma base, pero cambia el cargo, el motivo por el que te interesa esa empresa y los logros que destacas. Una carta idéntica se nota.",
    },
    {
      question: "¿Qué hago si no sé el nombre de quien selecciona?",
      answer:
        "Escribe «Equipo de Selección» o «Estimado equipo de Recursos Humanos». No inventes un nombre ni escribas «A quien corresponda».",
    },
  ],
  sources: [],
  related: [
    "como-hacer-un-curriculum",
    "curriculum-ats",
    "curriculum-sin-experiencia",
    "entrevista-de-trabajo",
    "preguntas-entrevista-de-trabajo",
    "trabajo-sin-experiencia",
    "primer-empleo",
    "practica-profesional",
    "carta-de-renuncia",
  ],
  internalLinks: [
    { href: "/herramientas/comparador-ofertas-de-trabajo", label: "Comparador de ofertas laborales" },
    { href: "/herramientas/calculadora-sueldo-bruto", label: "Calculadora de sueldo bruto inverso" },
    { href: "/herramientas/calculadora-seguro-de-cesantia", label: "Calculadora de Seguro de Cesantía AFC" },
    { href: "/herramientas/calculadora-impuesto-aguinaldo-bonos", label: "Calculadora de impuesto a aguinaldo y bonos" },
    { href: "/nuestra-promesa", label: "Nuestra promesa pública" },
    { href: "/empresas/publicar", label: "Publicar ofertas laborales" },
    { href: "/sueldos", label: "Sueldos por cargo y región" },
    { href: "/sueldos/asistente-administrativo", label: "Sueldo de asistente administrativo" },
    { href: "/curriculum", label: "Analizar mi CV contra el cargo" },
    { href: "/alertas", label: "Alertas de ofertas" },
    { href: "/herramientas/calculadora-sueldo-liquido", label: "Calculadora de sueldo líquido" },
    { href: "/herramientas/calculadora-gratificacion", label: "Calculadora de gratificación" },
  ],
  courses: [],
  downloads: [
    { href: "/plantillas/plantilla-carta-de-presentacion.docx", label: "Plantilla de carta de presentación", format: "DOCX" },
  ],
  changelog: [{ date: "2026-11-29", summary: "Primera versión completa, en revisión editorial." }],
}

export default guide
