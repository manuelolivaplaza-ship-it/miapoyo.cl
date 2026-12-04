import type { Guide } from "./types"

const guide: Guide = {
  slug: "curriculum-ats",
  cluster: "curriculum",
  pillar: false,
  status: "publicada",
  title: "Currículum ATS: qué es y cómo adaptarlo",
  h1: "Currículum ATS: qué es y cómo pasar los filtros",
  description:
    "Qué es un sistema ATS, cómo lee tu currículum y qué formato y palabras clave usar. Con un antes y después propio y sin mitos sobre filtros automáticos.",
  answer:
    "Un ATS es un software que las empresas usan para recibir, ordenar y buscar postulaciones. Para que lea bien tu currículum, usa una sola columna, títulos de sección estándar, texto real (no imágenes) y las mismas palabras del aviso cuando sean ciertas. Ningún truco reemplaza tener la experiencia que piden.",
  keywords: ["curriculum ats", "cv ats", "curriculum compatible con ats", "que es un ats"],
  readingMinutes: 7,
  authorSlug: "manuel-oliva-plaza",
  reviewerSlug: null,
  datePublished: "2026-11-29",
  dateModified: "2026-11-29",
  ymyl: false,
  sections: [
    {
      id: "que-es-un-ats",
      heading: "¿Qué es un ATS y cómo lo usan las empresas?",
      blocks: [
        {
          type: "p",
          text: "ATS son las siglas en inglés de «sistema de seguimiento de postulantes». Es el software donde una empresa publica el aviso, recibe los currículums y los organiza por etapas. Algunas empresas lo usan solo como archivo; otras buscan dentro de él por palabras, ubicación o años de experiencia; otras aplican preguntas de filtro al postular, como «¿tienes licencia clase B?».",
        },
        {
          type: "p",
          text: "No sabemos qué sistema ni qué reglas usa cada empresa, y no hay una cifra confiable de cuántas descartan postulaciones de forma automática. Lo que sí sabes es que tu archivo lo va a leer un programa antes o después que una persona. Por eso conviene que se pueda leer sin errores.",
        },
      ],
    },
    {
      id: "como-lee",
      heading: "¿Cómo lee un ATS mi currículum?",
      blocks: [
        {
          type: "p",
          text: "El sistema extrae el texto de tu archivo y trata de ubicar tus datos: nombre, contacto, cargos, empresas, fechas y estudios. Si el archivo mezcla columnas, cajas o imágenes, el texto puede salir desordenado y los datos terminan en el lugar equivocado o no aparecen.",
        },
        {
          type: "p",
          text: "Una prueba simple: abre tu PDF, selecciona todo el texto con Ctrl+A y pégalo en un bloc de notas. Si lo que ves tiene sentido y está en orden, un sistema lo leerá bien. Si aparece mezclado o falta algo, rediseña el archivo.",
        },
      ],
    },
    {
      id: "formato",
      heading: "¿Qué formato es seguro?",
      blocks: [
        {
          type: "table",
          caption: "Formato de un currículum que se lee bien en un ATS",
          headers: ["Elemento", "Mejor así", "Por qué"],
          rows: [
            ["Columnas", "Una sola columna", "Con dos columnas el texto puede leerse en desorden"],
            ["Títulos", "«Experiencia laboral», «Educación», «Habilidades»", "Los sistemas buscan títulos conocidos para ubicar cada sección"],
            ["Datos de contacto", "En el cuerpo del documento", "El encabezado y el pie de página a veces se ignoran"],
            ["Íconos y barras de nivel", "Escribe el nivel con palabras", "Un gráfico no se lee como texto"],
            ["Foto y logos", "Evítalos salvo que el aviso pida foto", "Una imagen no aporta texto"],
            ["Archivo", "PDF con texto seleccionable o Word, según pida el aviso", "Un PDF hecho de una imagen no se puede leer"],
            ["Fechas", "Mes y año en el mismo formato en todo el CV", "Facilita calcular los años de experiencia"],
          ],
        },
        {
          type: "p",
          text: "Si el aviso o el portal de postulación indica el formato, sigue esa indicación. Si no dice nada, un PDF con texto seleccionable suele funcionar; si el sistema te pide subir Word, usa Word.",
        },
      ],
    },
    {
      id: "palabras-clave",
      heading: "¿Cómo uso las palabras clave del aviso?",
      blocks: [
        {
          type: "p",
          text: "Una palabra clave es el término exacto que usa el aviso para una función o herramienta. Quien busca en un sistema escribe esos términos. Si tú los tienes y los escribes distinto, es posible que no aparezcas en la búsqueda.",
        },
        {
          type: "ol",
          items: [
            "Lee el aviso y subraya funciones, herramientas, títulos y certificaciones.",
            "Compara con tu CV. Si haces eso y no lo nombras igual, ajusta el nombre.",
            "Escribe cada término una o dos veces, dentro de una frase real de logro.",
            "Si no tienes esa experiencia, no la agregues. Se nota en la entrevista y puede costarte el cargo.",
          ],
        },
        {
          type: "example",
          title: "una viñeta antes y después",
          lines: [
            "El aviso pide: «Control de inventario, manejo de WMS, despacho a regiones».",
            "Antes: «Encargado de bodega, a cargo de que todo esté ordenado».",
            "Después: «Control de inventario y despacho a regiones en un WMS: cuadré el stock semanal y preparé los pedidos de lunes a viernes».",
          ],
        },
        {
          type: "note",
          text: "El ejemplo es ilustrativo y lo escribió MiApoyo. Usa los términos del aviso al que postulas y solo si son ciertos para ti.",
        },
      ],
    },
    {
      id: "que-evitar",
      heading: "¿Qué trucos debo evitar?",
      blocks: [
        {
          type: "ul",
          items: [
            "Texto en blanco con palabras clave escondidas. Los sistemas actuales pueden detectarlo y una persona lo ve al seleccionar el texto.",
            "Repetir diez veces la misma palabra. Hace el texto ilegible.",
            "Listas largas de herramientas que no dominas.",
            "Cambiar el título de tu cargo por uno que no tuviste.",
          ],
        },
        {
          type: "p",
          text: "El objetivo es que el sistema te lea bien, no engañarlo. Al final, un reclutador o una jefatura va a leer tu currículum, y las dos lecturas tienen que ser consistentes.",
        },
      ],
    },
    {
      id: "revisalo",
      heading: "¿Cómo reviso mi currículum antes de enviarlo?",
      blocks: [
        {
          type: "ol",
          items: [
            "Haz la prueba de copiar y pegar en un bloc de notas.",
            "Verifica que los títulos de sección sean los estándar.",
            "Compara tus términos con los del aviso.",
            "Nombra el archivo con tu nombre, por ejemplo «CV Nombre Apellido.pdf».",
            "Si quieres una segunda lectura, sube tu CV al analizador de MiApoyo y revisa los ajustes que te sugiere para el cargo.",
          ],
        },
        {
          type: "p",
          text: "Si todavía no tienes un currículum base, parte por la guía de cómo hacer un currículum. Y si es tu primer trabajo, la guía de currículum sin experiencia explica cómo ordenar proyectos y estudios para que también se lean bien en un sistema. Recuerda que la revisión final siempre es tuya: ningún analizador sabe qué es verdad en tu trayectoria.",
        },
      ],
    },
  ],
  faq: [
    {
      question: "¿Un ATS rechaza mi currículum automáticamente?",
      answer:
        "Depende de cómo lo configure cada empresa. Algunas aplican filtros de entrada, otras solo organizan las postulaciones. Como no puedes saberlo, conviene un formato legible y que respete lo que pide el aviso.",
    },
    {
      question: "¿PDF o Word para un ATS?",
      answer:
        "Sigue la indicación del aviso. Si no hay ninguna, un PDF con texto seleccionable suele leerse bien, y Word es lo más compatible cuando el sistema lo pide.",
    },
    {
      question: "¿Sirven las plantillas de Canva con un ATS?",
      answer:
        "Algunas sí y otras no. Las de una columna y sin íconos suelen leerse bien. Haz la prueba de copiar y pegar el texto para comprobarlo.",
    },
    {
      question: "¿Debo poner foto en un currículum ATS?",
      answer:
        "No es necesario. Una foto no aporta texto al sistema y ocupa espacio que puedes usar en tus logros.",
    },
  ],
  sources: [],
  related: [
    "como-hacer-un-curriculum",
    "curriculum-sin-experiencia",
    "carta-de-presentacion",
    "entrevista-de-trabajo",
    "preguntas-entrevista-de-trabajo",
    "trabajo-remoto",
    "cursos-gratis",
    "que-estudiar",
  ],
  internalLinks: [
    { href: "/herramientas/calculadora-sueldo-liquido", label: "Calculadora de sueldo líquido" },
    { href: "/herramientas/calculadora-sueldo-bruto", label: "Calculadora de sueldo bruto inverso" },
    { href: "/herramientas/comparador-ofertas-de-trabajo", label: "Comparador de ofertas laborales" },
    { href: "/herramientas/calculadora-costo-empleador", label: "Calculadora de costo empleador" },
    { href: "/herramientas/calculadora-impuesto-aguinaldo-bonos", label: "Calculadora de impuesto a aguinaldo y bonos" },
    { href: "/ruta-salarial", label: "Ruta salarial por cargo y región" },
    { href: "/nuestra-promesa", label: "Nuestra promesa pública" },
    { href: "/curriculum", label: "Analizar mi CV contra el cargo" },
    { href: "/sueldos/analista-de-inventario", label: "Sueldo de analista de inventario" },
    { href: "/alertas", label: "Alertas de ofertas" },
    { href: "/herramientas/calculadora-horas-extra", label: "Calculadora de horas extra" },
    { href: "/herramientas/calculadora-vacaciones-proporcionales", label: "Calculadora de vacaciones proporcionales" },
    { href: "/herramientas/calculadora-jornada-ley-40-horas", label: "Calculadora Ley 40 horas" },
  ],
  courses: [],
  downloads: [
    { href: "/plantillas/plantilla-curriculum-chile.docx", label: "Plantilla de currículum de una columna", format: "DOCX" },
  ],
  changelog: [{ date: "2026-11-29", summary: "Primera versión completa, en revisión editorial." }],
}

export default guide
