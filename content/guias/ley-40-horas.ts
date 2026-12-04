import type { Guide } from "./types"

const guide: Guide = {
  slug: "ley-40-horas",
  cluster: "primer-empleo",
  pillar: false,
  status: "publicada",
  title: "Ley de 40 horas en Chile: calendario y jornada",
  h1: "Ley de 40 horas: calendario, jornada y cambios clave",
  description:
    "Cómo baja la jornada laboral en Chile con la Ley 21.561: 44 horas, 42 en abril de 2026 y 40 en abril de 2028, sin rebaja de sueldo.",
  answer:
    "La Ley 21.561 reduce la jornada ordinaria semanal en Chile de forma gradual: pasó de 45 a 44 horas en abril de 2024, baja a 42 horas el 26 de abril de 2026 y llega a 40 horas el 26 de abril de 2028. La reducción no puede significar disminución de remuneraciones.",
  keywords: [
    "ley 40 horas",
    "ley 21561",
    "reducción jornada laboral chile",
    "42 horas abril 2026",
    "jornada 4x3 chile",
    "articulo 22 ley 40 horas",
  ],
  readingMinutes: 6,
  authorSlug: "manuel-oliva-plaza",
  reviewerSlug: null,
  datePublished: "2026-12-03",
  dateModified: "2026-12-03",
  ymyl: true,
  sections: [
    {
      id: "calendario-gradual",
      heading: "¿Cuándo entra en vigencia cada rebaja de horas?",
      blocks: [
        {
          type: "p",
          text: "La Ley 21.561 establece una transición progresiva desde las 45 horas semanales originales hasta las 40 horas, para que empresas y trabajadores ajusten turnos sin afectar los ingresos.",
        },
        {
          type: "table",
          caption: "Calendario oficial de reducción de la jornada ordinaria (Ley 21.561)",
          headers: ["Fecha de entrada en vigencia", "Tope semanal", "Cambio respecto al tramo anterior"],
          rows: [
            ["26 de abril de 2024", "44 horas", "Primera rebaja de 1 hora (desde 45 horas)"],
            ["26 de abril de 2026", "42 horas", "Segunda rebaja de 2 horas"],
            ["26 de abril de 2028", "40 horas", "Tercera rebaja de 2 horas (tope definitivo)"],
          ],
        },
        {
          type: "p",
          text: "Las empresas que quieran adelantar la jornada de 40 horas antes de 2028 pueden hacerlo de forma voluntaria. En ningún caso la reducción horaria permite rebajar el sueldo base ni las asignaciones pactadas en el contrato.",
        },
      ],
    },
    {
      id: "como-se-aplica-la-rebaja",
      heading: "¿Cómo se descuentan las horas en el día a día?",
      blocks: [
        {
          type: "p",
          text: "La ley ordena que la adecuación de la jornada diaria se haga de común acuerdo entre el empleador y los trabajadores o a través de las organizaciones sindicales. Si no existe acuerdo, el empleador debe efectuar la rebaja de manera proporcional entre los distintos días de trabajo.",
        },
        {
          type: "ul",
          items: [
            "Con jornada de 5 días: la rebaja puede aplicarse acortando la salida un día a la semana o distribuyendo minutos diarios.",
            "Con jornada de 6 días: se mantiene el límite de 10 horas ordinarias diarias como máximo.",
            "En la etapa de 40 horas, las partes pueden pactar distribuir la jornada en 4 días de trabajo por 3 de descanso (modalidad 4x3).",
          ],
        },
        {
          type: "note",
          text: "La Dirección del Trabajo ha precisado que la reducción debe ser real en la jornada pactada y no puede compensarse alargando el tiempo de colación no imputable.",
        },
      ],
    },
    {
      id: "bandas-horarias-y-4x3",
      heading: "Bandas horarias para madres, padres y cuidadores",
      blocks: [
        {
          type: "p",
          text: "La Ley 21.561 incorpora el derecho a bandas horarias de hasta 2 horas en total (por ejemplo, entrar hasta una hora antes o después y ajustar la salida en la misma medida) para madres y padres trabajadores de niños y niñas de hasta 12 años, y para quienes tengan el cuidado personal.",
        },
        {
          type: "p",
          text: "El trabajador debe solicitarlo por escrito con al menos 30 días de anticipación, acompañando el certificado de nacimiento o la resolución que acredite el cuidado. El empleador solo puede negarse por razones fundadas en la naturaleza de las funciones o cuando la empresa funcione en horarios que impidan el ajuste.",
        },
      ],
    },
    {
      id: "cambios-al-articulo-22",
      heading: "¿Qué cambió con el artículo 22 inciso 2°?",
      blocks: [
        {
          type: "p",
          text: "Desde abril de 2024 se restringió el uso de la exclusión de limitación de jornada (artículo 22 inciso 2° del Código del Trabajo). Ahora solo aplica a gerentes, administradores, apoderados con facultades de administración y a quienes trabajan sin fiscalización superior inmediata en razón de la naturaleza de sus labores.",
        },
        {
          type: "p",
          text: "Si tu cargo sí tiene control horario, metas diarias supervisadas o instrucciones directas de horario, corresponde que tengas registro de asistencia y te rijas por el tope semanal vigente.",
        },
      ],
    },
  ],
  faq: [
    {
      question: "¿Me pueden bajar el sueldo cuando baja la jornada a 42 o 40 horas?",
      answer:
        "No. El artículo tercero transitorio de la Ley 21.561 prohíbe expresamente que la aplicación de la ley signifique una disminución de las remuneraciones de los trabajadores.",
    },
    {
      question: "¿Cuándo se puede pactar jornada 4x3 en Chile?",
      answer:
        "La distribución en 4 días de trabajo por 3 de descanso está habilitada de manera permanente cuando la empresa tiene jornada de 40 horas semanales, sea por cumplimiento del calendario (abril de 2028) o por implementación anticipada.",
    },
    {
      question: "¿Qué pasa si trabajo part-time (jornada parcial)?",
      answer:
        "La jornada a tiempo parcial sigue definida en el artículo 40 bis del Código del Trabajo como aquella que no supera los dos tercios de la jornada ordinaria. Al bajar la jornada ordinaria, también se ajusta proporcionalmente el límite máximo de la jornada parcial.",
    },
  ],
  sources: [
    {
      label: "Ley 21.561: Modifica el Código del Trabajo con el objeto de reducir la jornada laboral (BCN)",
      url: "https://www.bcn.cl/leychile/navegar?idNorma=1191554",
      consultedAt: "2026-12-03",
    },
    {
      label: "Dirección del Trabajo: Ley de 40 horas y dictámenes de implementación",
      url: "https://www.dt.gob.cl/portal/1626/w3-propertyvalue-180405.html",
      consultedAt: "2026-12-03",
    },
  ],
  related: [
    "sueldo-minimo",
    "sueldo-bruto-y-liquido",
    "primer-empleo",
    "trabajo-remoto",
    "licencia-medica",
    "finiquito",
    "indemnizacion-por-anos-de-servicio",
    "carta-de-renuncia",
    "trabajo-sin-experiencia",
  ],
  internalLinks: [
    { href: "/herramientas/calculadora-jornada-ley-40-horas", label: "Calculadora de jornada Ley 40 horas" },
    { href: "/herramientas/calculadora-sueldo-minimo", label: "Calculadora de sueldo mínimo" },
    { href: "/herramientas/comparador-ofertas-de-trabajo", label: "Comparador de ofertas laborales" },
    { href: "/herramientas/calculadora-costo-empleador", label: "Calculadora de costo empleador" },
    { href: "/herramientas/calculadora-licencia-medica", label: "Calculadora de licencia médica" },
    { href: "/nuestra-promesa", label: "Nuestra promesa pública" },
    { href: "/empresas/publicar", label: "Publicar ofertas laborales" },
    { href: "/herramientas/calculadora-horas-extra", label: "Calculadora de horas extra" },
    { href: "/herramientas/calculadora-vacaciones-proporcionales", label: "Calculadora de vacaciones proporcionales" },
    { href: "/herramientas/calculadora-sueldo-liquido", label: "Calculadora de sueldo líquido" },
    { href: "/empleos", label: "Ver empleos disponibles" },
  ],
  courses: ["excel"],
  downloads: [],
  changelog: [
    {
      date: "2026-12-03",
      summary: "Versión inicial verificada con la Ley 21.561 y dictámenes de la Dirección del Trabajo.",
    },
  ],
}

export default guide
