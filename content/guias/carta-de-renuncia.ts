import type { Guide } from "./types"

const guide: Guide = {
  slug: "carta-de-renuncia",
  cluster: "termino-de-contrato",
  pillar: false,
  status: "publicada",
  title: "Carta de renuncia en Chile: plazo y formato",
  h1: "Carta de renuncia voluntaria: cómo hacerla, plazos y ratificación",
  description:
    "Qué dice el art. 159 N° 2 sobre el aviso de 30 días, cómo ratificar tu carta en Mi DT o notaría y plantilla Word gratis para descargar.",
  answer:
    "La renuncia voluntaria (art. 159 N° 2 del Código del Trabajo) debe comunicarse por escrito al empleador con al menos 30 días de anticipación y ratificarse ante un ministro de fe, como la Inspección del Trabajo (presencial o en Mi DT con ClaveÚnica) o un notario, para que tenga validez legal.",
  keywords: [
    "carta de renuncia",
    "carta de renuncia voluntaria chile",
    "plantilla carta de renuncia",
    "ratificar renuncia mi dt",
    "aviso 30 dias renuncia",
  ],
  readingMinutes: 5,
  authorSlug: "manuel-oliva-plaza",
  reviewerSlug: null,
  datePublished: "2026-12-03",
  dateModified: "2026-12-03",
  ymyl: true,
  sections: [
    {
      id: "requisitos-legales",
      heading: "¿Qué exige el Código del Trabajo para renunciar?",
      blocks: [
        {
          type: "p",
          text: "El artículo 159 N° 2 del Código del Trabajo regula la renuncia del trabajador y exige dar aviso al empleador con 30 días de anticipación, a lo menos. Además, el artículo 177 dispone que la renuncia debe constar por escrito y ser ratificada ante un ministro de fe para que el empleador pueda invocarla.",
        },
        {
          type: "ul",
          items: [
            "Identificación completa: tu nombre, RUT, cargo y razón social del empleador.",
            "Fecha de emisión y último día efectivo de trabajo.",
            "Mención expresa de que es una renuncia voluntaria conforme al artículo 159 N° 2.",
            "Firma del trabajador ratificada ante ministro de fe.",
          ],
        },
      ],
    },
    {
      id: "como-ratificar",
      heading: "¿Dónde se ratifica la carta de renuncia?",
      blocks: [
        {
          type: "ol",
          items: [
            "En línea en Mi DT (dt.gob.cl) con tu ClaveÚnica: es gratuito, emite un comprobante con código de verificación que puedes enviar o entregar a tu empleador.",
            "Presencial en la Inspección del Trabajo correspondiente: también es gratuito, llevando tu cédula de identidad y la carta impresa.",
            "Ante un notario público, oficial del Registro Civil, secretario municipal o presidente del sindicato de la empresa.",
          ],
        },
        {
          type: "note",
          text: "Si renuncias con menos de 30 días de anticipación, la Dirección del Trabajo ha señalado reiteradamente que el empleador no puede descontarte días de tu sueldo ni de tus vacaciones por la falta de aviso previo.",
        },
      ],
    },
    {
      id: "que-te-pagan-al-renunciar",
      heading: "¿Qué incluye el finiquito cuando renuncias?",
      blocks: [
        {
          type: "p",
          text: "La renuncia voluntaria no da derecho a indemnización por años de servicio (salvo que exista un pacto expreso en tu contrato o instrumento colectivo). Sin embargo, el empleador debe otorgar el finiquito y pagar dentro de 10 días hábiles desde tu separación:",
        },
        {
          type: "ul",
          items: [
            "Los días trabajados del último mes hasta la fecha de término.",
            "El feriado anual pendiente y el feriado proporcional acumulado.",
            "Bonos, comisiones o gratificaciones devengadas según lo pactado.",
          ],
        },
      ],
    },
    {
      id: "modelo-de-carta",
      heading: "Modelo de carta de renuncia simple",
      blocks: [
        {
          type: "example",
          title: "Carta de renuncia voluntaria (ejemplo de referencia)",
          lines: [
            "[Ciudad], [día] de [mes] de [año]",
            "Señor/a [Nombre del empleador o representante legal] · [Empresa]",
            "Por medio de la presente comunico mi renuncia voluntaria al cargo de [Cargo], conforme al artículo 159 N° 2 del Código del Trabajo.",
            "Mi último día de funciones será el [último día trabajado].",
            "Atentamente, [Nombre completo] · RUT [XX.XXX.XXX-X]",
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: "¿Me pueden rechazar la renuncia voluntaria?",
      answer:
        "No. La renuncia es un acto unilateral del trabajador. Una vez ratificada ante ministro de fe y comunicada al empleador, produce el término del contrato en la fecha indicada.",
    },
    {
      question: "¿Puedo cobrar el Seguro de Cesantía si renuncio?",
      answer:
        "Sí, siempre que cumplas las cotizaciones exigidas por la Ley 19.728 (al menos 10 cotizaciones continuas o discontinuas en contrato indefinido, o 5 en plazo fijo), con cargo a tu Cuenta Individual de Cesantía. La renuncia no permite acceder al Fondo de Cesantía Solidario.",
    },
    {
      question: "¿En cuánto tiempo me tienen que pagar el finiquito tras renunciar?",
      answer:
        "El empleador tiene 10 días hábiles desde la separación para poner el finiquito y el pago a tu disposición (artículo 177 del Código del Trabajo).",
    },
  ],
  sources: [
    {
      label: "Código del Trabajo, arts. 159 N° 2 y 177 (Biblioteca del Congreso Nacional)",
      url: "https://www.bcn.cl/leychile/navegar?idNorma=207436",
      consultedAt: "2026-12-03",
    },
    {
      label: "Dirección del Trabajo: Carta de renuncia voluntaria y trámite en Mi DT",
      url: "https://www.dt.gob.cl/portal/1626/w3-article-119749.html",
      consultedAt: "2026-12-03",
    },
  ],
  related: [
    "finiquito",
    "indemnizacion-por-anos-de-servicio",
    "seguro-de-cesantia",
    "carta-de-presentacion",
    "como-hacer-un-curriculum",
    "entrevista-de-trabajo",
    "sueldo-bruto-y-liquido",
    "licencia-medica",
  ],
  internalLinks: [
    { href: "/herramientas/calculadora-vacaciones-proporcionales", label: "Calculadora de vacaciones proporcionales" },
    { href: "/herramientas/calculadora-indemnizacion-anos-de-servicio", label: "Calculadora de indemnización por años de servicio" },
    { href: "/herramientas/calculadora-seguro-de-cesantia", label: "Calculadora de Seguro de Cesantía AFC" },
    { href: "/herramientas/comparador-ofertas-de-trabajo", label: "Comparador de ofertas laborales" },
    { href: "/herramientas/calculadora-licencia-medica", label: "Calculadora de licencia médica" },
    { href: "/nuestra-promesa", label: "Nuestra promesa pública" },
    { href: "/empresas/publicar", label: "Publicar ofertas laborales" },
    { href: "/herramientas/calculadora-finiquito", label: "Calculadora de finiquito" },
    { href: "/herramientas/calculadora-horas-extra", label: "Calculadora de horas extra" },
    { href: "/herramientas/calculadora-sueldo-liquido", label: "Calculadora de sueldo líquido" },
    { href: "/curriculum", label: "Prepara tu próximo currículum" },
  ],
  courses: [],
  downloads: [
    {
      href: "/plantillas/plantilla-carta-de-renuncia.docx",
      label: "Plantilla de carta de renuncia voluntaria",
      format: "DOCX",
    },
  ],
  changelog: [
    {
      date: "2026-12-03",
      summary: "Versión inicial con enlace directo a la plantilla DOCX descargable.",
    },
  ],
}

export default guide
