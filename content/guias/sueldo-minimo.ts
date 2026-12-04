import type { Guide } from "./types"

const guide: Guide = {
  slug: "sueldo-minimo",
  cluster: "primer-empleo",
  pillar: false,
  status: "publicada",
  title: "Sueldo mínimo en Chile 2026: monto y gratificación",
  h1: "Sueldo mínimo en Chile: monto vigente e impacto en tu liquidación",
  description:
    "Ingreso mínimo mensual vigente de $539.000 brutos, cuánto queda líquido y cómo afecta el tope de la gratificación legal de 4,75 IMM.",
  answer:
    "El Ingreso Mínimo Mensual (IMM) vigente en Chile para trabajadores mayores de 18 y hasta 65 años es de $539.000 brutos. Este monto sirve además de base para calcular el tope anual de la gratificación legal del artículo 50 del Código del Trabajo, equivalente a 4,75 IMM.",
  keywords: [
    "sueldo minimo chile",
    "ingreso minimo mensual",
    "sueldo minimo 539000",
    "gratificacion legal 4.75 imm",
    "sueldo minimo liquido chile",
  ],
  readingMinutes: 6,
  authorSlug: "manuel-oliva-plaza",
  reviewerSlug: null,
  datePublished: "2026-12-03",
  dateModified: "2026-12-03",
  ymyl: true,
  sections: [
    {
      id: "monto-vigente",
      heading: "¿Cuál es el sueldo mínimo vigente en Chile?",
      blocks: [
        {
          type: "p",
          text: "El Ingreso Mínimo Mensual (IMM) para trabajadores dependientes mayores de 18 años y menores de 65 años es de $539.000 brutos por jornada ordinaria completa. Ningún trabajador con jornada completa puede recibir un sueldo base inferior al ingreso mínimo mensual (artículo 42 letra a del Código del Trabajo).",
        },
        {
          type: "p",
          text: "El monto se expresa en valores brutos. Para conocer cuánto recibes efectivamente en tu cuenta bancaria, debes descontar las cotizaciones obligatorias de pensión (AFP), salud (7 % legal o plan pactado) y seguro de cesantía (0,6 % si tienes contrato indefinido).",
        },
      ],
    },
    {
      id: "impacto-en-gratificacion",
      heading: "¿Cómo impacta el sueldo mínimo en la gratificación legal?",
      blocks: [
        {
          type: "p",
          text: "Cuando una empresa obtiene utilidades líquidas en su giro y opta por la modalidad del artículo 50 del Código del Trabajo, paga al trabajador el 25 % de lo devengado por concepto de remuneraciones mensuales, con un tope anual de 4,75 Ingresos Mínimos Mensuales.",
        },
        {
          type: "table",
          caption: "Efecto del IMM de $539.000 en el tope de gratificación legal (art. 50)",
          headers: ["Concepto", "Fórmula", "Monto referencial"],
          rows: [
            ["Ingreso Mínimo Mensual (IMM)", "Valor legal vigente", "$539.000"],
            ["Tope anual de gratificación (4,75 IMM)", "4,75 x $539.000", "$2.560.250"],
            ["Tope mensual prorrateado (si se paga mes a mes)", "$2.560.250 / 12", "$213.354"],
          ],
        },
        {
          type: "note",
          text: "Si tu sueldo mensual supera el umbral en que el 25 % excede los $213.354 mensuales, la gratificación se topa en ese valor mensual (calculado al cierre del año comercial según el IMM vigente al 31 de diciembre).",
        },
      ],
    },
    {
      id: "jornada-parcial-y-otros-tramos",
      heading: "¿Qué pasa si trabajas menos de la jornada completa?",
      blocks: [
        {
          type: "p",
          text: "Si tienes un contrato a tiempo parcial (part-time), el sueldo base mínimo se calcula de forma proporcional a las horas semanales pactadas en relación con la jornada ordinaria vigente (artículo 44 inciso 3° del Código del Trabajo).",
        },
        {
          type: "ul",
          items: [
            "No pueden imputarse al sueldo mínimo asignaciones no imponibles como colación o movilización.",
            "Los bonos de puntualidad, asistencia o metas son adicionales si el sueldo base ya iguala el IMM.",
            "En contratos de aprendizaje o trabajadores menores de 18 y mayores de 65 años rige el tramo diferenciado que fija la ley de reajuste.",
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: "¿El sueldo mínimo de $539.000 es bruto o líquido?",
      answer:
        "Es bruto. Sobre ese monto se calculan los descuentos legales de AFP, salud (7 %) y seguro de cesantía (0,6 % en contrato indefinido). No paga Impuesto Único de Segunda Categoría porque queda bajo el tramo exento en UTM.",
    },
    {
      question: "¿La gratificación cuenta para completar el sueldo mínimo?",
      answer:
        "No. El sueldo base por sí solo no puede ser inferior al Ingreso Mínimo Mensual para jornada completa. La gratificación legal, cuando corresponde, se paga aparte.",
    },
    {
      question: "¿Cada cuánto sube el tope de gratificación?",
      answer:
        "Cada vez que la ley reajusta el Ingreso Mínimo Mensual, sube automáticamente el tope de 4,75 IMM. Al cierre del ejercicio anual se verifica con el IMM vigente al 31 de diciembre de cada año.",
    },
  ],
  sources: [
    {
      label: "Código del Trabajo, arts. 42, 44 y 50 (Biblioteca del Congreso Nacional)",
      url: "https://www.bcn.cl/leychile/navegar?idNorma=207436",
      consultedAt: "2026-12-03",
    },
    {
      label: "Dirección del Trabajo: Ingreso Mínimo Mensual y gratificación legal",
      url: "https://www.dt.gob.cl/portal/1628/w3-article-60138.html",
      consultedAt: "2026-12-03",
    },
  ],
  related: [
    "sueldo-bruto-y-liquido",
    "ley-40-horas",
    "primer-empleo",
    "trabajo-sin-experiencia",
    "practica-profesional",
    "finiquito",
    "indemnizacion-por-anos-de-servicio",
    "seguro-de-cesantia",
    "licencia-medica",
  ],
  internalLinks: [
    { href: "/herramientas/calculadora-sueldo-minimo", label: "Calculadora de sueldo mínimo" },
    { href: "/herramientas/calculadora-sueldo-bruto", label: "Calculadora de sueldo bruto inverso" },
    { href: "/herramientas/calculadora-costo-empleador", label: "Calculadora de costo empleador" },
    { href: "/herramientas/calculadora-impuesto-aguinaldo-bonos", label: "Calculadora de impuesto a aguinaldo y bonos" },
    { href: "/herramientas/calculadora-reajuste-sueldo", label: "Calculadora de reajuste IPC, UF y UTM" },
    { href: "/ruta-salarial", label: "Ruta salarial por cargo y región" },
    { href: "/empresas/publicar", label: "Publicar ofertas laborales" },
    { href: "/herramientas/calculadora-sueldo-liquido", label: "Calculadora de sueldo líquido" },
    { href: "/herramientas/calculadora-gratificacion", label: "Calculadora de gratificación" },
    { href: "/herramientas/calculadora-horas-extra", label: "Calculadora de horas extra" },
    { href: "/herramientas/calculadora-vacaciones-proporcionales", label: "Calculadora de vacaciones proporcionales" },
    { href: "/herramientas/calculadora-finiquito", label: "Calculadora de finiquito" },
    { href: "/sueldos", label: "Explorar sueldos por cargo" },
  ],
  courses: ["excel"],
  downloads: [],
  changelog: [
    {
      date: "2026-12-03",
      summary: "Versión inicial con IMM vigente de $539.000 y cálculo del tope de 4,75 IMM.",
    },
  ],
}

export default guide
