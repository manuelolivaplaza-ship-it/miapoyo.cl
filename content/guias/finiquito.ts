import type { Guide } from "./types"
import { programbiUrl } from "@/lib/programbi"

const guide: Guide = {
  slug: "finiquito",
  cluster: "termino-de-contrato",
  pillar: true,
  status: "publicada",
  title: "Finiquito en Chile: qué incluye, plazos y pago",
  h1: "Finiquito: qué incluye, plazos y cómo firmarlo",
  description:
    "Qué es el finiquito, qué pagos debe incluir, en cuántos días te lo deben pagar y cómo ratificarlo. Con las fuentes oficiales y sin letra chica.",
  answer:
    "El finiquito es el documento que deja constancia de que tu contrato terminó y de lo que el empleador te paga. Si no lo firmas y ratificas ante un ministro de fe, el empleador no puede invocarlo en tu contra. Debe otorgarlo y poner el pago a tu disposición dentro de 10 días hábiles desde tu separación.",
  keywords: [
    "finiquito",
    "que incluye el finiquito",
    "finiquito de trabajo",
    "indemnización por años de servicio",
    "plazo para pagar el finiquito",
    "ratificar finiquito",
  ],
  readingMinutes: 7,
  authorSlug: "manuel-oliva-plaza",
  reviewerSlug: null,
  datePublished: "2026-11-29",
  dateModified: "2026-11-29",
  ymyl: true,
  sections: [
    {
      id: "que-es-el-finiquito",
      heading: "¿Qué es el finiquito y para qué sirve?",
      blocks: [
        {
          type: "p",
          text: "El finiquito es un documento escrito en que trabajador y empleador dejan constancia de que la relación laboral terminó y de los pagos que de ella derivan. No es lo que pone fin al contrato: eso lo hace la comunicación de término (por ejemplo, la carta de despido). El finiquito sirve para acreditar que el contrato terminó y qué se pagó.",
        },
        {
          type: "p",
          text: "El Código del Trabajo (art. 177) exige que conste por escrito. Si no lo firma el trabajador y no lo ratifica un ministro de fe, el empleador no puede invocarlo.",
        },
      ],
    },
    {
      id: "que-debe-incluir",
      heading: "¿Qué debe incluir el finiquito?",
      blocks: [
        {
          type: "p",
          text: "La Dirección del Trabajo (DT) indica que el documento debe traer, como mínimo:",
        },
        {
          type: "ul",
          items: [
            "Nombre y RUT de ambas partes, tu función y domicilios.",
            "Fecha de inicio y de término del contrato, y fecha de ratificación.",
            "La causal de término y su fundamento.",
            "El detalle de cada monto que se paga.",
            "Las reservas de derechos, si las hay.",
          ],
        },
        {
          type: "p",
          text: "Entre los pagos habituales están el sueldo pendiente del último mes, el feriado (vacaciones) y, según la causal, el aviso previo y la indemnización por años de servicio. Sobre el feriado, el art. 73 del Código del Trabajo dice que no se compensa en dinero mientras trabajas, pero si dejas la empresa el empleador debe pagarte el tiempo que te correspondía. Si tu contrato terminó antes de cumplir el año, recibes una indemnización proporcional al tiempo trabajado.",
        },
        {
          type: "p",
          text: "Revisa también que estén al día las cotizaciones de pensión, salud y cesantía. Para despedirte por las causales de los arts. 159 (números 4, 5 y 6), 160 y 161, el empleador debe informarte por escrito el estado de pago de tus cotizaciones y adjuntar los comprobantes. Si no las pagó íntegras, el despido no pone término al contrato (art. 162).",
        },
      ],
    },
    {
      id: "cuando-hay-indemnizacion",
      heading: "¿Cuándo me corresponde indemnización?",
      blocks: [
        {
          type: "p",
          text: "Depende de la causal con que termina el contrato. Este cuadro resume lo que dice el Código del Trabajo; no cubre todos los casos especiales.",
        },
        {
          type: "table",
          caption: "Indemnizaciones según la causal de término",
          headers: ["Causal", "Aviso previo", "Indemnización por años de servicio"],
          rows: [
            [
              "Necesidades de la empresa (art. 161)",
              "30 días de anticipación, o pago sustitutivo de una remuneración mensual",
              "Sí, si llevas un año o más (art. 163)",
            ],
            [
              "Desahucio escrito del empleador (art. 161, inciso 2: gerentes, apoderados y casa particular)",
              "30 días o pago sustitutivo",
              "Sí, si llevas un año o más",
            ],
            [
              "Mutuo acuerdo o renuncia (art. 159, números 1 y 2)",
              "En la renuncia, el trabajador avisa con 30 días de anticipación",
              "La ley no la contempla; revisa si tu contrato o convenio colectivo pactó algo",
            ],
            [
              "Vencimiento del plazo del contrato (art. 159, número 4)",
              "No aplica",
              "No",
            ],
            [
              "Término de obra o faena (art. 159, número 5)",
              "No aplica",
              "Si el contrato duró un mes o más: 2,5 días de remuneración por cada mes trabajado (art. 163)",
            ],
            [
              "Conductas graves del trabajador (art. 160)",
              "No aplica",
              "No, salvo que el tribunal declare el despido injustificado",
            ],
          ],
        },
        {
          type: "p",
          text: "Si el despido fue injustificado, indebido o improcedente, el juez puede ordenar el pago y aumentarlo: 30 % (necesidades de la empresa aplicadas sin fundamento), 50 % (causales del art. 159 mal aplicadas o sin causa legal) u 80 % (causales del art. 160 mal aplicadas), según el art. 168.",
        },
      ],
    },
    {
      id: "como-se-calcula",
      heading: "¿Cómo se calcula la indemnización por años de servicio?",
      blocks: [
        {
          type: "p",
          text: "Si no hay un pacto que mejore la regla, el art. 163 fija 30 días de la última remuneración mensual por cada año de servicio y fracción superior a seis meses, con un máximo de 330 días de remuneración (11 años).",
        },
        {
          type: "p",
          text: "El art. 172 define esa remuneración mensual: incluye todo lo que recibías al terminar, con cotizaciones y regalías avaluadas en dinero, y excluye asignación familiar, horas extra y pagos esporádicos o anuales como gratificaciones y aguinaldos. Si tu sueldo es variable, se promedian los últimos tres meses calendario. Además, la base de cálculo tiene un tope de 90 UF (valor del último día del mes anterior al pago).",
        },
        {
          type: "example",
          title: "Ejemplo ilustrativo (cifras inventadas para explicar la fórmula)",
          lines: [
            "Contrato indefinido de 4 años y 8 meses, despedido por necesidades de la empresa.",
            "Años considerados: 5 (4 años completos más una fracción superior a seis meses).",
            "Indemnización: 5 meses de la última remuneración mensual, siempre que esa base no pase del tope de 90 UF.",
            "A eso se suma el aviso previo, si no te avisaron con 30 días: una remuneración mensual más.",
          ],
        },
        {
          type: "p",
          text: "Para consultar el valor de la UF del día, usa la tabla del SII. Si prefieres armar la cuenta en una planilla, ProgramBI tiene una guía de cálculo en Excel.",
        },
      ],
    },
    {
      id: "plazos",
      heading: "¿En cuántos días me tienen que pagar el finiquito?",
      blocks: [
        {
          type: "p",
          text: "Estos son los plazos que fijan las normas oficiales:",
        },
        {
          type: "ul",
          items: [
            "10 días hábiles para que el empleador otorgue el finiquito y ponga el pago a tu disposición, contados desde la separación (art. 177).",
            "3 días hábiles para que el empleador te entregue la carta de aviso de término y copia a la Inspección del Trabajo, en las causales de los números 4 y 5 del art. 159 y del art. 160. Son 6 días hábiles si la causal es caso fortuito o fuerza mayor (art. 162).",
            "En el finiquito electrónico, el empleador paga dentro de 5 días hábiles (lunes a sábado) desde la ratificación; si no paga, la DT emite un acta que sirve de título ejecutivo.",
            "60 días hábiles desde la separación para ir a los tribunales si consideras el despido injustificado, indebido o improcedente (art. 168). Si presentas un reclamo en la Inspección del Trabajo, el plazo se suspende, pero nunca puede pasar de 90 días hábiles desde la separación.",
          ],
        },
        {
          type: "p",
          text: "Un dato útil: la DT señala que el finiquito ratificado en la Inspección tiene mérito ejecutivo, así que puedes demandar el pago sin un juicio previo que reconozca la deuda.",
        },
      ],
    },
    {
      id: "como-firmar",
      heading: "¿Dónde y cómo se firma y ratifica?",
      blocks: [
        {
          type: "p",
          text: "Pueden ser ministros de fe un fiscalizador de la Inspección del Trabajo, un notario, el oficial del Registro Civil, el secretario municipal o el presidente o delegado del sindicato. En la Inspección es gratis. Lleva tu cédula de identidad; el empleador debe llevar el proyecto de finiquito, las últimas liquidaciones y la prueba de pago de cotizaciones, entre otros documentos.",
        },
        {
          type: "p",
          text: "También existe el finiquito electrónico en Mi DT: el empleador lo propone, tú lo recibes por correo y puedes aceptarlo, aceptarlo con reserva de derechos o rechazarlo. Para recibir el pago necesitas una cuenta corriente, vista o CuentaRUT en Chile (las cuentas de ahorro no sirven). El art. 177 establece que firmarlo así es siempre voluntario: si lo rechazas, el empleador debe ofrecerte el finiquito presencial.",
        },
      ],
    },
    {
      id: "si-no-estoy-de-acuerdo",
      heading: "¿Qué hago si no estoy de acuerdo con los montos?",
      blocks: [
        {
          type: "ol",
          items: [
            "No firmes si falta algo o algo no cuadra. Pide el detalle de cada monto por escrito.",
            "Si firmas, puedes reservarte el derecho a cobrar lo que consideres pendiente, siempre que las partes lo acuerden por escrito. La reserva no impide el pago de las sumas que no se discuten.",
            "Presenta un reclamo en la Inspección del Trabajo y, si corresponde, demanda en el tribunal laboral respetando los 60 días hábiles.",
          ],
        },
        {
          type: "p",
          text: "El art. 510 del Código agrega que las acciones derivadas del contrato prescriben a los seis meses desde la terminación de los servicios. Para tu caso concreto, consulta con un abogado laboral o en la Inspección del Trabajo.",
        },
      ],
    },
    {
      id: "despues-del-finiquito",
      heading: "¿Qué hago después de firmar?",
      blocks: [
        {
          type: "p",
          text: "Si quedaste sin trabajo, revisa si puedes cobrar el seguro de cesantía: puedes pedirlo desde el día siguiente al término del contrato, y el finiquito es uno de los documentos que AFC acepta.",
        },
      ],
    },
  ],
  faq: [
    {
      question: "¿Qué pasa si no firmo el finiquito?",
      answer:
        "No estás obligado a firmarlo. Si hay desacuerdo, puedes reclamar en la Inspección del Trabajo y demandar en el tribunal laboral dentro de 60 días hábiles desde la separación (art. 168). Mientras no firmes, el empleador no puede invocarlo en tu contra.",
    },
    {
      question: "¿Puede el empleador pagarme el finiquito en cuotas?",
      answer:
        "Sí, si ambas partes lo acuerdan por escrito. El art. 177 remite a los arts. 63 bis y 169. Cuando se trata de indemnizaciones, las cuotas deben incluir intereses y reajustes y el pacto se ratifica ante la Inspección del Trabajo. Si se incumple, toda la deuda se hace exigible.",
    },
    {
      question: "¿Tengo derecho a indemnización si renuncio?",
      answer:
        "La ley no contempla la indemnización por años de servicio en la renuncia ni en el mutuo acuerdo (art. 159). Sí te corresponde el sueldo pendiente y el feriado. Revisa tu contrato o convenio colectivo por si pactó algo más.",
    },
    {
      question: "¿Cuánto tiempo tengo para reclamar si me despidieron mal?",
      answer:
        "60 días hábiles desde la separación para acudir al tribunal (art. 168). Si presentas un reclamo en la Inspección del Trabajo el plazo se suspende, pero nunca puede superar los 90 días hábiles desde la separación.",
    },
  ],
  sources: [
    {
      label: "Código del Trabajo, arts. 159 a 177 (Biblioteca del Congreso Nacional)",
      url: "https://www.bcn.cl/leychile/navegar?idNorma=207436",
      consultedAt: "2026-11-29",
    },
    {
      label: "Código del Trabajo, texto de la Dirección del Trabajo (edición noviembre 2026)",
      url: "https://www.dt.gob.cl/legislacion/1624/articles-95516_recurso_1.pdf",
      consultedAt: "2026-11-29",
    },
    {
      label: "Dirección del Trabajo: Ratificación de un finiquito de trabajo",
      url: "https://www.dt.gob.cl/portal/1627/w3-article-97235.html",
      consultedAt: "2026-11-29",
    },
    {
      label: "Dirección del Trabajo: Ratificación de finiquito electrónico",
      url: "https://www.dt.gob.cl/portal/1626/w3-article-117245.html",
      consultedAt: "2026-11-29",
    },
    {
      label: "Dirección del Trabajo: ¿Qué es el finiquito? (plazos y reclamos)",
      url: "https://www.dt.gob.cl/portal/1629/w3-article-60648.html",
      consultedAt: "2026-11-29",
    },
    {
      label: "Dirección del Trabajo: ¿Cuándo existe derecho a indemnización por años de servicio?",
      url: "https://www.dt.gob.cl/portal/1628/w3-article-60593.html",
      consultedAt: "2026-11-29",
    },
    {
      label: "Servicio de Impuestos Internos: valor de la UF 2026",
      url: "https://www.sii.cl/valores_y_fechas/uf/uf2026.htm",
      consultedAt: "2026-11-29",
    },
  ],
  related: [
    "indemnizacion-por-anos-de-servicio",
    "carta-de-renuncia",
    "seguro-de-cesantia",
    "licencia-medica",
    "sueldo-bruto-y-liquido",
    "sueldo-minimo",
    "ley-40-horas",
    "cursos-sence",
  ],
  internalLinks: [
    { href: "/herramientas/calculadora-finiquito", label: "Calculadora de finiquito" },
    { href: "/herramientas/calculadora-indemnizacion-anos-de-servicio", label: "Calculadora de indemnización por años de servicio" },
    { href: "/herramientas/calculadora-seguro-de-cesantia", label: "Calculadora de Seguro de Cesantía AFC" },
    { href: "/herramientas/calculadora-licencia-medica", label: "Calculadora de licencia médica" },
    { href: "/herramientas/calculadora-impuesto-aguinaldo-bonos", label: "Calculadora de impuesto a aguinaldo y bonos" },
    { href: "/herramientas/calculadora-reajuste-sueldo", label: "Calculadora de reajuste IPC, UF y UTM" },
    { href: "/nuestra-promesa", label: "Nuestra promesa pública" },
    { href: "/herramientas/calculadora-vacaciones-proporcionales", label: "Calculadora de vacaciones proporcionales" },
    { href: "/herramientas/calculadora-horas-extra", label: "Calculadora de horas extra" },
    { href: "/herramientas/calculadora-gratificacion", label: "Calculadora de gratificación" },
    { href: "/herramientas/calculadora-jornada-ley-40-horas", label: "Calculadora Ley 40 horas" },
    { href: "/sueldos", label: "Sueldos por cargo" },
    { href: "/curriculum", label: "Revisa tu currículum" },
    {
      href: programbiUrl("guias", "/guias/calcular-finiquito-chile-excel", "finiquito"),
      label: "Cómo calcular el finiquito en Excel (ProgramBI)",
    },
  ],
  courses: [],
  downloads: [],
  changelog: [{ date: "2026-11-29", summary: "Versión inicial, verificada con el Código del Trabajo y la Dirección del Trabajo." }],
}

export default guide
