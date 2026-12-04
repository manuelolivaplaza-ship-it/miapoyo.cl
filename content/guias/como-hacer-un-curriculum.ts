import type { Guide } from "./types"

const guide: Guide = {
  slug: "como-hacer-un-curriculum",
  cluster: "curriculum",
  pillar: true,
  status: "publicada",
  title: "Cómo hacer un currículum en Chile",
  h1: "Cómo hacer un currículum en Chile, paso a paso",
  description:
    "Qué poner en tu currículum, en qué orden y cómo escribir logros. Con ejemplo propio, errores a evitar y plantilla en Word para descargar.",
  answer:
    "Un buen currículum en Chile cabe en una o dos páginas, parte con tus datos de contacto y un perfil breve, ordena tu experiencia del trabajo más reciente al más antiguo y muestra logros concretos en vez de funciones. Adáptalo a cada aviso, revisa que no tenga errores y envíalo en PDF.",
  keywords: ["como hacer un curriculum", "curriculum", "cv", "formato curriculum chile"],
  readingMinutes: 7,
  authorSlug: "manuel-oliva-plaza",
  reviewerSlug: null,
  datePublished: "2026-11-29",
  dateModified: "2026-11-29",
  ymyl: false,
  sections: [
    {
      id: "que-debe-llevar",
      heading: "¿Qué debe llevar un currículum?",
      blocks: [
        {
          type: "p",
          text: "Quien revisa currículums en una empresa suele ver decenas por cargo y decide en pocos segundos si sigue leyendo. Por eso importa que lo esencial esté arriba y a la vista: quién eres, qué has hecho y cómo contactarte.",
        },
        {
          type: "ul",
          items: [
            "Datos de contacto: nombre completo, teléfono con formato +56 9, correo con tu nombre (evita apodos) y comuna o región donde vives.",
            "Perfil: dos o tres líneas con tu área, tu experiencia y lo que sabes hacer.",
            "Experiencia laboral: cargo, empresa, fechas (mes y año) y logros.",
            "Educación: título o carrera, institución y año de egreso o titulación.",
            "Cursos y certificaciones que tengan relación con el cargo.",
            "Herramientas e idiomas, con tu nivel real.",
          ],
        },
        {
          type: "p",
          text: "Las referencias no necesitan ir en el CV. Si las tienes, puedes escribir «Disponibles a solicitud» y entregarlas cuando te las pidan.",
        },
      ],
    },
    {
      id: "largo-y-orden",
      heading: "¿Cuántas páginas debe tener y en qué orden va?",
      blocks: [
        {
          type: "p",
          text: "Una página si llevas menos de cinco años trabajando; dos como máximo si tu trayectoria es larga y cada línea aporta. El formato más usado en Chile es el cronológico inverso: primero lo más reciente. Es el que mejor entienden tanto las personas como los sistemas de postulación.",
        },
        {
          type: "table",
          caption: "Orden recomendado de las secciones según tu situación",
          headers: ["Tu situación", "Primero", "Después"],
          rows: [
            ["Con experiencia relacionada", "Perfil y experiencia laboral", "Educación, cursos, herramientas"],
            ["Recién titulado o titulada", "Perfil y educación", "Prácticas, proyectos, cursos, herramientas"],
            ["Cambio de área", "Perfil que explique el cambio", "Experiencia transferible, cursos, educación"],
          ],
        },
        {
          type: "p",
          text: "Usa una tipografía simple (Calibri, Arial o similar) en tamaño 10 a 12, márgenes normales y títulos de sección claros. Un diseño sobrio se lee mejor en el celular de quien recibe tu archivo.",
        },
      ],
    },
    {
      id: "foto-rut-datos",
      heading: "¿Se pone foto, RUT, edad o estado civil?",
      blocks: [
        {
          type: "p",
          text: "En general no hace falta. La foto solo conviene si el aviso la pide. El RUT se entrega más adelante, cuando hay una oferta de contrato. La edad, el estado civil y los hijos no dicen nada sobre cómo harás el trabajo; el espacio rinde más con logros.",
        },
        {
          type: "p",
          text: "Si pones un enlace a LinkedIn o a un portafolio, revisa antes que esté al día y que muestre lo mismo que tu CV.",
        },
      ],
    },
    {
      id: "como-escribir-logros",
      heading: "¿Cómo escribo mis logros en vez de mis funciones?",
      blocks: [
        {
          type: "p",
          text: "Una función dice lo que te tocaba hacer; un logro dice lo que pasó gracias a que lo hiciste. Para cada trabajo, escribe tres a cinco viñetas con esta fórmula:",
        },
        {
          type: "ol",
          items: [
            "Empieza con un verbo en pasado: coordiné, reduje, atendí, implementé, ordené.",
            "Agrega qué hiciste y con qué herramienta o sistema.",
            "Cierra con el resultado o el alcance: una cantidad, un tiempo, un volumen. Si no tienes cifra exacta, describe el alcance real.",
          ],
        },
        {
          type: "example",
          title: "viñetas de un asistente administrativo",
          lines: [
            "Antes: «Encargado de facturación y atención de clientes».",
            "Después: «Emití y registré facturas de unos 40 clientes en el sistema de la empresa y atendí consultas por correo y teléfono, con respuesta el mismo día».",
            "Después: «Armé una planilla en Excel para controlar facturas pendientes y reduje las facturas que se pasaban de fecha sin cobrar».",
          ],
        },
        {
          type: "note",
          text: "Las cifras del ejemplo son ilustrativas. En tu CV usa solo números que puedas respaldar si te preguntan por ellos en la entrevista.",
        },
      ],
    },
    {
      id: "adaptar-al-aviso",
      heading: "¿Cómo adapto mi currículum a cada aviso?",
      blocks: [
        {
          type: "p",
          text: "No hace falta reescribirlo entero. Lee el aviso con un lápiz y marca tres cosas: las funciones principales, las herramientas que nombra y las palabras que se repiten. Después revisa tu CV:",
        },
        {
          type: "ul",
          items: [
            "Sube a las primeras viñetas lo que más se parece a lo que piden.",
            "Usa el mismo nombre para las herramientas (si piden «Excel avanzado» y tú lo manejas, escribe «Excel avanzado: tablas dinámicas y BUSCARX»).",
            "Ajusta el perfil con el nombre del cargo al que postulas.",
            "Quita lo que no aporta a ese cargo.",
          ],
        },
        {
          type: "p",
          text: "Puedes subir tu CV y el cargo en el analizador de MiApoyo para ver qué ajustar. Para saber qué mostrar según el cargo, revisa también la ficha de sueldos y habilidades del cargo.",
        },
      ],
    },
    {
      id: "revision-y-envio",
      heading: "¿Cómo reviso y envío el archivo?",
      blocks: [
        {
          type: "ol",
          items: [
            "Lee el CV en voz alta: así detectas errores de ortografía y frases largas.",
            "Verifica que las fechas cuadren y que no haya meses sin explicación que puedas aclarar en la entrevista.",
            "Prueba el teléfono y el correo que escribiste.",
            "Guarda el archivo en PDF con un nombre claro, por ejemplo «CV Nombre Apellido». Envía Word solo si el aviso lo pide.",
            "Abre el PDF en tu celular antes de enviarlo.",
          ],
        },
        {
          type: "p",
          text: "Si el aviso pide además una carta, revisa la guía de carta de presentación. Y si el proceso pasa por un sistema de postulación en línea, mira la guía de currículum ATS.",
        },
      ],
    },
    {
      id: "errores-frecuentes",
      heading: "¿Qué errores hacen que descarten un currículum?",
      blocks: [
        {
          type: "ul",
          items: [
            "Correo poco serio o con un nombre que no es el tuyo.",
            "Un objetivo genérico como «busco crecer en una empresa líder».",
            "Fechas que no cuadran o trabajos sin fecha.",
            "Más de dos páginas, o texto pegado sin espacios.",
            "Mismo CV para todos los cargos, sin cambiar nada.",
            "Datos inventados o inflados: se descubren en la entrevista o al verificar referencias.",
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: "¿Cuántas páginas debe tener un currículum en Chile?",
      answer:
        "Una página si tienes poca experiencia y hasta dos si tu trayectoria es larga. Lo importante es que cada línea sirva al cargo al que postulas.",
    },
    {
      question: "¿Debo poner mi pretensión de renta en el currículum?",
      answer:
        "Solo si el aviso lo pide. Si lo piden, escribe un rango y no una cifra única. Revisa antes cuánto se paga por el cargo en las fichas de sueldos de MiApoyo, y ten claro si hablas de sueldo bruto o líquido.",
    },
    {
      question: "¿Sirve usar una plantilla de Canva?",
      answer:
        "Sirve si es sencilla. Las plantillas con columnas, íconos o barras de nivel pueden verse bien pero leerse mal en un sistema de postulación. Ante la duda, usa un diseño de una columna con texto real.",
    },
    {
      question: "¿Qué pongo si tengo un periodo sin trabajar?",
      answer:
        "Pon las fechas tal como fueron y, si hubo estudios, cursos o trabajos informales en ese tiempo, inclúyelos. Si te preguntan en la entrevista, responde con calma y con lo que hiciste.",
    },
  ],
  sources: [],
  related: [
    "curriculum-ats",
    "curriculum-sin-experiencia",
    "carta-de-presentacion",
    "entrevista-de-trabajo",
    "preguntas-entrevista-de-trabajo",
    "primer-empleo",
    "trabajo-sin-experiencia",
    "trabajo-remoto",
  ],
  internalLinks: [
    { href: "/herramientas/calculadora-sueldo-liquido", label: "Calculadora de sueldo líquido" },
    { href: "/herramientas/calculadora-sueldo-bruto", label: "Calculadora de sueldo bruto inverso" },
    { href: "/herramientas/calculadora-indemnizacion-anos-de-servicio", label: "Calculadora de indemnización por años de servicio" },
    { href: "/herramientas/calculadora-costo-empleador", label: "Calculadora de costo empleador" },
    { href: "/herramientas/calculadora-reajuste-sueldo", label: "Calculadora de reajuste IPC, UF y UTM" },
    { href: "/ruta-salarial", label: "Ruta salarial por cargo y región" },
    { href: "/empresas/publicar", label: "Publicar ofertas laborales" },
    { href: "/curriculum", label: "Analizar mi CV contra el cargo" },
    { href: "/sueldos", label: "Sueldos por cargo y región" },
    { href: "/sueldos/administrativo", label: "Sueldo de administrativo" },
    { href: "/sueldos/analista-de-datos", label: "Sueldo de analista de datos" },
    { href: "/alertas", label: "Alertas de ofertas" },
    { href: "/herramientas/calculadora-jornada-ley-40-horas", label: "Calculadora Ley 40 horas" },
  ],
  courses: ["excel"],
  downloads: [
    { href: "/plantillas/plantilla-curriculum-chile.docx", label: "Plantilla de currículum cronológico", format: "DOCX" },
  ],
  changelog: [{ date: "2026-11-29", summary: "Primera versión completa, en revisión editorial." }],
}

export default guide
