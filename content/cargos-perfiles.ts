export interface CargoProfileContent {
  /** Descripción específica de 2 a 3 oraciones sobre qué resuelve este puesto en empresas o instituciones chilenas (55 a 80 palabras). */
  overview: string
  /** 3 responsabilidades o entregas cotidianas bien específicas del cargo en Chile (20 a 35 palabras cada una, vocabulario distinto en cada cargo). */
  dailyTasks: [string, string, string]
  /** Qué factores reales mueven a una persona desde el tramo de entrada (P25) hacia el tramo alto (P75) en este cargo en Chile (65 a 95 palabras). */
  salaryDrivers: string
  /** 2 ejemplos cualitativos realistas de viñetas/logros para el currículum de este cargo en Chile, sin inventar porcentajes ni cifras. */
  cvExamples: [string, string]
  /** 2 preguntas frecuentes exclusivas del cargo con respuestas claras y vocabulario propio (40 a 65 palabras por respuesta). */
  specificFaq: [
    { question: string; answer: string },
    { question: string; answer: string },
  ]
}

export const CARGO_PROFILES: Record<string, CargoProfileContent> = {
  "analista-de-datos": {
    overview:
      "Transforma registros operativos dispersos en respuestas concretas para gerencias comerciales, financieras o de operaciones dentro de empresas chilenas de distintos tamaños. Ordena bases provenientes de sistemas transaccionales, cruza fuentes internas con antecedentes de mercado y entrega tableros confiables para seguimiento semanal. Su aporte evita decisiones basadas en intuición cuando cambian la demanda, la mora o el margen comercial.",
    dailyTasks: [
      "Consultar tablas relacionales mediante SQL para depurar registros duplicados, validar llaves primarias y dejar listas las vistas que alimentan reportes semanales de seguimiento comercial.",
      "Diseñar tableros interactivos en Power BI o Looker Studio con filtros por sucursal, canal de venta, categoría de producto y periodo comparativo para distintas jefaturas.",
      "Automatizar limpiezas repetitivas de planillas en Python o Power Query y documentar definiciones de indicadores para que distintas áreas interpreten exactamente la misma métrica.",
    ],
    salaryDrivers:
      "Quienes recién ingresan suelen preparar planillas puntuales y reportería descriptiva básica, pero el salto salarial llega al dominar modelamiento dimensional, automatización en la nube y traducción de hallazgos hacia decisiones concretas de negocio. En Chile pagan mejor la banca, el retail omnicanal, las telecomunicaciones, la minería y las empresas tecnológicas que exigen inglés técnico fluido, manejo avanzado de SQL y Python, experiencia con almacenes cloud y resguardo estricto bajo la normativa vigente de protección de datos personales.",
    cvExamples: [
      "Unifiqué registros de ventas web y tiendas físicas en SQL y Power BI, eliminando consolidaciones manuales y acelerando el cierre comercial semanal.",
      "Construí un modelo de alertas tempranas en Python para detectar quiebres de stock por bodega regional y mejorar la reposición oportuna.",
    ],
    specificFaq: [
      {
        question: "¿Qué herramientas diferencian a un analista de datos júnior de uno sénior en Chile?",
        answer:
          "En perfiles iniciales basta manejar Excel avanzado y nociones de visualización gráfica. Para cargos mejor remunerados las empresas piden consultas complejas en SQL, modelamiento estrella en Power BI, scripts reproducibles en Python, nociones de almacenamiento en la nube y capacidad para defender recomendaciones frente a subgerencias.",
      },
      {
        question: "¿Se exige título universitario específico para postular a este puesto?",
        answer:
          "Aunque abundan titulados de ingeniería civil industrial, computación o ingeniería comercial, también ingresan profesionales de estadística, economía o carreras técnicas con portafolio demostrable. En las entrevistas técnicas pesa más resolver un caso práctico real con bases sucias y explicarlo con claridad que el nombre del diploma.",
      },
    ],
  },

  "medico": {
    overview:
      "Evalúa pacientes en consultas ambulatorias, servicios de urgencia o unidades de hospitalización dentro de la red pública y privada de salud en Chile. Formula diagnósticos clínicos, solicita exámenes complementarios, prescribe tratamientos farmacológicos o no farmacológicos y deriva oportunamente a subespecialidades cuando el cuadro requiere mayor resolutividad. Su criterio clínico sostiene la continuidad asistencial bajo protocolos sanitarios vigentes.",
    dailyTasks: [
      "Realizar anamnesis completa, examen físico riguroso y registro ordenado en ficha clínica electrónica respetando plenamente los resguardos de la Ley de Derechos y Deberes del Paciente.",
      "Indicar terapias farmacológicas, emitir licencias médicas electrónicas y extender órdenes de imagenología o laboratorio clínico conforme a guías clínicas ministeriales y garantías explícitas vigentes.",
      "Coordinar interconsultas, contrarreferencias entre atención primaria CESFAM y hospitales de mayor complejidad, además de participar activamente en entregas de turno clínico con el equipo tratante.",
    ],
    salaryDrivers:
      "La remuneración varía fuertemente entre medicina general diurna en atención primaria municipal, turnos de urgencia de alta complejidad y ejercicio profesional con especialidad médica certificada ante CONACEM. Contar con examen EUNACOM aprobado, inscripción vigente en el Registro de Prestadores de la Superintendencia de Salud, desempeño en regiones extremas con asignaciones territoriales o subespecialidades quirúrgicas, intensivas e imagenológicas desplaza los ingresos hacia la parte superior del mercado clínico.",
    cvExamples: [
      "Atendí demanda espontánea y controles crónicos en CESFAM urbano, fortaleciendo la resolutividad ambulatoria y el registro oportuno de garantías explícitas.",
      "Participé en comités clínicos de urgencia para estandarizar criterios de derivación y disminuir tiempos de espera entre categorización y evaluación médica.",
    ],
    specificFaq: [
      {
        question: "¿Qué requisitos legales son indispensables para ejercer como médico en Chile?",
        answer:
          "Se necesita título profesional reconocido en el país, inscripción en el Registro Nacional de Prestadores Individuales de la Superintendencia de Salud y examen EUNACOM aprobado para desempeñarse en el sector público, atender por modalidad libre elección de FONASA o postular a becas de especialidad médica.",
      },
      {
        question: "¿Dónde suele comenzar su trayectoria laboral un médico recién titulado?",
        answer:
          "Muchos ingresan mediante la Etapa de Destinación y Formación en hospitales comunitarios o consultorios rurales del país, mientras otros optan por atención primaria municipal en CESFAM, servicios de urgencia de baja complejidad, mutualidades de seguridad laboral o centros médicos ambulatorios privados.",
      },
    ],
  },

  "enfermero": {
    overview:
      "Gestiona el cuidado integral de personas hospitalizadas o ambulatorias en clínicas privadas, hospitales públicos, centros médicos y establecimientos de larga estadía en todo Chile. Planifica intervenciones de enfermería, supervisa la ejecución segura de procedimientos clínicos y coordina al equipo técnico paramédico durante toda la jornada. Garantiza continuidad terapéutica y prevención activa de eventos adversos asistenciales.",
    dailyTasks: [
      "Administrar tratamientos endovenosos de alto riesgo, instalar accesos vasculares periféricos y monitorizar parámetros hemodinámicos en pacientes agudos o crónicos según indicación clínica.",
      "Supervisar el cumplimiento estricto de normas ministeriales sobre infecciones asociadas a la atención en salud y manejo segregado de residuos hospitalarios peligrosos.",
      "Liderar la entrega formal de turno entre equipos de enfermería y técnicos paramédicos, registrando evolución clínica, balances hídricos y planes de alta segura.",
    ],
    salaryDrivers:
      "El ingreso mejora sustancialmente al pasar de atención ambulatoria diurna hacia unidades de paciente crítico, pabellón quirúrgico, hemodiálisis o servicios de urgencia bajo régimen de cuarto turno. Poseer diplomados clínicos en gestión del cuidado, capacitación formal en IAAS, certificación vigente en reanimación cardiopulmonar avanzada, inscripción activa en la Superintendencia de Salud y experiencia liderando equipos en clínicas acreditadas impulsa fuertemente las compensaciones.",
    cvExamples: [
      "Coordiné la atención de enfermería en unidad médico quirúrgica bajo sistema de turnos, asegurando trazabilidad completa de administración farmacológica.",
      "Implementé listas de verificación clínica para prevención de lesiones por presión y caídas, fortaleciendo la cultura de seguridad del paciente.",
    ],
    specificFaq: [
      {
        question: "¿Qué acreditaciones revisan los hospitales y clínicas al contratar enfermeros?",
        answer:
          "Exigen título universitario inscrito en la Superintendencia de Salud, esquema de vacunación completo contra hepatitis B e influenza y, según la unidad clínica, cursos vigentes de soporte vital básico o avanzado y prevención de infecciones asociadas a la atención en salud.",
      },
      {
        question: "¿Cómo incide el sistema de turnos en la empleabilidad del cargo?",
        answer:
          "El trabajo en cuarto turno o tercer turno concentra gran parte de las vacantes hospitalarias y suma asignaciones adicionales por horario nocturno y días festivos, mientras los horarios diurnos predominan en policlínicos, vacunatorios, salud ocupacional de mutualidades y centros ambulatorios.",
      },
    ],
  },

  "psicologo": {
    overview:
      "Aborda procesos especializados de evaluación, intervención y acompañamiento humano tanto en el ámbito clínico y educacional como dentro de organizaciones laborales chilenas. Aplica entrevistas diagnósticas estructuradas, diseña programas de bienestar psicosocial o conduce psicoterapia conforme a lineamientos éticos vigentes. Su intervención previene deterioro emocional, mejora convivencia cotidiana y respalda decisiones relevantes de desarrollo humano.",
    dailyTasks: [
      "Conducir sesiones de psicodiagnóstico o psicoterapia individual aplicando instrumentos clínicos validados y resguardando estricta confidencialidad de los antecedentes reservados del consultante.",
      "Elaborar informes psicológicos claros y fundamentados para equipos multidisciplinarios escolares, tribunales de familia, mutualidades de seguridad o programas ambulatorios de salud mental.",
      "Ejecutar programas integrales de prevención de riesgos psicosociales laborales siguiendo metodologías oficiales de vigilancia ambiental en lugares de trabajo públicos y privados.",
    ],
    salaryDrivers:
      "Las condiciones económicas cambian notablemente entre atención clínica por arancel convenio, programas comunitarios financiados mediante licitación pública, dotación escolar PIE y consultoría organizacional privada. Contar con inscripción en la Superintendencia de Salud, acreditación como psicólogo clínico especialista, postítulos en psicoterapia cognitivo conductual o sistémica, formación en neurodivergencia o peritaje forense y cartera propia eleva el posicionamiento profesional.",
    cvExamples: [
      "Diseñé e impartí talleres de manejo del estrés y liderazgo saludable para equipos operativos, integrando evaluación previa con el protocolo oficial de riesgos psicosociales.",
      "Acompañé procesos psicoterapéuticos en centro ambulatorio, ordenando fichas de evolución clínica y articulando derivaciones oportunas con psiquiatría.",
    ],
    specificFaq: [
      {
        question: "¿Es obligatorio registrarse en la Superintendencia de Salud para ejercer?",
        answer:
          "Sí resulta obligatorio para desempeñarse en el ámbito clínico de salud mental, emitir atenciones vinculadas a prestadores institucionales acreditados y atender convenios con aseguradoras privadas o públicas. Para ejercicio exclusivo en selección organizacional o docencia pesa principalmente la trayectoria y postítulos.",
      },
      {
        question: "¿Qué especialidad conviene destacar primero en el currículum de psicología?",
        answer:
          "Conviene declarar en el encabezado tu área principal de ejercicio, ya sea clínica infantojuvenil o adultos, educacional, laboral o jurídica, detallando de inmediato las pruebas proyectivas, baterías psicométricas o enfoques psicoterapéuticos que aplicas con autonomía profesional.",
      },
    ],
  },

  "abogado": {
    overview:
      "Defiende intereses jurídicos de personas, compañías privadas o reparticiones públicas mediante litigación en tribunales, redacción contractual y asesoría preventiva regulatoria. Interpreta normativa civil, laboral, comercial o administrativa chilena para reducir contingencias legales y resolver conflictos patrimoniales o corporativos complejos. Su criterio técnico protege la continuidad operativa frente a fiscalizaciones sectoriales y juicios contenciosos.",
    dailyTasks: [
      "Redactar y revisar contratos comerciales, pactos de accionistas, reglamentos internos laborales o escritos judiciales presentados oportunamente mediante la Oficina Judicial Virtual.",
      "Comparecer a audiencias preparatorias, de juicio oral y alegatos en juzgados civiles, laborales, de policía local o cortes de apelaciones del país.",
      "Emitir informes en derecho sobre cumplimiento normativo ante organismos fiscalizadores como la Dirección del Trabajo, el Servicio de Impuestos Internos o comisiones sectoriales.",
    ],
    salaryDrivers:
      "El salto hacia remuneraciones superiores ocurre al especializarse en materias corporativas complejas como derecho tributario, libre competencia, litigación laboral de alto impacto, regulación eléctrica, minería o fusiones societarias. El dominio fluido de inglés jurídico para redactar contratos internacionales, un magíster en derecho de los negocios o tributación y cartera consolidada de clientes distinguen a los estudios líderes y fiscalías internas.",
    cvExamples: [
      "Lideré defensas laborales en juicios de tutela y despido injustificado mediante Oficina Judicial Virtual, logrando acuerdos conciliatorios favorables para la empresa.",
      "Estandaricé contratos de prestación de servicios y anexos laborales conforme a reformas recientes, evitando observaciones en fiscalizaciones administrativas.",
    ],
    specificFaq: [
      {
        question: "¿Qué pesa más al buscar empleo jurídico en estudios o fiscalías de empresas?",
        answer:
          "Las organizaciones valoran experiencia práctica comprobable en una rama concreta como laboral, corporativo, litigación civil o cumplimiento normativo, redacción jurídica precisa sin ambigüedades y manejo experto de tramitación electrónica en el Poder Judicial, sumando inglés cuando atienden clientes extranjeros.",
      },
      {
        question: "¿Cómo se acredita la habilitación profesional para litigar en Chile?",
        answer:
          "Se acredita mediante el título otorgado formalmente por la Corte Suprema tras aprobar la licenciatura en ciencias jurídicas y completar satisfactoriamente la práctica profesional obligatoria en la Corporación de Asistencia Judicial o institución pública equivalente.",
      },
    ],
  },

  "analista-financiero": {
    overview:
      "Evalúa la salud económica, liquidez de corto plazo y rentabilidad proyectada de compañías chilenas para sustentar decisiones gerenciales de inversión, endeudamiento y presupuesto anual. Modela flujos de caja detallados, analiza estados financieros bajo normativa contable vigente y compara condiciones con bancos o instituciones financieras locales. Su análisis anticipa tensiones de tesorería y mejora el retorno del capital.",
    dailyTasks: [
      "Construir modelos financieros dinámicos en Excel con análisis de sensibilidad para flujo de caja semanal, capital de trabajo, valorización y evaluación de proyectos.",
      "Preparar presentaciones ejecutivas mensuales con explicaciones claras sobre variaciones presupuestarias, márgenes por línea comercial y cumplimiento de compromisos bancarios vigentes.",
      "Monitorear variables macroeconómicas locales como tipo de cambio observado, tasas de política monetaria e inflación en unidad de fomento para proteger coberturas financieras.",
    ],
    salaryDrivers:
      "El crecimiento económico en finanzas distingue claramente entre analistas de tesorería operativa y especialistas en finanzas corporativas, banca de inversión o planificación estratégica multinacional. Dominar modelamiento financiero avanzado, consultas en SQL, tableros en Power BI, normativa contable IFRS, inglés corporativo fluido y certificaciones internacionales como CFA o postgrados especializados en finanzas posiciona en las bandas mejor pagadas.",
    cvExamples: [
      "Automatizé la proyección semanal de flujo de caja en Excel y Power BI, dando visibilidad anticipada sobre necesidades de financiamiento de corto plazo.",
      "Evalué alternativas de crédito y arrendamiento financiero frente a bancos locales, ordenando cuadros comparativos de costo efectivo y garantías.",
    ],
    specificFaq: [
      {
        question: "¿Qué diferencia al analista financiero del analista contable?",
        answer:
          "El analista contable asegura el registro histórico fiel de los hechos económicos conforme a normas IFRS y obligaciones tributarias vigentes, mientras el analista financiero proyecta escenarios futuros de liquidez, evalúa rentabilidad de proyectos y apoya decisiones de financiamiento e inversión.",
      },
      {
        question: "¿Qué conocimientos técnicos conviene priorizar al postular a finanzas?",
        answer:
          "Resulta clave demostrar lectura rápida de balances y estados de resultados, modelamiento en Excel auditado sin errores de fórmula, comprensión práctica de instrumentos expresados en unidad de fomento y capacidad para explicar cifras complejas en lenguaje directivo.",
      },
    ],
  },

  "analista-de-control-de-gestion": {
    overview:
      "Conecta la estrategia directiva con el desempeño real de cada unidad operativa mediante tableros de indicadores, presupuestos anuales y seguimiento sistemático de costos. Detecta desviaciones tempranas entre lo planificado y lo ejecutado en ventas, dotación o gastos generales de operación. Permite a las gerencias corregir rumbos oportunos antes del cierre contable del ejercicio.",
    dailyTasks: [
      "Consolidar presupuestos anuales y proyecciones trimestrales por centro de costo trabajando estrechamente junto a jefaturas comerciales, logísticas y de administración interna.",
      "Auditar la consistencia de indicadores clave de desempeño extrayendo registros desde sistemas ERP como SAP o Softland hacia reportes ejecutivos mensuales.",
      "Documentar causas operativas de brechas en productividad o margen bruto y proponer planes concretos de eficiencia junto a cada dueño de proceso.",
    ],
    salaryDrivers:
      "Quienes lideran ciclos completos de planificación estratégica y control presupuestario en industrias complejas como minería, retail masivo, salud privada o logística ganan bastante más que quienes únicamente consolidan planillas aisladas. El dominio experto de SAP, SQL, Power BI o Tableau, sumado a diplomados en control de gestión e inglés corporativo para reportar a casas matrices extranjeras, marca claramente la diferencia salarial.",
    cvExamples: [
      "Rediseñé el reporte mensual de margen por centro de costo integrando datos de ERP y Power BI, facilitando reuniones de revisión con cada subgerencia.",
      "Estandaricé la plantilla de presupuesto anual para distintas áreas operativas, reduciendo reprocesos durante las rondas de aprobación directiva.",
    ],
    specificFaq: [
      {
        question: "¿Qué perfil buscan las empresas para control de gestión?",
        answer:
          "Suelen contratar ingenieros comerciales, ingenieros civiles industriales o contadores auditores con pensamiento estructurado, dominio avanzado de herramientas analíticas y habilidades interpersonales firmes para cuestionar cifras con criterio constructivo frente a gerentes o jefaturas operativas.",
      },
      {
        question: "¿En qué se distingue el control de gestión del análisis de datos puro?",
        answer:
          "El control de gestión está anclado al ciclo presupuestario corporativo, la contabilidad de costos y las metas directivas de rentabilidad, utilizando los datos y tableros como herramienta práctica para gobernar presupuestos y compromisos entre áreas.",
      },
    ],
  },

  "analista-contable": {
    overview:
      "Asegura la integridad de los estados financieros y el cumplimiento tributario mensual y anual de compañías sujetas a fiscalización del Servicio de Impuestos Internos. Clasifica transacciones complejas, ejecuta cierres contables bajo estándares IFRS y prepara declaraciones impositivas corporativas dentro de plazo legal. Su rigurosidad técnica respalda auditorías financieras externas y previene multas fiscales.",
    dailyTasks: [
      "Ejecutar conciliaciones bancarias mensuales, análisis exhaustivo de cuentas por cobrar y pagar, provisiones de cierre y cálculo de corrección monetaria o depreciación de activos.",
      "Preparar y cuadrar formularios mensuales ante el SII, registros electrónicos de compras y ventas y antecedentes tributarios para la operación renta anual.",
      "Elaborar balances clasificados, estados de resultados y notas explicativas bajo normativa contable IFRS para revisión de auditores externos o directorio corporativo.",
    ],
    salaryDrivers:
      "Aumentan notablemente los ingresos al pasar de contabilidad general en oficinas pequeñas hacia firmas multinacionales, sociedades anónimas abiertas o grupos empresariales con múltiples razones sociales. Manejar ERP SAP módulo FI, legislación tributaria actualizada, declaraciones juradas complejas ante el SII, consolidación de estados financieros entre empresas relacionadas e inglés contable abre acceso directo a puestos sénior y subgerencias.",
    cvExamples: [
      "Lideré cierres contables mensuales bajo IFRS y cuadré registros de compras y ventas electrónicas antes de la presentación oportuna del formulario tributario.",
      "Depuré cuentas de balance con partidas antiguas mediante conciliaciones sistemáticas, dejando los respaldos listos para auditoría financiera externa.",
    ],
    specificFaq: [
      {
        question: "¿Qué normativa debe dominar un analista contable en Chile?",
        answer:
          "Necesita manejo sólido de Normas Internacionales de Información Financiera, legislación tributaria vigente sobre IVA y renta empresarial, emisión de documentos tributarios electrónicos y preparación rigurosa de declaraciones juradas anuales ante el Servicio de Impuestos Internos.",
      },
      {
        question: "¿Cuánto influye saber usar SAP o ERPs locales como Softland y Defontana?",
        answer:
          "Influye muchísimo en la empleabilidad: en medianas empresas chilenas predominan Softland, Defontana o Nubox, mientras en grandes corporaciones y filiales multinacionales el dominio práctico de SAP FI u Oracle suele actuar como filtro excluyente para acceder a mejores bandas.",
      },
    ],
  },

  "asistente-contable": {
    overview:
      "Apoya la operación cotidiana del departamento de contabilidad registrando comprobantes de ingreso, egreso y traspaso de manera ordenada y oportuna. Verifica documentos tributarios electrónicos recibidos de proveedores, mantiene actualizados los archivos de respaldo y colabora activamente en conciliaciones bancarias básicas. Su labor metódica mantiene limpia la base contable antes del cierre mensual.",
    dailyTasks: [
      "Digitar facturas de compra, boletas de honorarios y rendiciones de gastos verificando RUT, glosa contable, centro de costo y aceptación en el portal SII.",
      "Conciliar cartolas bancarias contra movimientos ingresados en el software contable e identificar oportunamente cheques girados no cobrados o abonos sin respaldo.",
      "Programar nóminas semanales de pago a proveedores, emitir certificados tributarios simples y ordenar archivadores digitales para revisiones contables internas.",
    ],
    salaryDrivers:
      "Quienes comienzan ingresando facturas de forma mecánica progresan salarialmente al asumir análisis de cuentas por pagar, cálculo previo de impuestos mensuales y manejo autónomo de sistemas ERP corporativos. Trabajar directamente en estudios de auditoría o compañías medianas utilizando Softland, Manager o SAP, sumado a estudios técnicos o avance formal hacia contador auditor, acelera la transición hacia analista contable.",
    cvExamples: [
      "Ordené el flujo de recepción y validación de documentos tributarios electrónicos de proveedores, evitando duplicidades de registro y atrasos en pagos.",
      "Realicé conciliaciones bancarias diarias y seguimiento de cobranza pendiente, entregando saldos depurados al analista antes del cierre de mes.",
    ],
    specificFaq: [
      {
        question: "¿Qué estudios piden normalmente para trabajar como asistente contable?",
        answer:
          "Las empresas contratan principalmente titulados de técnico de nivel medio o superior en contabilidad general, egresados de administración de empresas y estudiantes avanzados de contador auditor que buscan su primera experiencia práctica dentro de un equipo financiero.",
      },
      {
        question: "¿Qué habilidades prácticas aceleran el paso hacia analista contable?",
        answer:
          "Dominar tablas dinámicas y búsqueda de datos en Excel, comprender cómo cuadra el registro de compras y ventas del SII con el libro mayor y aprender a analizar cuentas de activo y pasivo más allá de la digitación.",
      },
    ],
  },

  "administrativo": {
    overview:
      "Mantiene en marcha los procesos internos cotidianos de una oficina, sucursal regional o repartición pública mediante control documental riguroso, gestión de trámites y coordinación entre áreas. Tramita órdenes internas, resguarda expedientes físicos o digitales y da seguimiento oportuno a requerimientos operativos de clientes internos o proveedores. Evita cuellos de botella en la rutina administrativa diaria.",
    dailyTasks: [
      "Controlar emisión y recepción formal de correspondencia, certificados, contratos laborales y formularios internos asegurando firmas, folios correlativos y plazos vigentes.",
      "Actualizar planillas de seguimiento operativo, reposición de insumos de oficina, rendiciones de fondos fijos y coordinación diaria con servicios de mensajería.",
      "Ingresar antecedentes verificados en plataformas institucionales, portales documentales de clientes mandantes o módulos administrativos dentro de sistemas internos de gestión.",
    ],
    salaryDrivers:
      "Aunque constituye un puesto transversal presente en casi cualquier rubro productivo o de servicios, los salarios suben al especializarse en sectores regulados como salud privada, minería, logística portuaria, organismos públicos o banca. Dominar Excel intermedio, gestión documental digital, facturación electrónica básica, tramitación en portales estatales y coordinación autónoma con jefaturas distingue claramente a un administrativo mejor remunerado.",
    cvExamples: [
      "Organicé el archivo digital de contratos y respaldos administrativos por sucursal, permitiendo ubicar antecedentes de auditoría interna en pocos minutos.",
      "Estandaricé la planilla de rendición de caja chica y gastos menores, asegurando comprobantes válidos antes de su envío a contabilidad.",
    ],
    specificFaq: [
      {
        question: "¿En qué se diferencia un administrativo general de uno especializado por rubro?",
        answer:
          "El administrativo general gestiona trámites transversales de oficina, archivo y compras menores, mientras en industrias reguladas como salud, transporte o comercio exterior debe manejar portales sectoriales específicos, nomenclaturas técnicas y protocolos documentales propios de ese sector.",
      },
      {
        question: "¿Qué conviene destacar en el currículum si no tengo experiencia formal larga?",
        answer:
          "Destaca el dominio comprobable de planillas de cálculo, redacción formal sin faltas ortográficas, manejo fluido de herramientas ofimáticas en la nube y experiencias prácticas previas ordenando registros, archivos o trámites frente a público.",
      },
    ],
  },

  "asistente-administrativo": {
    overview:
      "Brinda soporte operativo directo a una gerencia o unidad funcional para agilizar gestiones cotidianas, coordinar adquisiciones menores y preparar antecedentes previos a reuniones. Actúa como nexo práctico entre equipos internos, contratistas de servicios y áreas de soporte como finanzas o personas. Permite que los equipos técnicos o comerciales trabajen concentrados sin interrupciones burocráticas.",
    dailyTasks: [
      "Gestionar cotizaciones comparativas simples, emitir órdenes internas de compra y hacer seguimiento activo a despachos de papelería, equipamiento o servicios generales.",
      "Consolidar información operativa dispersa de distintas áreas en minutas ejecutivas claras, presentaciones breves o cuadros semanales de control para jefatura.",
      "Atender consultas cotidianas de colaboradores y proveedores externos sobre estados de pago, acreditaciones documentales de ingreso o respaldos tributarios pendientes.",
    ],
    salaryDrivers:
      "El tramo salarial crece cuando el asistente deja atrás únicamente recados operativos y asume tareas con responsabilidad presupuestaria o contractual, como control de gastos del área, manejo de portales de acreditación de contratistas o coordinación logística de eventos corporativos. Saber Excel avanzado, manejar sistemas ERP empresariales e inglés escrito fluido abre paso hacia gerencias corporativas y multinacionales.",
    cvExamples: [
      "Coordiné el alta documental de nuevos proveedores de servicios y el seguimiento de sus órdenes de compra hasta la conformidad de entrega.",
      "Centralicé el calendario de renovaciones contractuales y mantenciones de oficina, evitando vencimientos imprevistos de pólizas y arriendos.",
    ],
    specificFaq: [
      {
        question: "¿Cuál es la diferencia práctica frente al cargo de administrativo?",
        answer:
          "En el mercado laboral chileno ambos cargos comparten rutinas de oficina, aunque el asistente administrativo suele asignarse al soporte directo de una jefatura o gerencia específica, coordinando insumos, proveedores externos, viajes y seguimiento de acuerdos del área.",
      },
      {
        question: "¿Qué competencias blandas evalúan más en las entrevistas de este puesto?",
        answer:
          "Buscan criterio práctico para priorizar urgencias simultáneas, trato cordial con proveedores y clientes internos, reserva frente a documentos confidenciales y constancia prolija en el seguimiento hasta cerrar cada requerimiento.",
      },
    ],
  },

  "secretaria": {
    overview:
      "Organiza la agenda directiva, las comunicaciones formales y el funcionamiento protocolar de gerencias generales, directorios, estudios jurídicos o consultas médicas especializadas. Filtra requerimientos entrantes según prioridad real, redacta oficios o cartas institucionales y coordina viajes, salones y actas de reunión. Su criterio administrativo protege el tiempo directivo y cuida la imagen formal de la organización.",
    dailyTasks: [
      "Administrar agendas complejas con múltiples ejecutivos participantes, reprogramando citas urgentes, reservando salas equipadas y enviando citaciones con pautas claras.",
      "Redactar actas formales de directorio, cartas institucionales, memorándums internos y respuestas protocolares cuidando estilo corporativo y ortografía impecable.",
      "Coordinar reservas de pasajes aéreos, alojamientos, rendiciones documentadas de viaje y atenciones protocolares para visitas directivas o comitivas extranjeras.",
    ],
    salaryDrivers:
      "Existe una brecha salarial relevante entre secretariado básico de apoyo general y secretariado ejecutivo bilingüe para gerencias generales o directorios corporativos. La trayectoria acompañando altas direcciones en banca, grandes estudios jurídicos, minería o corporaciones multinacionales, sumada a inglés fluido oral y escrito, herramientas colaborativas modernas y manejo discreto de información estratégica, eleva significativamente el ingreso.",
    cvExamples: [
      "Administré agendas paralelas de gerencia comercial y directorio, coordinando convocatorias trimestrales y distribución oportuna de carpetas de trabajo.",
      "Organicé logística integral de viajes nacionales e internacionales y posterior rendición documentada de viáticos corporativos.",
    ],
    specificFaq: [
      {
        question: "¿Sigue vigente el rol de secretaria con la digitalización actual?",
        answer:
          "Sí sigue plenamente vigente, aunque evolucionó hacia la asistencia ejecutiva y coordinación operativa de oficina: hoy exige dominio experto de calendarios compartidos en la nube, salas de videoconferencia, flujos de aprobación digital y coordinación administrativa.",
      },
      {
        question: "¿Qué diferencia a una secretaria administrativa de una secretaria ejecutiva?",
        answer:
          "La secretaria administrativa atiende flujo general de oficina y correspondencia de un equipo amplio, mientras la secretaria ejecutiva respalda directamente a gerentes generales o socios, maneja antecedentes confidenciales y frecuentemente utiliza idioma inglés y protocolo corporativo.",
      },
    ],
  },

  "recepcionista": {
    overview:
      "Representa el primer punto de contacto presencial y telefónico en edificios corporativos, clínicas privadas, hoteles, centros dentales o sucursales de atención ciudadana. Recibe visitantes, valida identidad vigente, asigna turnos o deriva llamadas hacia el área correspondiente con trato acogedor. Ordena el flujo diario de ingreso y transmite confianza institucional desde el primer saludo.",
    dailyTasks: [
      "Registrar ingreso presencial de visitas, proveedores externos y pacientes en bitácoras digitales o sistemas de control de acceso entregando credenciales temporales.",
      "Atender central telefónica, casillas generales de contacto y mesón de informaciones resolviendo consultas habituales o canalizando derivaciones oportunas.",
      "Confirmar horas médicas o reuniones agendadas, recibir encomiendas certificadas y velar por el orden permanente de recepción y salas de espera.",
    ],
    salaryDrivers:
      "Los ingresos mejoran en hotelería de categoría superior, clínicas privadas especializadas y edificios corporativos del sector financiero o minero donde se solicita inglés conversacional y software específico de reservas o agenda clínica. La capacidad comprobada para operar venta de bonos electrónicos como IMED o manejar facturación y cobro en mesón también suma ventaja frente a recepciones básicas.",
    cvExamples: [
      "Atendí mesón de ingreso y confirmación de agenda en centro médico ambulatorio, reduciendo inasistencias mediante recordatorios previos ordenados.",
      "Operé sistema de control de acceso para visitas y proveedores corporativos cumpliendo protocolos internos de seguridad y derivación oportuna.",
    ],
    specificFaq: [
      {
        question: "¿Qué sistemas conviene aprender para trabajar en recepción clínica o de servicios?",
        answer:
          "En centros de salud ayuda muchísimo dominar agendas clínicas electrónicas, emisión de bonos FONASA e ISAPRE mediante sistema IMED y cobro con terminales de pago; en hotelería o turismo destacan programas de reservas PMS y control de habitaciones.",
      },
      {
        question: "¿Es indispensable el inglés para postular a recepcionista?",
        answer:
          "No resulta obligatorio en oficinas locales ni consultas médicas barriales, pero se transforma en requisito decisivo en hoteles turísticos, clínicas con pacientes internacionales, embajadas y sedes corporativas multinacionales que reciben visitantes extranjeros habitualmente.",
      },
    ],
  },

  "analista-de-remuneraciones": {
    overview:
      "Calcula y procesa con exactitud legal los sueldos líquidos, cotizaciones previsionales, asignaciones imponibles, bonos variables y finiquitos del personal en organizaciones chilenas. Aplica permanentemente el Código del Trabajo vigente, declara planillas en Previred y remite el Libro de Remuneraciones Electrónico a la Dirección del Trabajo. Su precisión técnica previene reclamos laborales y multas administrativas.",
    dailyTasks: [
      "Procesar novedades mensuales de asistencia, horas extraordinarias, licencias médicas electrónicas, feriados legales y comisiones en software de nómina como Talana, Buk o Rex+.",
      "Cargar y cuadrar planillas previsionales mensuales en Previred considerando topes imponibles vigentes en UF, AFP, salud, seguro de cesantía y mutualidad de seguridad.",
      "Calcular finiquitos, liquidaciones proporcionales y generar el archivo oficial del Libro de Remuneraciones Electrónico dentro del plazo legal mensual.",
    ],
    salaryDrivers:
      "Un operador de nóminas pequeñas percibe una renta distinta a quien administra dotaciones numerosas con múltiples sindicatos, contratos colectivos, turnos rotativos complejos y esquemas avanzados de renta variable. Dominar legislación laboral aplicada, reliquidación de impuesto único de segunda categoría, contabilización de provisiones de nómina, LRE y plataformas modernas como Buk o SAP SuccessFactors impulsa fuertemente el sueldo.",
    cvExamples: [
      "Procesé el ciclo mensual completo de nómina, declaraciones previsionales en Previred y envío del Libro de Remuneraciones Electrónico sin observaciones de la DT.",
      "Automatizé la carga de asistencia y bonos variables entre reloj control y plataforma de remuneraciones, evitando diferencias manuales al cierre.",
    ],
    specificFaq: [
      {
        question: "¿Qué errores laborales resultan más críticos en el área de remuneraciones?",
        answer:
          "Atrasos en el pago de imposiciones en Previred, cálculo incorrecto de semana corrida en trabajadores con renta variable, descuentos improcedentes en finiquitos y omisiones en el Libro de Remuneraciones Electrónico exponen a la empresa a multas y nulidad del despido.",
      },
      {
        question: "¿Qué conocimientos diferencian a un experto en nómina en Chile?",
        answer:
          "Además de Excel avanzado y software local de remuneraciones, marca diferencia saber calcular impuesto único de segunda categoría, reliquidaciones anuales, gratificaciones legales, subsidios por licencias médicas y provisiones contables de vacaciones e indemnizaciones.",
      },
    ],
  },

  "asistente-de-recursos-humanos": {
    overview:
      "Ejecuta tareas operativas fundamentales del ciclo laboral del colaborador desde la firma contractual inicial hasta la custodia documental y administración de beneficios internos. Mantiene completas las carpetas de personal exigibles ante inspecciones laborales, tramita licencias médicas, coordina exámenes ocupacionales y orienta consultas cotidianas del equipo. Respalda el orden administrativo diario de gestión de personas.",
    dailyTasks: [
      "Redactar contratos individuales de trabajo, anexos de modificación funcional o horaria y cartas de aviso manteniendo carpetas laborales completas ante fiscalizaciones.",
      "Tramitar licencias médicas electrónicas, asignaciones familiares, certificados laborales de antigüedad y afiliaciones vigentes ante cajas de compensación o seguros colectivos.",
      "Coordinar exámenes preocupacionales con mutualidades de empleadores, inducción administrativa de ingresos nuevos y entrega firmada de reglamento interno.",
    ],
    salaryDrivers:
      "El avance salarial depende de superar la mera custodia física de carpetas y asumir apoyo directo en preprocesos de nómina, control de asistencia biométrica, gestión operativa de franquicias de capacitación SENCE y coordinación cotidiana con supervisores de faena o sucursal. Trabajar en empresas de alta dotación como retail, agroindustria, salud o construcción entrega mayor aprendizaje práctico y proyección.",
    cvExamples: [
      "Digitalicé carpetas laborales de dotación activa verificando anexos firmados, entregas de reglamento interno y registros obligatorios para fiscalización.",
      "Coordiné tramitación oportuna de licencias médicas electrónicas y beneficios de caja de compensación, mejorando los tiempos de respuesta al personal.",
    ],
    specificFaq: [
      {
        question: "¿Qué documentos laborales debe vigilar un asistente de RRHH en Chile?",
        answer:
          "Contratos y anexos suscritos dentro de plazo legal, comprobantes firmados de feriado anual, registro de asistencia autorizado, constancia escrita de entrega del reglamento interno de orden, higiene y seguridad, y registros de charlas preventivas.",
      },
      {
        question: "¿Cómo proyectarse desde asistente de recursos humanos hacia analista?",
        answer:
          "Conviene capacitarse en uso operativo de plataformas modernas de gestión de personas como Buk o Talana, involucrarse activamente en preprocesos de remuneraciones o entrevistas iniciales de selección y estudiar legislación laboral aplicada.",
      },
    ],
  },

  "analista-de-recursos-humanos": {
    overview:
      "Diseña y conduce procesos especializados de reclutamiento y selección, capacitación laboral, evaluación de desempeño o clima organizacional dentro de gerencias de personas. Traduce requerimientos de las áreas operativas en perfiles de cargo precisos, coordina programas formativos con franquicia tributaria y analiza indicadores de rotación o ausentismo. Alinea el talento disponible con los objetivos estratégicos.",
    dailyTasks: [
      "Conducir levantamientos de perfil junto a jefaturas solicitantes, redactar avisos laborales, aplicar entrevistas por competencias y presentar ternas evaluadas con informes.",
      "Planificar programas anuales de capacitación gestionando cursos ante organismos técnicos acreditados OTEC y aprovechando correctamente la franquicia tributaria SENCE.",
      "Construir reportes periódicos de dotación, rotación voluntaria, ausentismo laboral y resultados de encuestas internas para orientar acciones de retención.",
    ],
    salaryDrivers:
      "Las remuneraciones escalan significativamente al pasar de selección generalista de cargos masivos hacia búsqueda de perfiles técnicos complejos TI o mineros, compensaciones y beneficios, desarrollo organizacional o gestión de relaciones laborales. Dominar inglés corporativo, analítica de personas en Power BI, metodologías de valoración de cargos y normativa vigente de capacitación SENCE abre oportunidades mejor pagadas.",
    cvExamples: [
      "Gestioné procesos completos de selección para cargos técnicos y profesionales, reduciendo reprocesos mediante pautas estructuradas de entrevista por competencias.",
      "Estructuré el plan anual de capacitación utilizando franquicia SENCE y evaluando transferencia práctica en los equipos operativos.",
    ],
    specificFaq: [
      {
        question: "¿Qué áreas componen habitualmente el trabajo de analista de personas?",
        answer:
          "Dependiendo del tamaño de la organización puede cumplir funciones generalistas o especializarse en atracción de talento, capacitación y desarrollo, compensaciones y estructura de cargos, bienestar laboral o gestión de desempeño y clima interno.",
      },
      {
        question: "¿Se exige ser psicólogo para postular a analista de RRHH?",
        answer:
          "En procesos de selección clínica con aplicación de pruebas psicológicas suele preferirse título de psicología, pero en desarrollo organizacional, compensaciones, capacitación SENCE y relaciones laborales compiten con fuerza ingenieros comerciales, administradores e ingenieros en gestión de personas.",
      },
    ],
  },

  "analista-de-compras": {
    overview:
      "Planifica y negocia adquisiciones estratégicas de insumos productivos, materias primas o servicios corporativos optimizando costo total, plazos logísticos y condiciones contractuales. Examina históricos de consumo interno, conduce licitaciones privadas o públicas y evalúa desempeño sostenido de proveedores nacionales y extranjeros. Su gestión resguarda el margen operacional y previene quiebres críticos de abastecimiento.",
    dailyTasks: [
      "Elaborar cuadros comparativos de cotizaciones evaluando precio total, condiciones de pago, garantías técnicas, costos de flete y capacidad operativa de cada oferente.",
      "Negociar convenios marco, acuerdos de nivel de servicio y órdenes de compra programadas dentro de módulos de abastecimiento en sistemas ERP corporativos.",
      "Monitorear cumplimiento estricto de fechas comprometidas de entrega, reclamos por calidad y tiempos de reposición trabajando junto a bodega, planificación y finanzas.",
    ],
    salaryDrivers:
      "Los sueldos escalan con fuerza al administrar categorías técnicas de alto impacto en minería, energía, construcción o manufactura industrial, así como en compras internacionales con importaciones marítimas y aéreas. Saber negociar contratos de suministro complejos, manejar SAP módulo MM, inglés fluido de negocios, normativa aduanera e indicadores de ahorro genera una diferencia clara respecto a compras básicas.",
    cvExamples: [
      "Consolidé compras dispersas de insumos operativos en convenios anuales con proveedores homologados, mejorando condiciones de crédito y estabilidad de entrega.",
      "Implementé matriz de evaluación periódica de proveedores considerando cumplimiento de plazos, rechazos de calidad y capacidad de respuesta.",
    ],
    specificFaq: [
      {
        question: "¿Qué diferencia a un analista de compras de un comprador operativo?",
        answer:
          "El analista dedica mayor esfuerzo a estudiar categorías de gasto, licitar contratos anuales de suministro, homologar nuevos proveedores y capturar eficiencias estructurales, mientras el comprador operativo prioriza la emisión ágil y seguimiento diario de órdenes puntuales.",
      },
      {
        question: "¿Sirve conocer el portal Mercado Público para trabajar en abastecimiento?",
        answer:
          "Resulta fundamental si postulas a municipalidades, hospitales, universidades estatales o empresas proveedoras habituales del Estado; en el sector privado pesa mucho más el dominio de ERPs como SAP, comercio exterior y negociación directa.",
      },
    ],
  },

  "comprador": {
    overview:
      "Ejecuta el abastecimiento cotidiano de repuestos, materiales de obra, mercaderías o servicios puntuales requeridos por plantas productivas, faenas o sucursales comerciales. Cotiza ágilmente con proveedores calificados, emite órdenes de compra en el sistema y realiza seguimiento activo hasta confirmar recepción conforme en bodega. Mantiene la continuidad operativa diaria sin detenciones costosas por falta de insumos.",
    dailyTasks: [
      "Levantar cotizaciones rápidas frente a solicitudes internas urgentes comparando precios unitarios, disponibilidad inmediata de stock y condiciones de despacho a terreno.",
      "Generar órdenes de compra en el sistema ERP verificando códigos correctos de producto, centros de costo autorizados y aprobaciones presupuestarias vigentes.",
      "Realizar seguimiento telefónico y documental a despachos atrasados, solicitar notas de crédito por diferencias y visar facturas electrónicas para pago oportuno.",
    ],
    salaryDrivers:
      "Quienes adquieren suministros simples de oficina perciben rentas menores frente a compradores técnicos especializados en repuestos industriales, ferretería minera, insumos médicos clínicos o importación directa. El conocimiento técnico específico de materiales, agilidad resolutiva bajo presión operativa, manejo práctico de comercio exterior y dominio de ERP de abastecimiento elevan claramente el perfil hacia el tramo alto.",
    cvExamples: [
      "Atendí solicitudes urgentes de repuestos para mantenimiento de flota y planta, logrando entregas oportunas mediante red de proveedores alternativos.",
      "Regularicé diferencias entre órdenes de compra, guías de despacho y facturas de proveedores para agilizar el cierre contable mensual.",
    ],
    specificFaq: [
      {
        question: "¿Qué industrias demandan más compradores operativos en Chile?",
        answer:
          "Construcción e ingeniería, minería y empresas contratistas industriales, agroindustria exportadora, retail multitienda, clínicas privadas y operadores logísticos requieren continuamente compradores ágiles capaces de conseguir insumos técnicos con tiempos acotados.",
      },
      {
        question: "¿Qué herramientas digitales ayudan a destacar como comprador?",
        answer:
          "Excel intermedio para comparar listados extensos de ítems, módulos de compras dentro de sistemas ERP como SAP, Softland o Defontana, además de manejo fluido de portales de seguimiento logístico y documentos tributarios electrónicos.",
      },
    ],
  },

  "analista-de-inventario": {
    overview:
      "Controla la exactitud física y contable de las existencias almacenadas en centros de distribución, bodegas industriales o redes comerciales de sucursales. Investiga desviaciones entre stock físico contado y registro del sistema, define parámetros de reposición y detecta mercadería obsoleta o de lenta rotación. Su control protege capital inmovilizado y mejora la disponibilidad frente al cliente.",
    dailyTasks: [
      "Programar inventarios cíclicos diarios y conteos generales periódicos coordinando al equipo de bodega para conciliar diferencias operativas en sistemas ERP o WMS.",
      "Analizar causas raíz de mermas desconocidas, errores de recepción, devoluciones mal ingresadas o movimientos físicos sin respaldo documental dentro del sistema.",
      "Calcular niveles mínimos de seguridad, alertas tempranas de quiebre y riesgos de vencimiento próximo para líneas perecibles o de alta rotación.",
    ],
    salaryDrivers:
      "El sueldo mejora notablemente en centros de distribución automatizados, laboratorios farmacéuticos, retail multitienda y bodegas mineras donde un desajuste de inventario genera alto impacto financiero. Manejar sistemas WMS avanzados, consultas SQL o tableros en Power BI para modelar rotación ABC, experiencia auditando inventarios masivos y coordinación directa con planificación de demanda posicionan en mejores bandas.",
    cvExamples: [
      "Instalé calendario de conteos cíclicos por criticidad ABC en centro de distribución, elevando la confiabilidad entre stock físico y sistema.",
      "Identifiqué causas operativas de merma administrativa en devoluciones de sucursales, corrigiendo flujos de ingreso junto a jefatura de bodega.",
    ],
    specificFaq: [
      {
        question: "¿En qué se distingue el analista de inventario de un bodeguero?",
        answer:
          "El bodeguero ejecuta recepción física, ordenamiento en estanterías y despacho diario de pedidos; el analista audita los registros contables de stock, calcula indicadores de merma, cobertura y confiabilidad, y define reglas de conteo y reposición.",
      },
      {
        question: "¿Qué conceptos técnicos suelen preguntar en entrevistas de control de inventario?",
        answer:
          "Clasificación ABC de productos por valor o rotación, exactitud de registro de inventario, cálculo de días de cobertura, manejo estricto de lotes y vencimientos FEFO, y conciliación correcta de ajustes en WMS o ERP.",
      },
    ],
  },

  "ejecutivo-comercial": {
    overview:
      "Desarrolla relaciones comerciales sostenidas con empresas o clientes institucionales para ampliar cartera activa, renovar contratos vigentes y aumentar participación en cuentas estratégicas. Diagnostica necesidades operativas del cliente, elabora propuestas técnicas o económicas personalizadas y coordina la puesta en marcha junto a áreas internas. Combina prospección estratégica con fidelización rentable a mediano plazo.",
    dailyTasks: [
      "Prospectar empresas objetivo mediante análisis sectorial, agenda de reuniones consultivas presenciales o remotas y calificación disciplinada de oportunidades en herramientas CRM.",
      "Preparar cotizaciones a medida, presentaciones comerciales de valor y bases de propuestas negociando plazos contractuales, tarifas vigentes y niveles acordados de servicio.",
      "Hacer seguimiento postventa continuo a cuentas clave para verificar cumplimiento operativo, detectar requerimientos emergentes y concretar ventas cruzadas rentables.",
    ],
    salaryDrivers:
      "El paquete total combina sueldo base y esquema variable por cumplimiento de metas, creciendo fuerte en venta consultiva B2B de software empresarial, servicios financieros, logística integral, maquinaria industrial, energía o seguros corporativos. Tener red activa de tomadores de decisión, dominio de negociación compleja, CRM como Salesforce o HubSpot e inglés de negocios multiplica ingresos.",
    cvExamples: [
      "Abrí nuevas cuentas corporativas mediante prospección consultiva y seguimiento disciplinado en CRM, diversificando ingresos por segmento industrial.",
      "Renové contratos anuales de clientes estratégicos ampliando servicios contratados tras mesas periódicas de revisión de desempeño.",
    ],
    specificFaq: [
      {
        question: "¿Cuál es la diferencia entre ejecutivo comercial y ejecutivo de ventas?",
        answer:
          "En el mercado chileno el ejecutivo comercial suele enfocarse en venta consultiva B2B hacia empresas, desarrollo de cuentas corporativas y ciclos de negociación más largos, mientras el ejecutivo de ventas suele trabajar metas mensuales más transaccionales o masivas.",
      },
      {
        question: "¿Cómo presentar logros en un currículum comercial sin inflar números?",
        answer:
          "Describe con precisión el segmento de cliente atendido, la complejidad técnica o territorial del ciclo de venta, las herramientas CRM utilizadas y cómo superaste metas de apertura, retención o expansión de cuentas de manera verificable.",
      },
    ],
  },
  "ejecutivo-de-ventas": {
    overview:
      "Cierra operaciones comerciales mensuales atendiendo prospectos entrantes, carteras asignadas o visitas en terreno en rubros como telecomunicaciones, automotriz, inmobiliario, seguros o distribución mayorista. Presenta atributos concretos de productos o planes, resuelve objeciones habituales de precio y acompaña al comprador hasta la firma o emisión de factura. Sostiene directamente el flujo mensual de ingresos.",
    dailyTasks: [
      "Contactar prospectos generados por campañas digitales, referidos vigentes o rutas en terreno para calificar capacidad real de compra y agendar demostraciones efectivas.",
      "Cotizar alternativas comerciales comparativas, explicar condiciones de crédito o financiamiento automotriz e hipotecario y gestionar aprobación documental hasta concretar el cierre.",
      "Registrar cada avance diario del embudo comercial en plataformas CRM o planillas estructuradas asegurando metas semanales de contactos y cotizaciones efectivas.",
    ],
    salaryDrivers:
      "La compensación crece rápidamente cuando el componente variable premia volumen sostenido, ticket promedio o venta de servicios recurrentes de mayor margen como flotas automotrices, planes corporativos o maquinaria. Contar con movilización propia para recorridos en terreno, historial consistente de cumplimiento comercial, manejo básico de evaluación crediticia de clientes y disciplina constante en seguimiento elevan notablemente la renta líquida.",
    cvExamples: [
      "Superé metas mensuales de cierre en canal terreno combinando prospección estructurada por comunas y seguimiento sistemático de cotizaciones pendientes.",
      "Reduje caídas de operaciones en evaluación crediticia verificando antecedentes documentales del cliente antes de ingresar solicitudes.",
    ],
    specificFaq: [
      {
        question: "¿Conviene aceptar sueldos con base baja y alta comisión en ventas?",
        answer:
          "Depende de la claridad escrita del reglamento de comisiones, el umbral exigido de meta y la demanda efectiva del producto ofrecido. En Chile las comisiones devengadas diariamente generan derecho legal a semana corrida cuando integran la remuneración variable ordinaria.",
      },
      {
        question: "¿Qué buscan los jefes comerciales al entrevistar ejecutivos de ventas?",
        answer:
          "Evalúan tolerancia frente al rechazo cotidiano, escucha activa para diagnosticar la necesidad real antes de ofrecer descuentos apresurados, orden constante para actualizar embudos en CRM y ejemplos concretos de cierres difíciles resueltos.",
      },
    ],
  },

  "jefe-de-ventas": {
    overview:
      "Dirige equipos de vendedores o ejecutivos comerciales para cumplir objetivos mensuales de facturación, margen bruto y cobertura territorial o por canal. Traduce presupuestos gerenciales en metas individuales realistas, acompaña negociaciones complejas en terreno y corrige desvíos tempranos mediante entrenamiento comercial continuo. Convierte esfuerzos comerciales aislados en desempeño predecible y sostenible.",
    dailyTasks: [
      "Asignar metas por zona geográfica, canal de venta o línea de producto monitoreando tableros semanales de avance, tasa de conversión y mezcla de margen.",
      "Acompañar reuniones clave junto a clientes estratégicos, distribuidores mayoristas o cadenas retail para destrabar acuerdos comerciales de mayor volumen e impacto.",
      "Conducir reuniones breves de seguimiento con el equipo comercial, auditar embudos en CRM y retroalimentar técnicas prácticas de prospección y cierre.",
    ],
    salaryDrivers:
      "Los ingresos ascienden de manera marcada al pasar de jefaturas de sucursal o equipos locales hacia gerencias zonales, canales modernos de supermercados o ventas industriales B2B. Acreditar manejo de presupuesto comercial anual, diseño de esquemas de incentivos, analítica en Power BI, negociación con grandes cuentas retail e historial comprobado formando vendedores exitosos define el tramo alto.",
    cvExamples: [
      "Reorganicé territorios comerciales y metas por categoría junto al equipo, recuperando cobertura en comunas desatendidas sin aumentar dotación.",
      "Instauré revisiones semanales de embudo en CRM y acompañamiento en terreno, homogeneizando las tasas de cierre entre ejecutivos.",
    ],
    specificFaq: [
      {
        question: "¿Cómo se pasa de vendedor destacado a jefe de ventas?",
        answer:
          "No basta únicamente con vender bien a título individual: las empresas promueven a quienes apoyan a compañeros nuevos, comprenden métricas de margen y conversión, interpretan reportes comerciales y lideran sin competir por las comisiones de su equipo.",
      },
      {
        question: "¿Qué herramientas técnicas son imprescindibles hoy en jefaturas comerciales?",
        answer:
          "Además de liderazgo comercial en terreno, las gerencias exigen manejo fluido de CRM para auditar actividad real, análisis detallado de márgenes y descuentos en Excel o Power BI y conocimiento práctico de contratos comerciales.",
      },
    ],
  },

  "vendedor": {
    overview:
      "Atiende directamente al público en tiendas de retail, centros comerciales, ferreterías, farmacias o locales especializados asesorando sobre atributos técnicos, disponibilidad de stock y promociones vigentes. Orienta la elección según la necesidad concreta de quien compra, sugiere productos complementarios útiles y cuida la exhibición ordenada en sala. Representa la cara visible de la experiencia presencial.",
    dailyTasks: [
      "Recibir compradores en sala de ventas, identificar el uso práctico que darán al producto y explicar diferencias técnicas, garantías legales y medios disponibles de pago.",
      "Revisar disponibilidad de tallas, modelos o bodega interna mediante terminal portátil y gestionar traslados rápidos entre sucursales cuando faltan unidades específicas.",
      "Mantener ordenado el mesón de atención, actualizar flejes visibles de precios y apoyar inventarios preventivos o cambios de vitrina según campaña comercial.",
    ],
    salaryDrivers:
      "La remuneración mejora claramente en venta consultiva técnica como electrónica, óptica, deporte especializado, mejoramiento del hogar o perfumería de lujo donde existen comisiones individuales o bonos grupales atractivos. Contar con disponibilidad horaria para turnos rotativos de fin de semana, conocimiento profundo de fichas técnicas de producto y habilidad natural para venta cruzada eleva las comisiones mensuales.",
    cvExamples: [
      "Asesoré a clientes en tienda especializada recomendando soluciones completas de equipamiento, elevando el número de artículos por boleta emitida.",
      "Mantuve orden de exhibición y reposición oportuna en sección asignada durante temporadas de alta afluencia comercial.",
    ],
    specificFaq: [
      {
        question: "¿Qué distingue a un buen vendedor de mesón en el retail chileno?",
        answer:
          "Escuchar primero la necesidad del visitante antes de recitar ofertas, conocer con exactitud garantías y cambios bajo la Ley del Consumidor, consultar stock ágilmente y sostener trato cordial incluso durante horarios de mayor congestión.",
      },
      {
        question: "¿Cómo afecta la jornada de comercio en malls a la remuneración?",
        answer:
          "Los contratos en grandes tiendas suelen combinar jornada ordinaria distribuida con turnos de fin de semana y respeto de feriados irrenunciables legales, agregando bonos de cumplimiento de tienda o comisiones variables sobre ventas propias.",
      },
    ],
  },

  "cajero": {
    overview:
      "Registra cobros de mercaderías o servicios en puntos de venta de supermercados, multitiendas, farmacias, restaurantes o centros de pago manejando efectivo, tarjetas bancarias y documentos valorados. Verifica autenticidad de billetes en circulación, aplica convenios o descuentos vigentes y ejecuta cuadraturas exactas al finalizar cada turno. Resguarda el movimiento financiero diario en línea de caja.",
    dailyTasks: [
      "Escanear productos o servicios en sistema POS, procesar pagos con débito, crédito, transferencias o efectivo y entregar boleta o factura electrónica correspondiente.",
      "Validar billetes de alta denominación mediante luz ultravioleta o marcadores, aplicar convenios autorizados y tramitar anulaciones puntuales junto a supervisión.",
      "Ejecutar arqueo minucioso y cuadratura completa de caja al término del turno entregando fondos recaudados y comprobantes ordenados en tesorería.",
    ],
    salaryDrivers:
      "Quienes operan cajas simples en locales pequeños perciben ingresos base, mientras los puestos en grandes supermercados, peajes concesionados, casinos de juego autorizados, casas de cambio o tesorería de sucursales pagan mejor por volumen manejado y responsabilidad fiduciaria. Contar con curso de cajero bancario, historial sin descuadres reiterados y dominio de facturación electrónica mejora las opciones laborales.",
    cvExamples: [
      "Operé línea de caja de alto flujo en tienda de consumo masivo manteniendo cuadraturas exactas al cierre de cada turno.",
      "Atendí pagos mixtos, devoluciones autorizadas y emisión de facturas electrónicas cumpliendo protocolos internos de prevención de fraude.",
    ],
    specificFaq: [
      {
        question: "¿Qué revisan al contratar cajeros sin experiencia previa en tesorería?",
        answer:
          "Valoran rapidez y exactitud numérica, trato respetuoso bajo filas largas, referencias laborales verificables de confianza y cursos cortos de cajero comercial o bancario que capaciten en detección de billetes falsos y operación de terminales POS.",
      },
      {
        question: "¿Qué pasa legalmente si existe una diferencia al cuadrar la caja?",
        answer:
          "Cualquier descuento remuneracional por pérdida de caja está estrictamente regulado por el Código del Trabajo y no puede aplicarse arbitrariamente sin respaldo conforme a la normativa laboral vigente, aunque la exactitud sostenida define la permanencia.",
      },
    ],
  },

  "reponedor": {
    overview:
      "Abastece estanterías, góndolas y exhibidores en supermercados, farmacias o tiendas de conveniencia asegurando que cada artículo esté visible, limpio y con precio correcto exhibido. Controla rotación según fecha de vencimiento para evitar mermas en sala y reporta quiebres tempranos al encargado de pasillo. Su labor sostiene la disponibilidad inmediata frente al comprador final.",
    dailyTasks: [
      "Retirar mercadería desde trastienda, reponer góndolas respetando planogramas vigentes y ubicar adelante envases con vencimiento más próximo siguiendo criterio FIFO o FEFO.",
      "Verificar coincidencia exacta entre flejes de precio exhibidos en sala y códigos de barra, retirando productos dañados o próximos a caducar.",
      "Levantar alertas tempranas de quiebre de stock en sala y montar exhibiciones adicionales de marcas propias o campañas promocionales temporales.",
    ],
    salaryDrivers:
      "Los ingresos mejoran claramente al pasar de reposición parcial en un solo local hacia reponedores de ruta para marcas líderes de consumo masivo, bebidas o lácteos atendiendo múltiples salas. Contar con curso de manipulación segura de alimentos para perecibles, licencia para transpaleta eléctrica, disponibilidad de madrugada y movilidad ágil entre comunas eleva la compensación.",
    cvExamples: [
      "Ejecuté reposición diaria en pasillos de alta rotación aplicando control estricto de fechas de vencimiento para evitar merma por caducidad.",
      "Implementé exhibiciones promocionales siguiendo planogramas de marca en salas asignadas, reportando quiebres en línea mediante aplicación móvil.",
    ],
    specificFaq: [
      {
        question: "¿Qué diferencia hay entre reponedor de sala y reponedor externo de marca?",
        answer:
          "El reponedor de sala depende directamente del supermercado y atiende diversas categorías dentro del mismo local; el externo visita varios supermercados de una ruta asignada para cuidar exclusivamente las marcas y exhibiciones de un proveedor específico.",
      },
      {
        question: "¿Qué requisitos sanitarios suelen pedir en reposición de alimentos?",
        answer:
          "Exigen calzado de seguridad en zona de trastienda, vestimenta limpia reglamentaria, cuidado riguroso de cadena de frío para lácteos, carnes o congelados y respeto permanente de las normas de manipulación e higiene vigentes.",
      },
    ],
  },

  "ejecutivo-de-atencion-al-cliente": {
    overview:
      "Resuelve consultas operativas, reclamos, solicitudes de cambio, postventa o requerimientos de facturación mediante canales telefónicos, chat en línea, correo o plataformas de tickets. Escucha casos complejos con empatía genuina, consulta sistemas internos para entregar respuestas verificadas y escala incidencias técnicas cuando requieren segunda línea. Protege activamente la relación comercial entre clientes y empresa.",
    dailyTasks: [
      "Atender requerimientos entrantes en plataformas omnicanal registrando tipificación exacta del motivo de contacto, trazabilidad completa y plazos claros de respuesta.",
      "Gestionar notas de crédito, reprogramaciones de despacho a domicilio, bloqueos preventivos o cambios de plan conforme a políticas comerciales vigentes.",
      "Detectar fallas recurrentes reportadas por distintos usuarios y levantar alertas documentadas hacia áreas internas de logística, sistemas o cobranza.",
    ],
    salaryDrivers:
      "La diferencia salarial aparece entre campañas masivas de call center con guion rígido y mesas especializadas en banca, seguros, salud privada, software B2B o comercio electrónico corporativo. Manejar herramientas como Zendesk o Salesforce Service, resolver reclamos formales ante SERNAC o superintendencias sectoriales y dominar inglés conversacional o escrito eleva notoriamente el tramo de ingresos.",
    cvExamples: [
      "Resolví casos complejos de postventa en canal escrito y telefónico manteniendo documentación trazable y cumpliendo tiempos de respuesta comprometidos.",
      "Reduje reingresos de reclamos recurrentes entregando explicaciones claras sobre estados de despacho y notas de crédito.",
    ],
    specificFaq: [
      {
        question: "¿Cómo influye la modalidad presencial o teletrabajo en este cargo?",
        answer:
          "Tras la consolidación digital de mesas de ayuda, varias empresas tecnológicas, bancos y aseguradoras mantienen esquemas híbridos o remotos para canales escritos y telefónicos, solicitando conexión estable de fibra óptica y espacio de trabajo silencioso.",
      },
      {
        question: "¿Qué habilidades destacan más en postulaciones de servicio al cliente?",
        answer:
          "Redacción clara sin faltas ortográficas, agilidad para consultar múltiples sistemas simultáneamente, serenidad frente a usuarios molestos y dominio práctico de garantías y derechos contemplados en la Ley del Consumidor.",
      },
    ],
  },

  "supervisor-de-operaciones": {
    overview:
      "Coordina cuadrillas operativas en terreno, plantas productivas, centros logísticos o faenas de servicio para cumplir programas diarios de producción, calidad y seguridad laboral. Distribuye dotaciones por turno, destraba contingencias técnicas en tiempo real y controla indicadores de rendimiento por línea o equipo. Traduce metas gerenciales en ejecución operativa segura y continua.",
    dailyTasks: [
      "Planificar asignación diaria de trabajadores, equipos móviles y rutas operativas asegurando cobertura completa de turnos y cumplimiento de metas productivas.",
      "Inspeccionar condiciones reales de seguridad en terreno verificando uso correcto de elementos de protección personal y protocolos vigentes de prevención de riesgos.",
      "Elaborar reportes diarios detallados de productividad, detenciones mecánicas, horas extraordinarias y novedades operacionales relevantes para gerencia de operaciones.",
    ],
    salaryDrivers:
      "Los sueldos escalan con fuerza en minería, energía, manufactura continua, operación portuaria y grandes operadores logísticos con dotaciones amplias bajo turnos rotativos. Acreditar formación técnica industrial o ingeniería, dominio de mejora continua Lean, liderazgo constructivo con sindicatos, manejo práctico de normativa laboral y prevención de riesgos bajo la ley de accidentes del trabajo marca el techo.",
    cvExamples: [
      "Coordiné turnos operativos diarios en planta logística logrando continuidad de despachos y cumplimiento riguroso de charlas de seguridad.",
      "Implementé registros estandarizados de detenciones operativas que permitieron corregir cuellos de botella en líneas de armado.",
    ],
    specificFaq: [
      {
        question: "¿Qué exige la normativa chilena a quien supervisa equipos operativos?",
        answer:
          "Debe hacer cumplir el reglamento interno de orden, higiene y seguridad, verificar charlas obligatorias sobre riesgos laborales antes de faenas críticas, controlar descansos efectivos entre turnos y evitar jornadas fuera de límites legales.",
      },
      {
        question: "¿Cómo llegar a supervisor de operaciones desde cargos técnicos?",
        answer:
          "Quienes destacan en planta por orden documental, manejo sólido de indicadores diarios en Excel, calma resolutiva frente a incidentes de turno y capacidad para comunicar instrucciones claras suelen ser promovidos hacia supervisión.",
      },
    ],
  },

  "jefe-de-bodega": {
    overview:
      "Administra integralmente la operación física, documental y humana de un centro de almacenamiento o bodega, desde la recepción de proveedores hasta la preparación y despacho final. Lidera operarios y conductores internos, resguarda condiciones seguras en instalaciones y responde por la exactitud global del inventario. Evita quiebres de despacho, atrasos regionales y mermas costosas.",
    dailyTasks: [
      "Planificar andenes diarios de recepción, ubicaciones óptimas de almacenamiento y ventanas horarias de carga para despachos urbanos o hacia regiones.",
      "Supervisar cumplimiento estricto de normas de seguridad operando grúas horquilla, almacenamiento regulado de sustancias peligrosas si corresponde y despeje de pasillos.",
      "Controlar indicadores semanales de productividad de picking, reclamos de entrega, costos de horas extras y conciliación final de inventarios.",
    ],
    salaryDrivers:
      "La remuneración sube sustancialmente al pasar de bodegas pequeñas de insumos hacia centros de distribución multicliente, cadena de frío alimentaria, farmacéutica regulada por el ISP o abastecimiento minero. Experiencia comprobada administrando sistemas WMS, liderando equipos numerosos, optimizando distribución física de racks y coordinando flotas de transporte define claramente las bandas superiores del cargo.",
    cvExamples: [
      "Reorganicé zonificación de productos por rotación en bodega central, acortando recorridos de preparación de pedidos y mejorando puntualidad de salida.",
      "Lideré auditorías periódicas de inventario y control estricto de guías de despacho electrónicas, reduciendo diferencias en cierre mensual.",
    ],
    specificFaq: [
      {
        question: "¿Qué conocimientos legales y de seguridad debe manejar un jefe de bodega?",
        answer:
          "Normas legales sobre límite de carga manual humana, exigencia de licencias clase D vigentes para grúas horquilla, decretos sanitarios sobre almacenamiento de sustancias peligrosas y emisión correcta de guías de despacho electrónicas ante el SII.",
      },
      {
        question: "¿Qué diferencia a un jefe de bodega de un operador logístico experimentado?",
        answer:
          "El jefe responde integralmente por el presupuesto del recinto, gestión de turnos y asistencia del personal, prevención de accidentes laborales, exactitud contable de existencias y coordinación directa con áreas comerciales y abastecimiento.",
      },
    ],
  },

  "bodeguero": {
    overview:
      "Ejecuta recepción física de mercaderías, almacenamiento ordenado en estanterías, armado cuidadoso de pedidos y entrega de materiales dentro de bodegas comerciales, industriales o de obra. Coteja bultos físicos contra guías de despacho, etiqueta ubicaciones claras y resguarda la integridad material de los productos manipulados. Sostiene el orden físico para evitar despachos errados.",
    dailyTasks: [
      "Recibir cargas de proveedores revisando integridad de embalajes, cantidades físicas reales, códigos de producto y concordancia contra orden de compra o guía.",
      "Ubicar mercaderías en estanterías o pallets respetando categorías asignadas, capacidad máxima de carga y rotación por lote o fecha de ingreso.",
      "Armar pedidos internos o despachos hacia clientes empaquetando unidades frágiles, rotulando bultos y registrando movimientos diarios en sistema o planilla.",
    ],
    salaryDrivers:
      "Los ingresos mejoran al incorporarse a bodegas farmacéuticas, repuestos automotrices o mineros, plantas alimentarias con cámara de frío o centros equipados con terminales de radiofrecuencia. Contar con licencia clase D vigente para operar apiladores o grúa horquilla, manejo práctico de sistemas WMS o módulos básicos de SAP y experiencia con guías electrónicas marca la diferencia.",
    cvExamples: [
      "Verifiqué recepciones diarias contra guías de despacho y órdenes de compra, detectando faltantes antes de ingresar mercadería a estanterías.",
      "Preparé pedidos diarios de sucursales mediante terminal de radiofrecuencia manteniendo orden físico y rotulación clara de bultos.",
    ],
    specificFaq: [
      {
        question: "¿Es necesaria la licencia clase D para trabajar como bodeguero?",
        answer:
          "No resulta obligatoria en bodegas manuales pequeñas, pero obtener la licencia municipal clase D para grúa horquilla y apilador eléctrico abre acceso inmediato a centros de distribución industriales con mejores condiciones salariales y estabilidad.",
      },
      {
        question: "¿Qué buscan los empleadores en el currículum de un bodeguero?",
        answer:
          "Estabilidad comprobable en empleos anteriores, referencias directas de jefaturas, dominio de pistolas de radiofrecuencia o Excel básico, lectura clara de guías de despacho y hábito riguroso usando calzado y normas de seguridad.",
      },
    ],
  },

  "operador-logistico": {
    overview:
      "Realiza tareas integradas de movimiento interno de carga, armado de pedidos con radiofrecuencia, consolidación de rutas y embalaje en centros de distribución de alta rotación. Combina trabajo operativo ágil con uso permanente de lectores portátiles, sistemas WMS y equipos eléctricos de traslado interno para cumplir estrictas ventanas diarias de despacho hacia tiendas o domicilios.",
    dailyTasks: [
      "Ejecutar picking por voz o terminal portátil recorriendo pasillos de alta densidad para consolidar pedidos diarios de tiendas o comercio electrónico.",
      "Operar transpaletas eléctricas, apiladores o máquinas enfardadoras preparando pallets firmes, equilibrados y correctamente etiquetados según destino regional asignado.",
      "Clasificar devoluciones comerciales, procesar logística inversa y cargar furgones o camiones verificando manifiestos de ruta antes del cierre de andén.",
    ],
    salaryDrivers:
      "Las rentas superan el tramo básico en centros de distribución automatizados, operadores logísticos multinacionales, cámaras frigoríficas de congelados o turnos nocturnos con bonos de productividad y asistencia. Poseer licencia municipal clase D vigente, destreza operando maquinaria en altura como reach o trilaterales y trayectoria sin siniestros ni accidentes impulsa claramente el salario.",
    cvExamples: [
      "Ejecuté picking y consolidación de pedidos omnicanal con terminal de radiofrecuencia cumpliendo ventanas diarias de despacho sin errores de armado.",
      "Operé apilador eléctrico en pasillos de gran altura respetando demarcaciones peatonales y límites de carga en rack.",
    ],
    specificFaq: [
      {
        question: "¿En qué se distingue el operador logístico del bodeguero tradicional?",
        answer:
          "El operador logístico trabaja habitualmente en grandes centros de distribución con flujos continuos, metas diarias por líneas preparadas, uso permanente de radiofrecuencia o sistemas WMS y conducción frecuente de maquinaria eléctrica de traslado.",
      },
      {
        question: "¿Qué certificaciones ayudan a conseguir mejores turnos en logística?",
        answer:
          "Licencia municipal de conducir clase D al día, cursos prácticos certificados de operación segura de grúa horquilla y apilador en altura, sumado a experiencia demostrable trabajando con terminales portátiles y sistemas WMS.",
      },
    ],
  },

  "conductor": {
    overview:
      "Traslada pasajeros, mercaderías comerciales, insumos industriales o encomiendas entre comunas, faenas y regiones cumpliendo rutas asignadas y la Ley de Tránsito chilena. Realiza inspecciones preventivas del vehículo antes de iniciar jornada, resguarda la estiba de la carga o seguridad de pasajeros y rinde respaldos firmados de cada servicio ejecutado.",
    dailyTasks: [
      "Revisar niveles de fluidos, presión de neumáticos, documentación vigente del vehículo y estiba segura de la carga antes de salir a ruta.",
      "Cumplir itinerarios diarios de reparto o traslado corporativo respetando estrictamente límites de velocidad, descansos legales y protocolos de entrega contra firma.",
      "Registrar consumo de combustible, pasos por pórticos TAG, novedades mecánicas tempranas y rendiciones de guías de despacho al finalizar cada recorrido.",
    ],
    salaryDrivers:
      "Existe una gran brecha salarial según el tipo de vehículo y licencia profesional exigida: manejar automóviles o furgones con clase B paga menos que camiones rígidos con clase A4, tractocamiones articulados con clase A5 o buses de pasajeros con clase A2 y A3. Trabajar en minería, transporte de cargas peligrosas o rutas interurbanas extensas eleva fuertemente los ingresos.",
    cvExamples: [
      "Cubrí rutas diarias de reparto urbano y regional entregando mercadería contra guía firmada sin siniestros ni multas asociadas.",
      "Mantuve bitácora preventiva de mantenciones, kilometraje y rendición ordenada de TAG y combustible para flota asignada.",
    ],
    specificFaq: [
      {
        question: "¿Qué licencias profesionales existen en Chile y cuáles pagan mejor?",
        answer:
          "Las licencias profesionales clase A habilitan vehículos de transporte de pasajeros en categorías A1, A2 y A3, y transporte de carga pesada en categorías A4 para camiones simples y A5 para tractocamiones articulados. Las clases A5 y A3 mineras alcanzan mejores rentas.",
      },
      {
        question: "¿Qué documentos piden siempre al postular a un puesto de conductor?",
        answer:
          "Licencia vigente acorde al tonelaje o pasajeros, hoja de vida del conductor emitida por el Registro Civil sin infracciones gravísimas recientes, exámenes psicosensométricos vigentes y, en faenas industriales, cursos de manejo defensivo.",
      },
    ],
  },

  "guardia-de-seguridad": {
    overview:
      "Resguarda instalaciones comerciales, edificios corporativos, condominios residenciales, bodegas logísticas o recintos industriales previniendo intrusiones, hurtos y situaciones de riesgo. Controla accesos peatonales y vehiculares, efectúa rondas preventivas periódicas y activa protocolos coordinados de emergencia junto a supervisores o policías cuando ocurre cualquier evento anómalo en turno.",
    dailyTasks: [
      "Controlar ingreso y salida de trabajadores, visitas externas y vehículos verificando credenciales vigentes, guías de carga y registro completo en libro de novedades.",
      "Efectuar rondas preventivas programadas por perímetros, accesos secundarios y estacionamientos revisando cerraduras, cercos, iluminación operativa y cámaras de circuito cerrado.",
      "Reportar oportunamente anomalías, amagos de incendio o incidentes en consola de monitoreo aplicando procedimientos establecidos de evacuación y resguardo físico.",
    ],
    salaryDrivers:
      "El paso indispensable hacia mejores remuneraciones comienza por mantener vigente la credencial OS10 otorgada por Carabineros de Chile, requisito legal para ejercer formalmente en empresas reguladas. La renta sube en recintos mineros, terminales portuarios, entidades bancarias, centrales de monitoreo CCTV o conserjerías corporativas exigentes, especialmente bajo turnos nocturnos o sistemas rotativos de jornada.",
    cvExamples: [
      "Resguardé control de acceso vehicular y peatonal en centro logístico con registro estricto en libro de novedades y revisión de sellos.",
      "Operé consola de monitoreo de cámaras y alarmas perimetrales coordinando respuesta inmediata con supervisión ante eventos fuera de horario.",
    ],
    specificFaq: [
      {
        question: "¿Es obligatorio contar con curso OS10 para trabajar como guardia en Chile?",
        answer:
          "Sí es obligatorio. La normativa chilena de seguridad privada exige capacitación aprobada y credencial vigente emitida por la autoridad fiscalizadora OS10 de Carabineros de Chile, además de certificado de antecedentes sin inhabilidades legales.",
      },
      {
        question: "¿Qué diferencia a un guardia de tienda retail de un guardia de instalación industrial?",
        answer:
          "En tiendas retail el foco principal está en prevención de hurtos, trato frecuente con público y apoyo ante emergencias en sala; en industria o logística prima el control estricto de accesos, sellos de carga, rondas nocturnas y monitoreo CCTV.",
      },
    ],
  },

  "auxiliar-de-aseo": {
    overview:
      "Mantiene condiciones higiénicas, sanitarias y de buena presentación en oficinas corporativas, establecimientos educacionales, clínicas, plantas industriales, hoteles o centros comerciales. Aplica procedimientos diferenciados de limpieza y desinfección según superficie tratada, repone insumos sanitarios en baños y segrega residuos cumpliendo protocolos vigentes de higiene y seguridad laboral.",
    dailyTasks: [
      "Limpiar y desinfectar estaciones de trabajo, salas de reuniones, pasillos comunes, ventanales y servicios higiénicos empleando insumos químicos diluidos según ficha técnica.",
      "Retirar basura común y residuos reciclables desde puntos internos hacia acopios centrales respetando rutas establecidas y elementos reglamentarios de protección personal.",
      "Reponer jabón líquido, papel absorbente y alcohol gel en dispensadores reportando filtraciones, fallas de grifería o quiebres tempranos de stock.",
    ],
    salaryDrivers:
      "Aunque constituye un oficio de entrada masivo, los ingresos crecen al especializarse en aseo clínico hospitalario bajo protocolos sanitarios rigurosos, higienización industrial en plantas procesadoras de alimentos, limpieza en altura o manejo certificado de máquinas abrillantadoras e hidrolavadoras. Turnos nocturnos o faenas industriales con traslado y alimentación también mejoran el ingreso disponible.",
    cvExamples: [
      "Ejecuté protocolos diarios de higienización en edificio de oficinas manteniendo reposición continua de insumos y orden en zonas comunes.",
      "Apliqué procedimientos diferenciados de desinfección y separación de residuos en recinto de salud cumpliendo normativa sanitaria interna.",
    ],
    specificFaq: [
      {
        question: "¿Qué diferencia al aseo clínico o industrial del aseo tradicional de oficinas?",
        answer:
          "En clínicas y plantas alimentarias se exigen códigos estrictos de colores en paños y mopas para impedir contaminación cruzada, dosificación exacta de desinfectantes autorizados sanitariamente y manejo diferenciado de residuos especiales.",
      },
      {
        question: "¿Qué valoran más las empresas al contratar personal de aseo?",
        answer:
          "Puntualidad constante en la apertura de turnos, cuidado responsable con productos químicos sobre superficies delicadas, discreción absoluta en oficinas que manejan documentación reservada y referencias laborales positivas de empleos previos.",
      },
    ],
  },

  "digitador": {
    overview:
      "Transfiere e ingresa altos volúmenes de información desde formularios en papel, documentos escaneados o archivos heterogéneos hacia sistemas informáticos, planillas de control o bases institucionales. Revisa consistencia básica de campos críticos como RUT, fechas o códigos internos antes de grabar registros, previniendo errores posteriores en cobranza, despacho o trámites administrativos.",
    dailyTasks: [
      "Transcribir antecedentes desde formularios operativos, guías, fichas clínicas o encuestas hacia plataformas internas sosteniendo ritmo constante y mínima tasa de error.",
      "Validar formato correcto de RUT, direcciones comunales, códigos de inventario y montos cruzando campos obligatorios antes de cerrar lotes diarios.",
      "Emitir reportes breves de avance diario informando documentos ilegibles, incompletos o rechazados para gestionar oportunamente su regularización documental.",
    ],
    salaryDrivers:
      "Las labores mecánicas simples de transcripción están cada vez más acotadas a campañas temporales, por lo que el sueldo mejora al combinar digitación veloz con validación contable, facturación electrónica, trámites aduaneros, ficha clínica o manejo avanzado de Excel con fórmulas y macros. Trabajar en organismos públicos, banca, agencias de aduana o laboratorios clínicos remunera mejor.",
    cvExamples: [
      "Procesé lotes diarios de documentos operativos validando dígitos verificadores y códigos internos antes de cargar archivos en plataforma.",
      "Detecté inconsistencias recurrentes en formularios recibidos desde sucursales y propuse validaciones simples en Excel para reducir rechazos.",
    ],
    specificFaq: [
      {
        question: "¿Sigue habiendo demanda de digitadores frente a la automatización?",
        answer:
          "Sigue existiendo demanda en digitalización de archivos históricos, salud, logística, comercio exterior y servicios públicos, aunque actualmente las organizaciones prefieren perfiles capaces también de depurar tablas en Excel y detectar inconsistencias de origen.",
      },
      {
        question: "¿Cómo prepararse para rendir bien en pruebas de digitación?",
        answer:
          "Practicar escritura fluida al tacto sin mirar el teclado, dominar atajos esenciales de Excel para moverse rápido entre celdas y entrenarse en revisar dígitos verificadores de RUT y fechas sin perder exactitud.",
      },
    ],
  },

  "tecnico-en-enfermeria": {
    overview:
      "Colabora estrechamente con enfermeras y médicos en la atención clínica directa de pacientes hospitalizados, ambulatorios o en centros de atención primaria municipal. Controla signos vitales periódicos, asiste en higiene, confort y alimentación segura, prepara material estéril y apoya procedimientos médicos cumpliendo estrictamente protocolos vigentes de seguridad asistencial.",
    dailyTasks: [
      "Tomar y registrar signos vitales, peso, talla y controles capilares de glicemia informando oportunamente cualquier alteración clínica relevante al equipo de enfermería.",
      "Asistir al paciente hospitalizado en aseo en cama, movilización ergonómica segura, cambios frecuentes de posición y preparación previa hacia exámenes o pabellón.",
      "Preparar carros clínicos de curación, recolectar muestras biológicas según indicación profesional y mantener ordenado el stock diario de insumos en la unidad.",
    ],
    salaryDrivers:
      "Los ingresos cambian notoriamente entre consultas ambulatorias diurnas y unidades críticas como paciente crítico, urgencias, pabellón quirúrgico, hemodiálisis o neonatología bajo cuarto turno. Contar con inscripción vigente en el Registro de Prestadores de la Superintendencia de Salud, cursos de reanimación básica, capacitación en prevención de IAAS y experiencia en clínicas privadas acreditadas eleva las oportunidades.",
    cvExamples: [
      "Apoyé atención integral de pacientes hospitalizados en cuarto turno registrando signos vitales oportunos y asistiendo en procedimientos de enfermería.",
      "Gestioné reposición diaria de carros clínicos y verificación de fechas de vencimiento de insumos en servicio ambulatorio.",
    ],
    specificFaq: [
      {
        question: "¿Es obligatorio estar inscrito en la Superintendencia de Salud como TENS?",
        answer:
          "Sí resulta obligatorio. Todo Técnico en Enfermería de Nivel Superior titulado debe figurar activo en el Registro Nacional de Prestadores Individuales de la Superintendencia de Salud para ejercer legalmente en establecimientos públicos y privados del país.",
      },
      {
        question: "¿Qué áreas ofrecen mejores perspectivas laborales para un TENS en Chile?",
        answer:
          "Pabellón quirúrgico, unidades de hemodiálisis, cuidados intensivos, esterilización clínica, vacunatorios y hospitalización domiciliaria especializada presentan demanda sostenida y mejor compensación económica que box ambulatorios básicos.",
      },
    ],
  },

  "desarrollador-de-software": {
    overview:
      "Diseña, programa, prueba y mantiene aplicaciones web, plataformas móviles, integraciones API y servicios backend que sostienen productos digitales o procesos internos en organizaciones chilenas. Convierte requerimientos de negocio en código limpio y mantenible, automatiza despliegues seguros y resuelve incidentes críticos en producción. Impulsa directamente la capacidad tecnológica de la organización.",
    dailyTasks: [
      "Escribir código modular en lenguajes modernos como TypeScript, Python, Java o Go implementando reglas de negocio, APIs seguras y consultas optimizadas.",
      "Revisar código de compañeros mediante pull requests, redactar pruebas automatizadas unitarias o de integración y corregir defectos detectados en ambientes productivos.",
      "Colaborar cotidianamente con equipos de producto, diseño UX y datos para estimar entregas en ciclos ágiles y documentar decisiones de arquitectura.",
    ],
    salaryDrivers:
      "La banda salarial varía ampliamente entre desarrollo web inicial en agencias locales e ingeniería de software sénior en fintech, banca digital, comercio electrónico regional o compañías estadounidenses contratando remoto desde Chile. Dominar arquitectura en nube AWS o GCP, bases relacionales, seguridad aplicativa, pruebas automatizadas e inglés fluido conduce hacia el tramo superior.",
    cvExamples: [
      "Desarrollé integraciones REST y flujos de pago locales con pruebas automatizadas, estabilizando despliegues continuos en ambiente productivo.",
      "Optimicé consultas SQL lentas en módulo de reportería interna, mejorando tiempos de respuesta para usuarios operativos.",
    ],
    specificFaq: [
      {
        question: "¿Qué pesa más en procesos de selección TI: el título o los proyectos reales?",
        answer:
          "En empresas chilenas tradicionales el título universitario sigue abriendo puertas iniciales, pero al avanzar hacia puestos intermedios o sénior el filtro determinante son las entrevistas técnicas en vivo, la arquitectura explicada y la calidad del código demostrado.",
      },
      {
        question: "¿Cuánto influye el inglés en los sueldos de programación en Chile?",
        answer:
          "Influye muchísimo en la proyección salarial: dominar inglés técnico conversacional abre acceso directo a equipos internacionales y compañías tecnológicas extranjeras con bandas salariales considerablemente superiores al promedio del mercado local.",
      },
    ],
  },

  "soporte-informatico": {
    overview:
      "Mantiene operativos computadores, impresoras multifuncionales, cuentas corporativas, redes locales y suites ofimáticas usadas diariamente por trabajadores de empresas, colegios u organismos públicos. Diagnostica fallas de hardware o software en mesa de ayuda y en terreno, prepara equipos nuevos y aplica medidas esenciales de ciberseguridad. Evita detenciones laborales causadas por fallas tecnológicas.",
    dailyTasks: [
      "Resolver tickets de primer y segundo nivel por correo, teléfono o asistencia remota restaurando accesos bloqueados, licencias corporativas y conectividad VPN.",
      "Formatear, encriptar y configurar notebooks corporativos con perfiles de usuario, antivirus centralizado y respaldos migrados para nuevos colaboradores.",
      "Diagnosticar caídas de puntos de red, switches de piso o periféricos compartidos documentando soluciones frecuentes en base interna de conocimiento.",
    ],
    salaryDrivers:
      "El progreso salarial ocurre al salir de mesa de ayuda nivel uno para administrar infraestructura corporativa en la nube, directorios activos de identidad, redes Cisco o Fortinet, servidores Linux o Windows Server y políticas de seguridad informática. Certificaciones reconocidas como CompTIA, ITIL o administración cloud junto con inglés técnico abren paso hacia administración de sistemas.",
    cvExamples: [
      "Atendí tickets diarios de mesa de ayuda corporativa estandarizando guías de autoayuda y agilizando el alta tecnológica de nuevos colaboradores.",
      "Administré inventario físico de notebooks, licencias y garantías con proveedores locales, manteniendo trazabilidad completa de asignaciones.",
    ],
    specificFaq: [
      {
        question: "¿Cómo evolucionar desde soporte técnico hacia roles mejor pagados en TI?",
        answer:
          "El camino más sólido consiste en especializarse en administración de redes y ciberseguridad, automatización operativa mediante scripts PowerShell o Bash, o gestión de infraestructura cloud mientras acumulas experiencia resolviendo incidentes reales.",
      },
      {
        question: "¿Qué conocimientos piden casi siempre en avisos de soporte TI en Chile?",
        answer:
          "Manejo fluido de Windows corporativo, Active Directory o Entra ID, suites de correo y colaboración en la nube, diagnóstico básico de redes TCP/IP, herramientas remotas de soporte y paciencia didáctica con usuarios no técnicos.",
      },
    ],
  },

  "procurador-juridico": {
    overview:
      "Acompaña la tramitación cotidiana de causas judiciales y gestiones administrativas ante tribunales ordinarios, notarías, conservadores de bienes raíces y servicios públicos por encargo de abogados litigantes o fiscalías. Vigila plazos procesales diarios en la Oficina Judicial Virtual, redacta escritos simples de trámite y coordina diligencias en terreno con receptores judiciales.",
    dailyTasks: [
      "Revisar diariamente el estado diario electrónico en el portal del Poder Judicial para alertar resoluciones nuevas, citaciones a audiencias o vencimientos procesales.",
      "Ingresar escritos simples, exhortos y delegaciones de poder en Oficina Judicial Virtual además de encargar notificaciones o embargos a receptores judiciales.",
      "Tramitar inscripciones en Conservador de Bienes Raíces, legalizaciones notariales, certificados en Registro Civil y copias autorizadas de expedientes judiciales.",
    ],
    salaryDrivers:
      "Mientras estudiantes practicantes suelen percibir asignaciones modestas en oficinas pequeñas, los procuradores titulares o técnicos jurídicos con experiencia sólida en cobranza judicial masiva, estudios corporativos grandes o fiscalías bancarias alcanzan mejores ingresos. Dominar procedimientos civiles y laborales, sistemas de gestión de causas e inglés jurídico en estudios internacionales eleva la remuneración.",
    cvExamples: [
      "Controlé cartera activa de causas civiles y laborales mediante revisión diaria de Oficina Judicial Virtual, evitando vencimientos de plazos fatales.",
      "Coordiné diligencias ante notarías, conservadores y receptores judiciales manteniendo carpetas digitales ordenadas para alegatos y audiencias.",
    ],
    specificFaq: [
      {
        question: "¿Quiénes pueden trabajar como procuradores jurídicos en Chile?",
        answer:
          "Principalmente estudiantes de derecho habilitados con ius postulandi vigente o egresados de la carrera, además de técnicos jurídicos titulados en institutos profesionales para gestiones administrativas, notariales y de seguimiento fuera de comparecencias reservadas.",
      },
      {
        question: "¿Qué competencias distinguen a un procurador muy valorado por estudios jurídicos?",
        answer:
          "Rigurosidad obsesiva con plazos fatales procesales, dominio impecable de Oficina Judicial Virtual, redacción limpia de escritos de mero trámite y autonomía para destrabar gestiones presenciales en conservadores o tribunales.",
      },
    ],
  },

  "jefe-de-servicio-clinico": {
    overview:
      "Dirige la operación asistencial, administrativa y de calidad dentro de unidades médicas, servicios de enfermería, centros ambulatorios o clínicas privadas en Chile. Planifica cobertura continua de turnos médicos y paramédicos, supervisa estándares exigidos para acreditación sanitaria de prestadores institucionales y administra presupuestos clínicos de insumos, fármacos y equipamiento.",
    dailyTasks: [
      "Programar dotaciones médicas, de enfermería y TENS asegurando continuidad asistencial permanente, cobertura oportuna de ausencias y cumplimiento de metas sanitarias.",
      "Liderar preparación de auditorías de acreditación ante la Superintendencia de Salud revisando protocolos clínicos, eventos adversos e indicadores exigidos de calidad.",
      "Controlar consumo de fármacos e insumos clínicos críticos junto a farmacia y abastecimiento manteniendo equilibrio responsable entre seguridad asistencial y presupuesto.",
    ],
    salaryDrivers:
      "Los cargos directivos clínicos reciben remuneraciones superiores al combinar trayectoria asistencial consolidada con formación formal en gestión en salud, administración hospitalaria o control de gestión. Liderar unidades complejas como pabellones quirúrgicos, urgencias o redes ambulatorias privadas, gestionar listas de espera o garantías GES y dominar indicadores en Power BI impulsa el tramo alto.",
    cvExamples: [
      "Reorganicé programación de pabellones y turnos clínicos de enfermería mejorando continuidad operativa y cumplimiento de protocolos de acreditación sanitaria.",
      "Implementé tablero mensual de eventos adversos, ocupación de camas y gasto en insumos para reuniones clínicas con dirección médica.",
    ],
    specificFaq: [
      {
        question: "¿Qué profesión suele ocupar jefaturas o coordinaciones de servicios clínicos?",
        answer:
          "En Chile estos cargos directivos los ejercen principalmente médicos y enfermeras universitarias con trayectoria clínica previa y diplomados o magíster en gestión de instituciones de salud, según el enfoque médico o de gestión del cuidado.",
      },
      {
        question: "¿Qué exige la acreditación en salud que supervisan estas jefaturas?",
        answer:
          "Exige trazabilidad documental estricta de protocolos de seguridad del paciente, identificación inequívoca, prevención de infecciones asociadas a la atención, mantenimiento preventivo de equipos críticos, fichas clínicas completas y capacitación vigente del personal.",
      },
    ],
  },

  "asistente-de-cuidado-clinico": {
    overview:
      "Brinda apoyo cercano en actividades esenciales de la vida diaria y acompañamiento continuo a personas hospitalizadas, adultos mayores o pacientes con movilidad reducida en establecimientos sanitarios o residencias asistidas. Colabora en higiene personal, alimentación asistida, traslado seguro y observación atenta del confort diario bajo supervisión directa del equipo clínico de turno.",
    dailyTasks: [
      "Asistir a pacientes o residentes en baño, vestuario, cambios posturales periódicos y uso de ayudas técnicas cuidando su dignidad y previniendo caídas.",
      "Apoyar la alimentación asistida siguiendo indicaciones nutricionales establecidas y mantener ordenado, ventilado e higiénico el entorno inmediato de la habitación.",
      "Acompañar traslados internos en silla de ruedas o camilla y avisar de inmediato a enfermería o TENS ante molestias o cambios observados.",
    ],
    salaryDrivers:
      "Las condiciones laborales mejoran al pasar de residencias pequeñas hacia clínicas privadas, establecimientos de larga estadía certificados bajo supervisión de SENAMA o turnos nocturnos con contrato indefinido. Contar con capacitación formal en cuidado de personas mayores o primeros auxilios, experiencia práctica con demencias o pacientes postrados y referencias verificables eleva la empleabilidad.",
    cvExamples: [
      "Acompañé el cuidado diario de residentes con movilidad reducida ejecutando movilizaciones seguras, apoyo en alimentación y observación atenta de bienestar.",
      "Colaboré con el equipo técnico de turno manteniendo rutinas higiénicas ordenadas y comunicación cálida con familiares visitantes.",
    ],
    specificFaq: [
      {
        question: "¿En qué se diferencia un asistente de cuidado de un TENS?",
        answer:
          "El TENS es un técnico de nivel superior inscrito en la Superintendencia de Salud habilitado para procedimientos clínicos como toma de signos vitales o apoyo terapéutico; el asistente se enfoca en confort, compañía, higiene y movilidad sin ejecutar actos clínicos invasivos.",
      },
      {
        question: "¿Qué formación ayuda a encontrar mejores empleos cuidando pacientes en instituciones?",
        answer:
          "Cursos acreditados de cuidado integral de adultos mayores, movilización segura de personas dependientes, primeros auxilios y soporte básico, además de cursar estudios técnicos en enfermería si buscas proyectar tu carrera clínica.",
      },
    ],
  },
}

export function getCargoProfile(slug: string): CargoProfileContent | undefined {
  return CARGO_PROFILES[slug]
}
