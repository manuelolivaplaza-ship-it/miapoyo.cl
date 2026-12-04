import type { Guide } from "./types"
import { programbiUrl } from "@/lib/programbi"

const guide: Guide = {
  slug: "que-estudiar",
  cluster: "formacion",
  pillar: false,
  status: "publicada",
  title: "Qué estudiar: cómo elegir carrera con datos",
  h1: "Qué estudiar: cómo decidir con datos y no solo por intuición",
  description:
    "Un método en 5 pasos para decidir qué estudiar en Chile: tus intereses, el cargo al que llegas, el sueldo, la empleabilidad y el financiamiento.",
  answer:
    "Para decidir qué estudiar, parte por el cargo al que quieres llegar y no por el nombre de la carrera. Compara sueldo y empleabilidad con datos oficiales, revisa cuánto dura y cuánto cuesta, y prueba el contenido antes de matricularte. Una carrera técnica, profesional o un curso corto pueden llevar al mismo cargo.",
  keywords: [
    "que estudiar",
    "que carrera estudiar",
    "como elegir una carrera",
    "que estudiar para ganar bien",
    "carreras con trabajo en chile",
  ],
  readingMinutes: 6,
  authorSlug: "manuel-oliva-plaza",
  reviewerSlug: null,
  datePublished: "2026-11-29",
  dateModified: "2026-11-29",
  ymyl: false,
  sections: [
    {
      id: "metodo",
      heading: "¿Cómo decido qué estudiar?",
      blocks: [
        {
          type: "p",
          text: "No existe una carrera correcta para todos, ni una respuesta rápida que valga para cualquiera. Lo que sí existe es un orden de preguntas que reduce el riesgo de equivocarte. Este es el que proponemos en MiApoyo:",
        },
        {
          type: "ol",
          items: [
            "Define qué quieres hacer en el día a día: trabajar con personas, con números, con las manos, con tecnología.",
            "Busca qué cargos hacen eso y cuánto se paga en ellos.",
            "Compara las carreras que llevan a esos cargos: duración, costo, empleabilidad e ingreso.",
            "Revisa cómo financiarla.",
            "Prueba antes de comprometerte: un curso corto, una conversación con alguien que ya trabaja en eso.",
          ],
        },
      ],
    },
    {
      id: "partir-por-el-cargo",
      heading: "¿Por qué partir por el cargo y no por la carrera?",
      blocks: [
        {
          type: "p",
          text: "Una carrera es el camino; el cargo es el destino. Dos personas con la misma carrera pueden terminar en trabajos muy distintos, y un mismo cargo puede alcanzarse por vías diferentes. Si partes por el cargo, ves de inmediato qué haces cada día, qué responsabilidades tienes y qué piden los avisos de empleo. Con eso puedes comparar carreras que de verdad llevan allí y descartar las que solo suenan bien.",
        },
        {
          type: "p",
          text: "Para eso sirven nuestras fichas de sueldos: muestran cargos concretos y su pago. Allí encuentras el dato del cargo, que es más útil que el promedio de toda una carrera.",
        },
      ],
    },
    {
      id: "sueldo-y-empleabilidad",
      heading: "¿Qué datos conviene mirar: sueldo, empleabilidad u otros?",
      blocks: [
        {
          type: "p",
          text: "Mira varios a la vez, porque cada uno cuenta una parte:",
        },
        {
          type: "ul",
          items: [
            "Sueldo: cuánto se paga en el cargo y en tu región. Lo encuentras en la sección de sueldos de MiApoyo, con su fuente y su fecha.",
            "Empleabilidad e ingresos de titulados: el portal mifuturo.cl del Ministerio de Educación tiene un buscador de empleabilidad e ingresos por carrera.",
            "Dónde se trabaja: la sección de carreras de MiApoyo muestra en qué cargos y regiones trabajan quienes estudian cada carrera.",
            "Duración y costo: el arancel por programa también está en mifuturo.cl.",
          ],
        },
        {
          type: "note",
          text: "No pongas cifras de memoria ni de redes sociales en una decisión de años. Revisa siempre la fuente y su fecha, y compara más de un dato. Un sueldo alto en una carrera con poca demanda no se parece a uno alto en una carrera con muchas vacantes.",
        },
      ],
    },
    {
      id: "tecnica-o-profesional",
      heading: "¿Carrera técnica, profesional o curso corto?",
      blocks: [
        {
          type: "p",
          text: "Depende del cargo y de cuánto tiempo y dinero puedes invertir. En mifuturo.cl puedes buscar carreras e instituciones de universidades, institutos profesionales y centros de formación técnica, y comparar sus programas.",
        },
        {
          type: "table",
          caption: "Tres rutas posibles hacia un cargo",
          headers: ["Ruta", "Cuándo conviene", "Qué revisar"],
          rows: [
            [
              "Carrera técnica o profesional",
              "El cargo la exige o la valora mucho en los avisos",
              "Duración real, arancel, acreditación y empleabilidad en mifuturo.cl",
            ],
            [
              "Curso corto",
              "Quieres probar un área o sumar una herramienta a lo que ya sabes",
              "Que sea de una institución reconocida y que el contenido calce con el cargo",
            ],
            [
              "Completar estudios",
              "Te falta enseñanza media y el cargo la pide",
              "Los exámenes libres del Mineduc y la plataforma Gradúate de SENCE",
            ],
          ],
        },
      ],
    },
    {
      id: "como-financiar",
      heading: "¿Cómo la financio?",
      blocks: [
        {
          type: "p",
          text: "El portal mifuturo.cl reúne información sobre financiamiento, beneficios estudiantiles y cómo postular, incluida la postulación a beneficios con el FUAS. Los requisitos y fechas cambian cada año, así que no te quedes con lo que le sirvió a un familiar o a un amigo hace unos años: revísalos directamente en esa fuente y no en publicaciones antiguas.",
        },
        {
          type: "p",
          text: "Si lo que buscas es un curso corto, parte por la guía de cursos gratis: hay opciones sin costo que sirven para probar un área antes de comprometerte con años de estudio.",
        },
      ],
    },
    {
      id: "probar-antes",
      heading: "¿Cómo pruebo una carrera antes de matricularme?",
      blocks: [
        {
          type: "ul",
          items: [
            "Haz un curso corto del área y mide si te interesa el contenido.",
            "Habla con dos o tres personas que trabajen en el cargo y pregúntales qué hacen en un día normal.",
            "Revisa avisos de empleo reales y anota qué piden de forma repetida.",
            "Usa una herramienta que ordene carreras según tus prioridades. ProgramBI tiene una de 5 pasos que pondera sueldo, empleabilidad y duración real; no es un test vocacional clásico, pero ayuda a ordenar opciones.",
          ],
        },
        {
          type: "p",
          text: "Ninguna herramienta decide por ti. Sirven para acotar la lista y llegar a una conversación mejor informada con tu familia, con un orientador o con la institución a la que quieres entrar. Anota qué te sorprendió, qué te aburrió y qué te dio curiosidad: esas notas pesan más que cualquier ranking.",
        },
      ],
    },
  ],
  faq: [
    {
      question: "¿Qué estudiar para ganar bien?",
      answer:
        "Depende del cargo, la región y los años de experiencia. No hay una carrera que gane más en todos los casos. En vez de buscar «la que más paga», mira cuánto se paga en los cargos que te interesan en la sección de sueldos y compara con la empleabilidad de la carrera en mifuturo.cl.",
    },
    {
      question: "¿Es mejor una carrera técnica o una universitaria?",
      answer:
        "No hay una respuesta general. Algunos cargos piden título profesional y otros se ejercen con título técnico. Revisa qué piden los avisos de empleo del cargo que quieres y compara duración, costo y empleabilidad de ambas rutas.",
    },
    {
      question: "¿Dónde veo la empleabilidad de una carrera?",
      answer:
        "En mifuturo.cl, el portal del Ministerio de Educación, que tiene un buscador de empleabilidad e ingresos y estadísticas por carrera.",
    },
    {
      question: "¿Puedo cambiarme de carrera si me equivoco?",
      answer:
        "Cada institución tiene sus propias reglas para cambios y convalidaciones. Consúltalas antes de matricularte y, si dudas, prueba el área con un curso corto primero.",
    },
  ],
  sources: [
    {
      label: "Mineduc: mifuturo.cl (buscador de carreras, empleabilidad e ingresos, financiamiento)",
      url: "https://www.mifuturo.cl",
      consultedAt: "2026-11-29",
    },
    {
      label: "SENCE: Gradúate",
      url: "https://sence.gob.cl/personas/graduate",
      consultedAt: "2026-11-29",
    },
    {
      label: "ProgramBI: Explorador de carreras en Chile según datos",
      url: "https://www.programbi.com/datos/carreras/test",
      consultedAt: "2026-11-29",
    },
  ],
  related: [
    "cursos-gratis",
    "cursos-sence",
    "primer-empleo",
    "practica-profesional",
    "trabajo-remoto",
    "curriculum-ats",
    "sueldo-bruto-y-liquido",
    "sueldo-minimo",
  ],
  internalLinks: [
    { href: "/herramientas/calculadora-sueldo-liquido", label: "Calculadora de sueldo líquido" },
    { href: "/ruta-salarial", label: "Ruta salarial por cargo y región" },
    { href: "/herramientas/comparador-ofertas-de-trabajo", label: "Comparador de ofertas laborales" },
    { href: "/herramientas/calculadora-costo-empleador", label: "Calculadora de costo empleador" },
    { href: "/herramientas/calculadora-impuesto-aguinaldo-bonos", label: "Calculadora de impuesto a aguinaldo y bonos" },
    { href: "/herramientas/calculadora-reajuste-sueldo", label: "Calculadora de reajuste IPC, UF y UTM" },
    { href: "/nuestra-promesa", label: "Nuestra promesa pública" },
    { href: "/carreras", label: "Carreras y dónde se trabaja" },
    { href: "/sueldos", label: "Sueldos por cargo" },
    { href: "/herramientas/calculadora-gratificacion", label: "Calculadora de gratificación" },
    {
      href: programbiUrl("guias", "/datos/carreras/test", "que-estudiar"),
      label: "Explorador de carreras de ProgramBI",
    },
  ],
  courses: [],
  downloads: [],
  changelog: [{ date: "2026-11-29", summary: "Versión inicial, con datos de mifuturo.cl y enlaces a las secciones de datos de MiApoyo." }],
}

export default guide
