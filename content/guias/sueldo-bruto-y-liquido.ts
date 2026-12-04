import type { Guide } from "./types"

const guide: Guide = {
  slug: "sueldo-bruto-y-liquido",
  cluster: "primer-empleo",
  pillar: false,
  status: "publicada",
  title: "Sueldo bruto y sueldo líquido en Chile: cálculo",
  h1: "Sueldo bruto vs. sueldo líquido: qué te descuentan y cómo se calcula",
  description:
    "Diferencia entre sueldo imponible, tributable y líquido en Chile: AFP, 7% salud, AFC 0,6%, Impuesto Único en UTM y topes en UF.",
  answer:
    "El sueldo bruto es el total de tus haberes antes de descuentos, mientras que el sueldo líquido es el dinero que recibes en tu cuenta. Para pasar de bruto a líquido se restan AFP (10 % más comisión), salud (7 % o plan Isapre), Seguro de Cesantía (0,6 % si es indefinido) e Impuesto Único si superas el tramo exento.",
  keywords: [
    "sueldo bruto y liquido",
    "diferencia sueldo bruto y liquido",
    "sueldo imponible y tributable",
    "descuentos legales liquidacion chile",
    "tope imponible uf afp afc",
  ],
  readingMinutes: 6,
  authorSlug: "manuel-oliva-plaza",
  reviewerSlug: null,
  datePublished: "2026-12-03",
  dateModified: "2026-12-03",
  ymyl: true,
  sections: [
    {
      id: "imponible-vs-tributable",
      heading: "Haberes imponibles, no imponibles y base tributable",
      blocks: [
        {
          type: "p",
          text: "En una liquidación de sueldo en Chile conviven tres conceptos distintos que determinan cuánto te descuentan:",
        },
        {
          type: "ul",
          items: [
            "Total haberes (bruto): suma de todo lo que ganaste en el mes, incluyendo sueldo base, gratificación, bonos, horas extra y asignaciones.",
            "Sueldo imponible: es la parte de tus haberes sobre la que se calculan las cotizaciones previsionales. Excluye asignaciones no imponibles como colación, movilización o viáticos razonables (artículo 41 del Código del Trabajo).",
            "Sueldo tributable: es el sueldo imponible menos las cotizaciones obligatorias de AFP, salud (hasta el tope legal) y Seguro de Cesantía. Sobre esta base se aplica la tabla mensual del Impuesto Único de Segunda Categoría del SII en UTM.",
          ],
        },
      ],
    },
    {
      id: "descuentos-legales",
      heading: "¿Qué descuentos legales van en la liquidación?",
      blocks: [
        {
          type: "table",
          caption: "Descuentos legales obligatorios de un trabajador dependiente en Chile",
          headers: ["Concepto", "Porcentaje a cargo del trabajador", "Notas clave"],
          rows: [
            ["AFP (pensión + comisión)", "10 % + comisión de tu AFP", "La comisión varía entre AFP (aprox. 0,49 % a 1,45 %)"],
            ["Salud (Fonasa o Isapre)", "7 % legal (o plan pactado)", "Si el plan Isapre supera el 7 %, pagas la diferencia"],
            ["Seguro de Cesantía (AFC)", "0,6 % en contrato indefinido", "En plazo fijo lo paga completo el empleador (0 % trabajador)"],
            ["Impuesto Único 2ª Categoría", "Progresivo según tabla SII en UTM", "Quienes ganan bajo 13,5 UTM tributables quedan exentos"],
          ],
        },
      ],
    },
    {
      id: "topes-imponibles",
      heading: "Topes imponibles en UF (AFP, Salud y AFC)",
      blocks: [
        {
          type: "p",
          text: "Las cotizaciones previsionales tienen un límite máximo mensual expresado en Unidades de Fomento (UF), que la Superintendencia de Pensiones reajusta cada año según la variación del Índice de Remuneraciones Reales.",
        },
        {
          type: "ul",
          items: [
            "Tope imponible para AFP y Salud: alrededor de 90 UF mensuales (referencia vigente; revisa el valor actualizado de la Superintendencia de Pensiones para cada año).",
            "Tope imponible para Seguro de Cesantía (AFC): alrededor de 135,2 UF mensuales.",
          ],
        },
        {
          type: "note",
          text: "Si tu sueldo imponible supera el tope en UF, las cotizaciones obligatorias se calculan solo hasta ese tope; el excedente no paga más AFP ni AFC obligatoria, pero sí forma parte de la base tributable del Impuesto Único.",
        },
      ],
    },
  ],
  faq: [
    {
      question: "¿Por qué la colación y movilización no aumentan mi cotización de AFP?",
      answer:
        "Porque el artículo 41 del Código del Trabajo las considera asignaciones no remuneracionales destinadas a compensar gastos del trabajo. No son imponibles ni tributables si mantienen montos razonables.",
    },
    {
      question: "¿Cómo paso de un sueldo líquido deseado al bruto que debo pedir en una oferta?",
      answer:
        "Como referencia rápida en tramos bajos y medios (sin impuesto alto), los descuentos legales suman cerca de 18 % a 20 % del sueldo imponible. Para obtener la cifra exacta con tu AFP, salud e impuesto, usa la calculadora de sueldo líquido.",
    },
    {
      question: "¿El 7 % de salud tiene tope?",
      answer:
        "Sí. El 7 % legal obligatorio tiene el mismo tope imponible en UF que el sistema de AFP. Si estás en Isapre y tu plan cuesta más que ese tope, debes cubrir la diferencia.",
    },
  ],
  sources: [
    {
      label: "Código del Trabajo, arts. 41 y 58 (Biblioteca del Congreso Nacional)",
      url: "https://www.bcn.cl/leychile/navegar?idNorma=207436",
      consultedAt: "2026-12-03",
    },
    {
      label: "Superintendencia de Pensiones: Topes imponibles vigentes",
      url: "https://www.spensiones.cl/portal/institucional/594/w3-propertyvalue-9915.html",
      consultedAt: "2026-12-03",
    },
    {
      label: "Servicio de Impuestos Internos: Tabla de Impuesto Único de Segunda Categoría",
      url: "https://www.sii.cl/valores_y_fechas/impuesto_2da_categoria/impuesto2026.htm",
      consultedAt: "2026-12-03",
    },
  ],
  related: [
    "sueldo-minimo",
    "ley-40-horas",
    "primer-empleo",
    "finiquito",
    "indemnizacion-por-anos-de-servicio",
    "carta-de-renuncia",
    "licencia-medica",
    "entrevista-de-trabajo",
    "trabajo-remoto",
    "cursos-sence",
  ],
  internalLinks: [
    { href: "/herramientas/calculadora-sueldo-bruto", label: "Calculadora de sueldo bruto inverso" },
    { href: "/herramientas/calculadora-sueldo-minimo", label: "Calculadora de sueldo mínimo" },
    { href: "/herramientas/comparador-ofertas-de-trabajo", label: "Comparador de ofertas laborales" },
    { href: "/herramientas/calculadora-costo-empleador", label: "Calculadora de costo empleador" },
    { href: "/herramientas/calculadora-impuesto-aguinaldo-bonos", label: "Calculadora de impuesto a aguinaldo y bonos" },
    { href: "/herramientas/calculadora-reajuste-sueldo", label: "Calculadora de reajuste IPC, UF y UTM" },
    { href: "/ruta-salarial", label: "Ruta salarial por cargo y región" },
    { href: "/herramientas/calculadora-sueldo-liquido", label: "Calculadora de sueldo líquido" },
    { href: "/herramientas/calculadora-gratificacion", label: "Calculadora de gratificación" },
    { href: "/herramientas/calculadora-horas-extra", label: "Calculadora de horas extra" },
    { href: "/herramientas/calculadora-vacaciones-proporcionales", label: "Calculadora de vacaciones proporcionales" },
    { href: "/sueldos", label: "Comparar sueldos por cargo" },
  ],
  courses: ["excel"],
  downloads: [],
  changelog: [
    {
      date: "2026-12-03",
      summary: "Versión inicial con desglose de imponible, tributable, descuentos y topes en UF.",
    },
  ],
}

export default guide
