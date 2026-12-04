import type { Guide } from "./types"

const guide: Guide = {
  slug: "indemnizacion-por-anos-de-servicio",
  cluster: "termino-de-contrato",
  pillar: false,
  status: "publicada",
  title: "Indemnización por años de servicio en Chile",
  h1: "Indemnización por años de servicio: fórmula, topes y causales",
  description:
    "Cuándo corresponde la indemnización por años de servicio (art. 161 y 163), tope de 11 años y 90 UF, mes de aviso y recargos por despido injustificado.",
  answer:
    "Si te despiden por necesidades de la empresa o desahucio (art. 161) y llevas al menos un año de contrato, te corresponde una indemnización equivalente a 30 días de tu última remuneración mensual por cada año trabajado y fracción superior a seis meses, con tope de 11 años (330 días) y base máxima de 90 UF.",
  keywords: [
    "indemnizacion por anos de servicio",
    "articulo 161 codigo del trabajo",
    "articulo 163 codigo del trabajo",
    "tope 11 anos finiquito",
    "tope 90 uf indemnizacion",
    "mes de aviso previo",
  ],
  readingMinutes: 7,
  authorSlug: "manuel-oliva-plaza",
  reviewerSlug: null,
  datePublished: "2026-12-03",
  dateModified: "2026-12-03",
  ymyl: true,
  sections: [
    {
      id: "requisitos-y-causales",
      heading: "¿Cuándo corresponde recibir indemnización por años de servicio?",
      blocks: [
        {
          type: "p",
          text: "El artículo 163 del Código del Trabajo establece esta indemnización cuando el contrato ha estado vigente por un año o más y el empleador le pone término invocando el artículo 161: necesidades de la empresa, establecimiento o servicio, o desahucio escrito del empleador en los casos permitidos por la ley.",
        },
        {
          type: "ul",
          items: [
            "Renuncia voluntaria o mutuo acuerdo (art. 159 N° 1 y 2): no genera indemnización legal, salvo pacto individual o colectivo.",
            "Vencimiento del plazo convenido (art. 159 N° 4): no genera indemnización por años de servicio.",
            "Conclusión de obra o faena (art. 159 N° 5): si duró un mes o más, corresponde la indemnización especial de 2,5 días de remuneración por cada mes trabajado y fracción superior a 15 días.",
            "Despido disciplinario (art. 160): no paga indemnización, salvo que un tribunal declare el despido injustificado o indebido.",
          ],
        },
      ],
    },
    {
      id: "formula-y-topes",
      heading: "¿Cómo se calcula y cuáles son los topes legales?",
      blocks: [
        {
          type: "p",
          text: "Se paga el equivalente a 30 días de la última remuneración mensual devengada por cada año de servicio y fracción superior a seis meses prestados continuamente al mismo empleador.",
        },
        {
          type: "table",
          caption: "Reglas y topes de la indemnización por años de servicio",
          headers: ["Elemento", "Regla legal (Código del Trabajo)", "Referencia"],
          rows: [
            ["Mínimo de antigüedad", "1 año completo de servicio", "Art. 163"],
            ["Fracción adicional", "Más de 6 meses cuenta como 1 año adicional", "Art. 163"],
            ["Tope de años", "330 días de remuneración (11 años) para contratos desde el 14-08-1981", "Art. 163 inciso 2°"],
            ["Tope de base mensual", "90 UF (valor UF del último día del mes anterior al pago)", "Art. 172 inciso final"],
          ],
        },
        {
          type: "p",
          text: "Según el artículo 172, la base incluye el sueldo base, asignaciones mensuales imponibles o no imponibles habituales (como colación y movilización) y regalías avaluadas en dinero, pero excluye horas extra, asignación familiar y beneficios esporádicos o anuales como aguinaldos. Si tienes remuneración variable, se promedian los últimos tres meses calendario completos.",
        },
      ],
    },
    {
      id: "mes-de-aviso-y-recargos",
      heading: "Mes de aviso previo y recargos judiciales",
      blocks: [
        {
          type: "p",
          text: "Al invocar el artículo 161, el empleador debe avisarte por escrito con al menos 30 días de anticipación. Si no te avisa con esa anticipación, debe pagarte la indemnización sustitutiva del aviso previo, equivalente a una última remuneración mensual (también sujeta al tope de 90 UF).",
        },
        {
          type: "p",
          text: "Si demandas en tribunales laborales dentro del plazo de 60 días hábiles y el juez declara el despido improcedente, injustificado o indebido (artículo 168), ordenará el pago de la indemnización más un recargo legal: 30 % en el caso del artículo 161, 50 % en causales del artículo 159 sin fundamento y 80 % en causales del artículo 160 mal aplicadas.",
        },
      ],
    },
  ],
  faq: [
    {
      question: "Si llevo 1 año y 7 meses, ¿cuántos años me pagan?",
      answer:
        "Te corresponden 2 años de indemnización, porque el artículo 163 considera cada año completo más la fracción superior a seis meses como un año adicional.",
    },
    {
      question: "¿La indemnización por años de servicio paga impuestos o descuentos de AFP?",
      answer:
        "La indemnización legal (hasta el tope de 90 UF por año y hasta 11 años) no es tributable ni imponible. Solo el monto que exceda los límites legales o pactados voluntariamente podría quedar afecto a impuesto según las reglas del SII.",
    },
    {
      question: "¿El empleador puede descontar su aporte al Seguro de Cesantía?",
      answer:
        "Sí, cuando la causal es necesidades de la empresa (art. 161), el artículo 13 de la Ley 19.728 permite al empleador imputar a la indemnización la parte del saldo de la Cuenta Individual de Cesantía constituida por sus aportes patronales más rentabilidad, siempre que el despido no sea declarado injustificado.",
    },
  ],
  sources: [
    {
      label: "Código del Trabajo, arts. 161, 163, 168 y 172 (Biblioteca del Congreso Nacional)",
      url: "https://www.bcn.cl/leychile/navegar?idNorma=207436",
      consultedAt: "2026-12-03",
    },
    {
      label: "Dirección del Trabajo: ¿Cuándo existe derecho a indemnización por años de servicio?",
      url: "https://www.dt.gob.cl/portal/1628/w3-article-60593.html",
      consultedAt: "2026-12-03",
    },
  ],
  related: [
    "finiquito",
    "carta-de-renuncia",
    "seguro-de-cesantia",
    "licencia-medica",
    "sueldo-bruto-y-liquido",
    "sueldo-minimo",
    "ley-40-horas",
    "entrevista-de-trabajo",
  ],
  internalLinks: [
    { href: "/herramientas/calculadora-indemnizacion-anos-de-servicio", label: "Calculadora de indemnización por años de servicio" },
    { href: "/herramientas/calculadora-seguro-de-cesantia", label: "Calculadora de Seguro de Cesantía AFC" },
    { href: "/herramientas/calculadora-licencia-medica", label: "Calculadora de licencia médica" },
    { href: "/herramientas/calculadora-impuesto-aguinaldo-bonos", label: "Calculadora de impuesto a aguinaldo y bonos" },
    { href: "/herramientas/calculadora-reajuste-sueldo", label: "Calculadora de reajuste IPC, UF y UTM" },
    { href: "/nuestra-promesa", label: "Nuestra promesa pública" },
    { href: "/empresas/publicar", label: "Publicar ofertas laborales" },
    { href: "/herramientas/calculadora-finiquito", label: "Calculadora de finiquito" },
    { href: "/herramientas/calculadora-sueldo-liquido", label: "Calculadora de sueldo líquido" },
    { href: "/sueldos", label: "Sueldos por cargo en Chile" },
  ],
  courses: ["excel"],
  downloads: [],
  changelog: [
    {
      date: "2026-12-03",
      summary: "Versión inicial verificada con el Código del Trabajo y la Dirección del Trabajo.",
    },
  ],
}

export default guide
