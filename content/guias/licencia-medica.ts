import type { Guide } from "./types"

const guide: Guide = {
  slug: "licencia-medica",
  cluster: "termino-de-contrato",
  pillar: false,
  status: "publicada",
  title: "Licencia médica en Chile: plazos, carencia y pago",
  h1: "Licencia médica: plazos para presentarla, carencia y pago del subsidio",
  description:
    "Plazos de 2 días hábiles en sector privado y 3 en público, regla de carencia de 3 días, pago Fonasa o Isapre y protección contra despido.",
  answer:
    "Si trabajas en el sector privado tienes 2 días hábiles desde el inicio del reposo para presentar la licencia médica a tu empleador (3 días hábiles en el sector público). Si la licencia dura 10 días o menos, los primeros 3 días no se pagan (carencia); si dura 11 días o más, se pagan desde el día 1.",
  keywords: [
    "licencia medica chile",
    "plazo presentar licencia medica",
    "dias de carencia licencia medica",
    "subsidio incapacidad laboral",
    "despido con licencia medica chile",
  ],
  readingMinutes: 6,
  authorSlug: "manuel-oliva-plaza",
  reviewerSlug: null,
  datePublished: "2026-12-03",
  dateModified: "2026-12-03",
  ymyl: true,
  sections: [
    {
      id: "plazos-presentacion",
      heading: "¿Cuántos días tienes para entregar la licencia médica?",
      blocks: [
        {
          type: "p",
          text: "El Decreto Supremo N° 3 del Ministerio de Salud fija plazos estrictos contados desde la fecha de inicio del reposo médico. Aunque hoy la mayoría se emite como Licencia Médica Electrónica (LME), los plazos siguen vigentes para su tramitación:",
        },
        {
          type: "table",
          caption: "Plazos legales para tramitar una licencia médica en Chile",
          headers: ["Etapa", "Sector privado", "Sector público"],
          rows: [
            ["Trabajador entrega al empleador", "2 días hábiles desde el inicio del reposo", "3 días hábiles desde el inicio del reposo"],
            ["Empleador tramita ante COMPIN / Isapre", "3 días hábiles siguientes a la recepción", "3 días hábiles siguientes a la recepción"],
          ],
        },
        {
          type: "p",
          text: "Si la licencia es electrónica y tu empleador está adscrito a LME, el documento llega de forma digital; aun así, es recomendable avisar de inmediato a tu jefatura o área de personas y verificar el estado en el portal de tu caja o Isapre.",
        },
      ],
    },
    {
      id: "carencia-y-subsidio",
      heading: "Regla de carencia: ¿por qué no siempre pagan los primeros 3 días?",
      blocks: [
        {
          type: "p",
          text: "El Subsidio por Incapacidad Laboral (SIL) lo paga Fonasa (a través de COMPIN o Caja de Compensación) o tu Isapre, según un cálculo basado en tus últimas remuneraciones imponibles.",
        },
        {
          type: "ul",
          items: [
            "Licencia de 1 a 10 días: rige el período de carencia de 3 días. Se pagan los días a partir del cuarto día.",
            "Licencia de 11 días o más: no hay carencia y se pagan todos los días desde el día 1.",
            "Licencias continuadas: si una prórroga del mismo diagnóstico suma 11 días o más en total, se completan y pagan los días iniciales.",
            "Requisitos mínimos (dependientes): contar con al menos 6 meses de afiliación previsional y 3 meses de cotizaciones dentro de los 6 meses anteriores al inicio de la licencia (DFL 44).",
          ],
        },
      ],
    },
    {
      id: "proteccion-despido",
      heading: "¿Te pueden despedir mientras estás con licencia médica?",
      blocks: [
        {
          type: "p",
          text: "El artículo 161 inciso final del Código del Trabajo prohíbe expresamente al empleador invocar las causales de necesidades de la empresa o desahucio mientras el trabajador goce de licencia médica por enfermedad común, accidente del trabajo o enfermedad profesional.",
        },
        {
          type: "note",
          text: "Esta protección no equivale a un fuero absoluto: el contrato igual puede terminar por vencimiento del plazo pactado (art. 159 N° 4), renuncia voluntaria o causales disciplinarias graves acreditadas del artículo 160.",
        },
      ],
    },
  ],
  faq: [
    {
      question: "¿Qué pasa si mi licencia es rechazada o reducida por COMPIN o Isapre?",
      answer:
        "Puedes apelar presentando antecedentes médicos adicionales ante la COMPIN (si estás en Isapre o Fonasa) y, en última instancia, recurrir a la Superintendencia de Seguridad Social (SUSESO).",
    },
    {
      question: "¿Me pagan los días de licencia al 100 % de mi sueldo?",
      answer:
        "El subsidio reemplaza tu remuneración neta imponible promedio de los últimos 3 meses calendario anteriores al mes de inicio de la licencia (sujeto al tope imponible), descontando además las cotizaciones previsionales que paga la entidad pagadora.",
    },
    {
      question: "¿Puedo renunciar estando con licencia médica?",
      answer:
        "Sí. La prohibición del artículo 161 limita al empleador, no al trabajador. Si decides renunciar, debes seguir el trámite formal del artículo 159 N° 2 y ratificar la carta.",
    },
  ],
  sources: [
    {
      label: "SUSESO: Subsidio por Incapacidad Laboral y licencias médicas",
      url: "https://www.suseso.cl/606/w3-propertyvalue-34966.html",
      consultedAt: "2026-12-03",
    },
    {
      label: "Código del Trabajo, art. 161 inciso final (Biblioteca del Congreso Nacional)",
      url: "https://www.bcn.cl/leychile/navegar?idNorma=207436",
      consultedAt: "2026-12-03",
    },
    {
      label: "Decreto Supremo N° 3: Reglamento de autorización de licencias médicas (BCN)",
      url: "https://www.bcn.cl/leychile/navegar?idNorma=7281",
      consultedAt: "2026-12-03",
    },
  ],
  related: [
    "finiquito",
    "indemnizacion-por-anos-de-servicio",
    "carta-de-renuncia",
    "seguro-de-cesantia",
    "sueldo-bruto-y-liquido",
    "ley-40-horas",
    "sueldo-minimo",
    "primer-empleo",
  ],
  internalLinks: [
    { href: "/herramientas/calculadora-licencia-medica", label: "Calculadora de licencia médica" },
    { href: "/herramientas/calculadora-indemnizacion-anos-de-servicio", label: "Calculadora de indemnización por años de servicio" },
    { href: "/herramientas/calculadora-seguro-de-cesantia", label: "Calculadora de Seguro de Cesantía AFC" },
    { href: "/herramientas/calculadora-sueldo-minimo", label: "Calculadora de sueldo mínimo" },
    { href: "/herramientas/calculadora-impuesto-aguinaldo-bonos", label: "Calculadora de impuesto a aguinaldo y bonos" },
    { href: "/herramientas/calculadora-reajuste-sueldo", label: "Calculadora de reajuste IPC, UF y UTM" },
    { href: "/nuestra-promesa", label: "Nuestra promesa pública" },
    { href: "/herramientas/calculadora-sueldo-liquido", label: "Calculadora de sueldo líquido" },
    { href: "/herramientas/calculadora-finiquito", label: "Calculadora de finiquito" },
    { href: "/herramientas/calculadora-jornada-ley-40-horas", label: "Calculadora Ley 40 horas" },
  ],
  courses: [],
  downloads: [],
  changelog: [
    {
      date: "2026-12-03",
      summary: "Versión inicial verificada con SUSESO, DS N° 3 y Código del Trabajo.",
    },
  ],
}

export default guide
