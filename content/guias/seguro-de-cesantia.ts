import type { Guide } from "./types"

const guide: Guide = {
  slug: "seguro-de-cesantia",
  cluster: "termino-de-contrato",
  pillar: false,
  status: "publicada",
  title: "Seguro de cesantía: requisitos y cómo cobrarlo",
  h1: "Seguro de cesantía: requisitos y cómo cobrarlo en AFC",
  description:
    "Requisitos, cotizaciones mínimas, documentos y paso a paso para cobrar el seguro de cesantía en AFC Chile. Con el simulador oficial y fechas de pago.",
  answer:
    "Para cobrar el seguro de cesantía debes estar sin trabajo, tener cédula vigente, un finiquito u otro documento que acredite el término del contrato y las cotizaciones mínimas: 10 en contrato indefinido o 5 en plazo fijo para la Cuenta Individual. La solicitud se hace en línea con Clave Única o en una sucursal de AFC.",
  keywords: [
    "seguro de cesantía",
    "como cobrar el seguro de cesantía",
    "requisitos seguro de cesantía",
    "fondo de cesantía solidario",
    "AFC seguro de cesantía",
  ],
  readingMinutes: 7,
  authorSlug: "manuel-oliva-plaza",
  reviewerSlug: null,
  datePublished: "2026-11-29",
  dateModified: "2026-11-29",
  ymyl: true,
  sections: [
    {
      id: "que-es",
      heading: "¿Qué es el seguro de cesantía y cómo funciona?",
      blocks: [
        {
          type: "p",
          text: "El seguro de cesantía lo administra AFC Chile y tiene dos fuentes de pago. La primera es tu Cuenta Individual de Cesantía, que se alimenta con las cotizaciones de tu contrato. La segunda es el Fondo de Cesantía Solidario (FCS), que complementa tus pagos si tu Cuenta Individual no alcanza para al menos 5 pagos mensuales.",
        },
        {
          type: "p",
          text: "AFC informa que la Cuenta Individual paga entre 1 y 13 cuotas, según el saldo acumulado y el promedio de tus remuneraciones. No es un monto fijo: depende de lo que cotizaste.",
        },
      ],
    },
    {
      id: "requisitos",
      heading: "¿Qué requisitos tengo que cumplir?",
      blocks: [
        {
          type: "p",
          text: "Según AFC, necesitas tres cosas:",
        },
        {
          type: "ul",
          items: [
            "Estar sin trabajo.",
            "Cumplir el mínimo de cotizaciones pagadas según tu tipo de contrato.",
            "Tener cédula de identidad vigente y un finiquito o documento autorizado que respalde el término de la relación laboral.",
          ],
        },
        {
          type: "table",
          caption: "Cotizaciones mínimas, según AFC",
          headers: ["Tipo de contrato", "Cuenta Individual", "Fondo de Cesantía Solidario"],
          rows: [
            [
              "Indefinido y casa particular",
              "10 cotizaciones",
              "10 en los 24 meses previos al mes del despido; las últimas 3 deben ser continuas, con el mismo empleador y registradas antes del término",
            ],
            [
              "Plazo fijo, por obra o servicio",
              "5 cotizaciones",
              "Igual que el caso anterior",
            ],
          ],
        },
        {
          type: "p",
          text: "En la Cuenta Individual, las cotizaciones se cuentan desde tu afiliación o desde tu último cobro hasta el mes en que terminó el trabajo, y pueden ser seguidas o no.",
        },
      ],
    },
    {
      id: "causales",
      heading: "¿Cuenta Individual o Fondo Solidario: depende de cómo terminó mi contrato?",
      blocks: [
        {
          type: "p",
          text: "Sí. Las renuncias y los términos por mutuo acuerdo solo permiten usar la Cuenta Individual. Para acceder al Fondo de Cesantía Solidario, el contrato debe haber terminado por alguna de estas causales, según AFC:",
        },
        {
          type: "ul",
          items: [
            "Vencimiento del plazo del contrato (art. 159, número 4) o conclusión de la obra o servicio (art. 159, número 5).",
            "Caso fortuito o fuerza mayor (art. 159, número 6).",
            "Necesidades de la empresa (art. 161).",
            "Quiebra o liquidación del empleador (art. 163 bis).",
            "Causales de la Ley 21.109 para asistentes de la educación y el artículo octavo transitorio.",
          ],
        },
        {
          type: "p",
          text: "El Fondo se activa solo si el saldo de tu Cuenta Individual no cubre al menos 5 pagos. Puedes rectificar tu elección de financiar el seguro con el Fondo hasta 3 días hábiles antes del primer pago. Si agotas tu Cuenta Individual sin haber elegido el Fondo, no podrás pedirlo después hasta cumplir de nuevo los requisitos.",
        },
      ],
    },
    {
      id: "documentos",
      heading: "¿Qué documentos necesito?",
      blocks: [
        {
          type: "ul",
          items: [
            "Cédula de identidad vigente. Las personas extranjeras pueden presentar comprobante de visa en trámite, o DNI o pasaporte junto con el NIC si no tienen cédula.",
            "Finiquito ratificado ante un ministro de fe, con una frase de ratificación válida. Si lo firmaste electrónicamente en la plataforma de la Dirección del Trabajo, no requiere ratificación.",
            "Si no tienes finiquito, AFC acepta otros documentos según tu caso, como carta de despido, acta de avenimiento, acta de conciliación o certificado de la Inspección del Trabajo. Cada uno tiene requisitos propios.",
          ],
        },
        {
          type: "p",
          text: "Los archivos deben estar a color, incluir todas las páginas y pesar hasta 15 MB (PDF, JPG, JPEG o PNG). Una carta de despido es válida dentro de los 30 días siguientes al término del contrato, salvo contratos de menos de 30 días.",
        },
      ],
    },
    {
      id: "como-cobrar",
      heading: "¿Cómo se solicita el cobro?",
      blocks: [
        {
          type: "ol",
          items: [
            "Reúne tus documentos. Puedes iniciar la solicitud desde el día siguiente al término de tu contrato.",
            "Entra a Seguro en línea (personas.afc.cl) con tu RUT y Clave Única o Clave AFC, y elige «Solicitar cobro del Seguro de Cesantía».",
            "Completa el formulario y sube los documentos.",
            "Espera la aprobación. AFC te informa los montos y fechas exactos una vez aprobada la solicitud.",
          ],
        },
        {
          type: "p",
          text: "También puedes hacerlo en una sucursal. Si no puedes ir, existe el mandato para que otra persona cobre por ti: se presenta en sucursal, vale seis meses desde que lo firmas ante notario y AFC tiene hasta 10 días hábiles para aprobarlo o rechazarlo. Ayuda: 800 800 232.",
        },
        {
          type: "note",
          text: "Si cobras con cargo al Fondo de Cesantía Solidario, debes inscribirte en la Bolsa Nacional de Empleo y activar tu cuenta dentro de 96 horas, o tus pagos pueden suspenderse.",
        },
      ],
    },
    {
      id: "cuanto-y-cuando",
      heading: "¿Cuánto pagan y cuándo llega el dinero?",
      blocks: [
        {
          type: "p",
          text: "AFC informa que el primer pago de la Cuenta Individual equivale al 70 % del promedio de tus últimas remuneraciones (las últimas 10 si tu contrato era indefinido, las últimas 5 si era a plazo fijo). Los siguientes bajan en forma gradual: 60 %, 45 %, 40 %, 35 % y 30 %, mientras sigas cesante y quede saldo.",
        },
        {
          type: "p",
          text: "Con el Fondo Solidario, los pagos son 5 mensuales calculados sobre el promedio de tus últimos 10 sueldos, con mínimos y máximos legales. Estos son los montos para contrato indefinido que AFC publica, vigentes hasta el 28 de febrero de 2027 (resolución exenta n.° 383 de la Superintendencia de Pensiones, del 06/03/2026):",
        },
        {
          type: "table",
          caption: "Fondo de Cesantía Solidario, contrato indefinido o casa particular (AFC, consultado el 29 de noviembre de 2026)",
          headers: ["Mes de pago", "Porcentaje", "Mínimo", "Máximo"],
          rows: [
            ["1", "70 %", "$301.201", "$1.004.003"],
            ["2", "60 %", "$258.171", "$860.574"],
            ["3", "45 %", "$193.629", "$645.429"],
            ["4", "40 %", "$172.115", "$573.718"],
            ["5", "35 %", "$150.602", "$502.002"],
          ],
        },
        {
          type: "p",
          text: "Los montos cambian cada vez que se reajustan. Para contratos a plazo fijo, por obra o servicio, y para ver los valores al día, usa la página de beneficios de AFC. El simulador oficial te da una estimación según tu saldo y tus últimas remuneraciones; el monto real lo calcula AFC al aprobar tu solicitud.",
        },
        {
          type: "p",
          text: "Los pagos se procesan los jueves. Si presentas la solicitud antes de cumplirse 30 días corridos desde el fin del contrato, el primer pago es el jueves siguiente a esos 30 días. Si la presentas después, es el jueves siguiente a la aprobación. En autodespido o despido indirecto (art. 171 del Código del Trabajo), el primer pago ocurre al menos 60 días corridos después del término. El pago es por depósito en CuentaRUT, cuenta vista, corriente o de ahorro (no bipersonales), o en efectivo en Servipag o BancoEstado.",
        },
      ],
    },
    {
      id: "y-si-no-cumplo",
      heading: "¿Qué hago mientras busco trabajo?",
      blocks: [
        {
          type: "p",
          text: "El seguro es un apoyo temporal. Mientras tanto, revisa tu finiquito, actualiza tu currículum y mira qué sueldos se pagan en los cargos que te interesan. Si quieres capacitarte, SENCE tiene cursos gratuitos; una convocatoria específica de becas está pensada para quienes reciben el Fondo de Cesantía Solidario, aunque puede estar cerrada.",
        },
      ],
    },
  ],
  faq: [
    {
      question: "¿Puedo cobrar el seguro de cesantía si renuncié?",
      answer:
        "Sí, pero solo con cargo a tu Cuenta Individual. AFC indica que las renuncias y los términos por mutuo acuerdo no dan acceso al Fondo de Cesantía Solidario. Necesitas cumplir las cotizaciones mínimas y un documento que respalde la renuncia.",
    },
    {
      question: "¿Cuántas cotizaciones necesito?",
      answer:
        "Para la Cuenta Individual, 10 con contrato indefinido o de casa particular y 5 con contrato a plazo fijo, por obra o servicio. Para el Fondo Solidario, 10 cotizaciones en los 24 meses anteriores, con las últimas 3 continuas y del mismo empleador.",
    },
    {
      question: "¿Qué día pagan el seguro de cesantía?",
      answer:
        "Los pagos se procesan los jueves. El primero depende de cuándo presentas la solicitud: si es antes de 30 días corridos desde el fin del contrato, el jueves siguiente a esos 30 días; si es después, el jueves siguiente a la aprobación.",
    },
    {
      question: "¿Puedo hacer el trámite sin ir a una sucursal?",
      answer:
        "Sí. Se puede solicitar en línea en personas.afc.cl con Clave Única o Clave AFC. Si no puedes hacerlo, otra persona puede cobrar por ti con un mandato presentado en sucursal.",
    },
  ],
  sources: [
    {
      label: "AFC Chile: Requisitos y documentos para cobrar el Seguro de Cesantía",
      url: "https://www.afc.cl/mi-seguro-de-cesantia/requisitos-y-documentos/",
      consultedAt: "2026-11-29",
    },
    {
      label: "AFC Chile: ¿Cómo y dónde cobrar el Seguro de Cesantía?",
      url: "https://www.afc.cl/mi-seguro-de-cesantia/cobrar-seguro-de-cesantia/",
      consultedAt: "2026-11-29",
    },
    {
      label: "AFC Chile: Beneficios del Seguro de Cesantía (pagos y montos)",
      url: "https://www.afc.cl/mi-seguro-de-cesantia/beneficios-del-seguro-de-cesantia/",
      consultedAt: "2026-11-29",
    },
    {
      label: "AFC Chile: Fechas y medios de pago",
      url: "https://www.afc.cl/mi-seguro-de-cesantia/fechas-y-medios-de-pago/",
      consultedAt: "2026-11-29",
    },
    {
      label: "AFC Chile: Simule su cobro",
      url: "https://www.afc.cl/mi-seguro-de-cesantia/simule-su-cobro",
      consultedAt: "2026-11-29",
    },
    {
      label: "AFC Chile: Seguro en línea (solicitud de cobro)",
      url: "https://personas.afc.cl/",
      consultedAt: "2026-11-29",
    },
    {
      label: "Código del Trabajo, arts. 159 a 163 bis y 171 (Biblioteca del Congreso Nacional)",
      url: "https://www.bcn.cl/leychile/navegar?idNorma=207436",
      consultedAt: "2026-11-29",
    },
  ],
  related: [
    "finiquito",
    "indemnizacion-por-anos-de-servicio",
    "carta-de-renuncia",
    "licencia-medica",
    "cursos-sence",
    "cursos-gratis",
    "que-estudiar",
    "sueldo-bruto-y-liquido",
  ],
  internalLinks: [
    { href: "/herramientas/calculadora-seguro-de-cesantia", label: "Calculadora de Seguro de Cesantía AFC" },
    { href: "/herramientas/calculadora-indemnizacion-anos-de-servicio", label: "Calculadora de indemnización por años de servicio" },
    { href: "/herramientas/calculadora-sueldo-minimo", label: "Calculadora de sueldo mínimo" },
    { href: "/herramientas/calculadora-licencia-medica", label: "Calculadora de licencia médica" },
    { href: "/herramientas/calculadora-impuesto-aguinaldo-bonos", label: "Calculadora de impuesto a aguinaldo y bonos" },
    { href: "/herramientas/calculadora-reajuste-sueldo", label: "Calculadora de reajuste IPC, UF y UTM" },
    { href: "/ruta-salarial", label: "Ruta salarial por cargo y región" },
    { href: "/herramientas/calculadora-finiquito", label: "Calculadora de finiquito" },
    { href: "/herramientas/calculadora-vacaciones-proporcionales", label: "Calculadora de vacaciones proporcionales" },
    { href: "/herramientas/calculadora-horas-extra", label: "Calculadora de horas extra" },
    { href: "/herramientas/calculadora-sueldo-liquido", label: "Calculadora de sueldo líquido" },
    { href: "/sueldos", label: "Sueldos por cargo" },
    { href: "/curriculum", label: "Revisa tu currículum" },
    { href: "/alertas", label: "Alertas de empleo" },
  ],
  courses: [],
  downloads: [],
  changelog: [{ date: "2026-11-29", summary: "Versión inicial, verificada con las páginas oficiales de AFC Chile." }],
}

export default guide
