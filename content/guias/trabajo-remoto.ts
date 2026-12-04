import type { Guide } from "./types"

const guide: Guide = {
  slug: "trabajo-remoto",
  cluster: "trabajo-remoto",
  pillar: true,
  status: "publicada",
  title: "Trabajo remoto en Chile: dónde buscar y derechos",
  h1: "Trabajo remoto en Chile: cómo buscarlo, qué dice la ley y cómo evitar estafas",
  description:
    "Trabajo remoto en Chile: qué dice la Ley 21.220, dónde buscar ofertas legítimas, qué habilidades piden y cómo detectar avisos engañosos.",
  answer:
    "Para encontrar trabajo remoto en Chile, busca en portales de empleo y en las páginas de las empresas, postula con un currículum que muestre autonomía y comunicación escrita, y verifica a la empresa antes de entregar datos. Si te contratan, la Ley 21.220 exige un acuerdo por escrito, equipos a cargo del empleador y desconexión de al menos 12 horas.",
  keywords: [
    "trabajo remoto",
    "trabajo remoto Chile",
    "teletrabajo",
    "ley de teletrabajo Chile",
    "dónde buscar trabajo remoto",
    "trabajo remoto estafas",
  ],
  readingMinutes: 8,
  authorSlug: "manuel-oliva-plaza",
  reviewerSlug: null,
  datePublished: "2026-11-29",
  dateModified: "2026-11-29",
  ymyl: true,
  sections: [
    {
      id: "que-dice-la-ley",
      heading: "¿Qué dice la ley chilena sobre trabajo remoto y teletrabajo?",
      blocks: [
        {
          type: "p",
          text: "La Ley 21.220 incorporó al Código del Trabajo reglas para el trabajo a distancia y el teletrabajo (artículos 152 quáter G y siguientes). Trabajo a distancia es aquel en que prestas tus servicios, total o parcialmente, desde tu domicilio u otro lugar distinto de las instalaciones de la empresa. Hay teletrabajo cuando los servicios se prestan con medios tecnológicos, informáticos o de telecomunicaciones, o se reportan por esos medios.",
        },
        {
          type: "p",
          text: "Estas normas están en el Código del Trabajo, así que aplican a relaciones laborales con contrato. Si te ofrecen trabajar con boleta de honorarios, pregunta a la Dirección del Trabajo (DT) cuál es tu situación.",
        },
        {
          type: "note",
          text: "Información referencial; no reemplaza asesoría legal. Revisa el texto vigente en la Biblioteca del Congreso Nacional antes de tomar decisiones.",
        },
      ],
    },
    {
      id: "derechos-del-teletrabajador",
      heading: "¿Qué derechos tienes si trabajas a distancia?",
      blocks: [
        {
          type: "table",
          caption: "Resumen de la Ley 21.220 según el Código del Trabajo",
          headers: ["Tema", "Qué establece", "Artículo"],
          rows: [
            ["Acuerdo", "Se pacta al inicio o durante la relación laboral, en el contrato o en un anexo, sin menoscabar tus derechos, en especial tu remuneración.", "152 quáter G"],
            ["Contenido del contrato", "Debe indicar que acordaron la modalidad, el lugar de trabajo, la duración, los mecanismos de supervisión, la distribución de la jornada y el tiempo de desconexión.", "152 quáter K"],
            ["Equipos y costos", "El empleador proporciona equipos, herramientas, materiales y elementos de protección. Los costos de operación, mantenimiento y reparación son de su cargo, y no pueden obligarte a usar tus propios elementos.", "152 quáter L"],
            ["Desconexión", "Al menos 12 horas continuas en un periodo de 24. No te pueden exigir respuestas en días de descanso, permisos o feriado anual.", "152 quáter J"],
            ["Reversibilidad", "Si la modalidad se pactó después de iniciada la relación laboral, cualquiera de las partes puede volver a las condiciones originales avisando por escrito con 30 días de anticipación.", "152 quáter I"],
            ["Registro del pacto", "El empleador debe registrarlo electrónicamente en la DT dentro de 15 días.", "152 quáter O"],
            ["Seguridad y salud", "El empleador debe informar por escrito sobre riesgos y capacitarte antes de comenzar. No puede entrar a tu domicilio sin autorización.", "152 quáter M y N"],
          ],
        },
        {
          type: "p",
          text: "También la DT ha señalado que no se puede exigir mantener la cámara del computador conectada de forma permanente, porque eso choca con el derecho a la desconexión. Si tu situación se parece a un caso así, consulta a la DT.",
        },
      ],
    },
    {
      id: "donde-buscar",
      heading: "¿Dónde buscar trabajo remoto de forma legítima?",
      blocks: [
        {
          type: "p",
          text: "No hay un lugar único. Estos son los caminos más usados, y conviene combinarlos.",
        },
        {
          type: "ul",
          items: [
            "Portales de empleo generales, como Computrabajo, Trabajando.com, Chiletrabajos y LinkedIn. Revisa si permiten filtrar por modalidad remota o escribe «remoto» o «teletrabajo» en el buscador.",
            "Las páginas de empleo de las propias empresas: es el lugar más seguro para confirmar que un aviso es real.",
            "Redes profesionales y comunidades de tu rubro, donde se comparten vacantes.",
            "Plataformas de trabajo independiente, como Workana o Upwork. Ahí normalmente eres freelance, no trabajador con contrato, así que las reglas de la Ley 21.220 no son las que se aplican.",
            "Tu red de contactos y excompañeros: muchas vacantes remotas se llenan por recomendación.",
          ],
        },
        {
          type: "p",
          text: "Activa avisos en /alertas para recibir novedades de tu cargo. Si buscas cargos de oficina, revisa las fichas de /sueldos, como la de asistente administrativo o analista de datos, para saber qué esperar.",
        },
      ],
    },
    {
      id: "como-evitar-estafas",
      heading: "¿Cómo detectar avisos engañosos de trabajo remoto?",
      blocks: [
        {
          type: "p",
          text: "El trabajo remoto atrae estafas porque la persona que oferta no te ve. Estas señales deberían hacerte parar.",
        },
        {
          type: "table",
          caption: "Señales de alerta y qué hacer",
          headers: ["Señal", "Qué hacer"],
          rows: [
            ["Te piden dinero para postular, capacitarte o «reservar» el cupo", "No pagues. Una empresa seria no cobra por contratarte."],
            ["Piden datos bancarios, claves o fotos de tu cédula antes de una entrevista", "No los entregues. Se piden a quien ya contrataron, por canales de la empresa."],
            ["Te mandan dinero y te piden devolver una parte o reenviarlo", "Detente y no transfieras. Puede ser una estafa con fondos ajenos."],
            ["Prometen un sueldo muy alto por tareas simples y sin experiencia", "Desconfía y busca la empresa por otros medios."],
            ["La entrevista es solo por chat y te ofrecen el puesto de inmediato", "Pide una videollamada y verifica quién es la persona."],
            ["No hay nombre de empresa, sitio web ni forma de contacto", "Busca a la empresa en su sitio oficial y en LinkedIn antes de seguir."],
            ["Te piden comprar equipos con la promesa de un reembolso", "No compres. Con contrato, los equipos los entrega el empleador."],
          ],
        },
        {
          type: "p",
          text: "Si ya entregaste datos o dinero, avisa a tu banco de inmediato y denuncia en Carabineros, la PDI o la Fiscalía.",
        },
      ],
    },
    {
      id: "que-piden",
      heading: "¿Qué habilidades piden en los trabajos remotos?",
      blocks: [
        {
          type: "p",
          text: "Los avisos remotos suelen insistir en cosas que en una oficina se resuelven mirando al lado. Si las tienes, muéstralas con ejemplos en tu currículum.",
        },
        {
          type: "ul",
          items: [
            "Comunicación escrita clara: correos, mensajes y documentos que se entienden sin explicación.",
            "Autonomía: organizar tu día sin que alguien te supervise de cerca.",
            "Manejo de herramientas de videollamada, mensajería y documentos compartidos.",
            "Gestión del tiempo y cumplimiento de plazos.",
            "Disciplina para trabajar en tu casa, con un espacio y un horario definidos.",
          ],
        },
        {
          type: "p",
          text: "Si te falta una herramienta, revisa la guía de cursos gratis. Y para ordenar tu documento, la guía de currículum ATS explica cómo pasar filtros automáticos.",
        },
      ],
    },
    {
      id: "como-postular",
      heading: "¿Cómo postular y entrevistar para un cargo remoto?",
      blocks: [
        {
          type: "p",
          text: "Adapta tu mensaje: la empresa quiere saber que puedes trabajar sin supervisión. Menciona experiencias de trabajo autónomo, proyectos a distancia o estudios en línea.",
        },
        {
          type: "example",
          title: "Ejemplo propio de MiApoyo: mensaje de postulación",
          lines: [
            "Hola, postulo al cargo de asistente administrativo remoto. Hace un año coordino, desde mi casa, la agenda y los documentos de un equipo de cinco personas usando correo, calendario compartido y videollamadas.",
            "Trabajo con resúmenes escritos al final del día para que el equipo sepa en qué voy. Adjunto mi currículum y puedo conversar cuando prefieran.",
            "Saludos, Nombre.",
          ],
        },
        {
          type: "p",
          text: "Para la videollamada, prueba antes la cámara, el micrófono y la conexión, y elige un fondo ordenado. La guía de entrevista de trabajo tiene más consejos.",
        },
      ],
    },
    {
      id: "que-preguntar",
      heading: "¿Qué preguntar antes de aceptar un trabajo remoto?",
      blocks: [
        {
          type: "ul",
          items: [
            "¿Es contrato de trabajo o boleta de honorarios?",
            "¿Qué equipos entregan y quién cubre los costos de uso y reparación?",
            "¿Cuál es la jornada y cómo registran la asistencia?",
            "¿Cómo se respetan las 12 horas de desconexión?",
            "¿Puedo volver al trabajo presencial si no resulta? ¿Con qué aviso?",
            "¿Hay instancias presenciales obligatorias y en qué lugar?",
          ],
        },
        {
          type: "p",
          text: "Pide que todo quede en el contrato o en un anexo. Si tienes dudas sobre tus derechos, consulta a la DT.",
        },
      ],
    },
  ],
  faq: [
    {
      question: "¿Qué diferencia hay entre trabajo a distancia y teletrabajo?",
      answer:
        "El trabajo a distancia es el que prestas total o parcialmente desde tu domicilio u otro lugar distinto de la empresa. Hay teletrabajo cuando además usas medios tecnológicos o reportas por ellos, según el Código del Trabajo.",
    },
    {
      question: "¿Quién paga el computador y el internet en el teletrabajo?",
      answer:
        "Según el Código del Trabajo, el empleador debe proporcionar los equipos y herramientas, y los costos de operación, mantenimiento y reparación son de su cargo. Revisa tu contrato para los detalles.",
    },
    {
      question: "¿Tengo derecho a desconectarme?",
      answer:
        "Sí. El tiempo de desconexión debe ser de al menos doce horas continuas en un periodo de veinticuatro, y no pueden exigirte respuesta en días de descanso o feriado anual.",
    },
    {
      question: "¿Puedo volver al trabajo presencial?",
      answer:
        "Si la modalidad se acordó después de iniciada la relación laboral, cualquiera de las partes puede volver a las condiciones originales avisando por escrito con 30 días. Si empezaste directamente en remoto, volver requiere acuerdo de ambas partes.",
    },
    {
      question: "¿Cómo sé si una oferta remota es una estafa?",
      answer:
        "Desconfía si te piden dinero, datos bancarios o claves, si prometen mucho por poco esfuerzo o si no hay una empresa verificable. Confirma el aviso en el sitio oficial de la empresa.",
    },
  ],
  sources: [
    {
      label: "Biblioteca del Congreso Nacional: Ley 21.220, modifica el Código del Trabajo en materia de trabajo a distancia",
      url: "https://www.bcn.cl/leychile/navegar?idNorma=1143741",
      consultedAt: "2026-11-29",
    },
    {
      label: "Dirección del Trabajo: ¿Es posible solicitar al trabajador que permanezca conectado permanentemente a la cámara?",
      url: "https://www.dt.gob.cl/portal/1628/w3-article-118458.html",
      consultedAt: "2026-11-29",
    },
  ],
  related: [
    "entrevista-de-trabajo",
    "preguntas-entrevista-de-trabajo",
    "curriculum-ats",
    "cursos-gratis",
    "primer-empleo",
    "ley-40-horas",
    "sueldo-bruto-y-liquido",
    "que-estudiar",
    "cursos-sence",
    "carta-de-renuncia",
    "licencia-medica",
  ],
  internalLinks: [
    { href: "/herramientas/calculadora-jornada-ley-40-horas", label: "Calculadora Ley 40 horas" },
    { href: "/herramientas/calculadora-sueldo-bruto", label: "Calculadora de sueldo bruto inverso" },
    { href: "/herramientas/calculadora-seguro-de-cesantia", label: "Calculadora de Seguro de Cesantía AFC" },
    { href: "/herramientas/comparador-ofertas-de-trabajo", label: "Comparador de ofertas laborales" },
    { href: "/herramientas/calculadora-costo-empleador", label: "Calculadora de costo empleador" },
    { href: "/herramientas/calculadora-licencia-medica", label: "Calculadora de licencia médica" },
    { href: "/nuestra-promesa", label: "Nuestra promesa pública" },
    { href: "/alertas", label: "Alertas de empleo" },
    { href: "/curriculum", label: "Analizador de currículum" },
    { href: "/sueldos/asistente-administrativo", label: "Sueldo de asistente administrativo/a" },
    { href: "/sueldos/analista-de-datos", label: "Sueldo de analista de datos" },
    { href: "/guias/como-hacer-un-curriculum", label: "Cómo hacer un currículum" },
    { href: "/herramientas/calculadora-sueldo-liquido", label: "Calculadora de sueldo líquido" },
  ],
  courses: [],
  downloads: [],
  changelog: [{ date: "2026-11-29", summary: "Primera versión, en revisión." }],
}

export default guide
