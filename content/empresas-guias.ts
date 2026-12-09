import parametros from "@/data/official/parametros-laborales.json"

export interface EmployerGuide {
  slug: string
  title: string
  h1: string
  description: string
  authorSlug: string
  datePublished: string
  dateModified: string
  sections: Array<{
    heading: string
    paragraphs: string[]
  }>
  links: Array<{ href: string; label: string }>
}

const immClp = new Intl.NumberFormat("es-CL", {
  style: "currency",
  currency: "CLP",
  maximumFractionDigits: 0,
}).format(parametros.ingresoMinimoMensualClp)

export const EMPRESA_GUIAS: EmployerGuide[] = [
  {
    slug: "como-publicar-una-oferta-de-trabajo",
    title: "Cómo publicar una oferta de trabajo en Chile · MiApoyo",
    h1: "Cómo publicar una oferta de trabajo en Chile paso a paso",
    description:
      "Guía práctica para publicar vacantes reales en Chile sin costo: requisitos, verificación de empresa, publicación directa, Excel o ATS.",
    authorSlug: "manuel-oliva-plaza",
    datePublished: "2026-12-08",
    dateModified: "2026-12-08",
    sections: [
      {
        heading: "1. Reúne los datos mínimos del cargo antes de publicar",
        paragraphs: [
          "Define un título claro sin siglas internas ni promesas irreales, indica la comuna y modalidad (presencial, híbrido o remoto), la jornada laboral y el tipo de contrato.",
          "Evita incluir correos personales gratuitos o teléfonos particulares en la descripción: usa un canal de postulación corporativo HTTPS o recibe las postulaciones dentro del panel de empresas.",
        ],
      },
      {
        heading: "2. Elige cómo publicar: formulario directo, Excel/CSV o ATS",
        paragraphs: [
          "Para una o pocas vacantes, publica directamente desde /empresas/publicar con validación de RUT chileno (módulo 11) o correo corporativo.",
          "Si gestionas múltiples cargos, puedes subir una planilla Excel (.xlsx) o CSV desde /empresas/panel, o conectar tu ATS (Greenhouse, Lever, Ashby, Workable, SmartRecruiters, Teamtailor, BambooHR o Buk).",
        ],
      },
      {
        heading: "3. Mantén el aviso actualizado durante 30 días",
        paragraphs: [
          "Una vez cubierto el cargo, cierra el aviso desde tu panel para no recibir postulaciones innecesarias ni perder confianza frente a las personas candidatas.",
        ],
      },
    ],
    links: [
      { href: "/empresas/publicar", label: "Publicar ofertas de empleo gratis" },
      { href: "/empresas/precios", label: "Comparativa de costos en Chile" },
      { href: "/empresas/conectar", label: "Conectar mi ATS" },
    ],
  },
  {
    slug: "como-redactar-un-aviso-de-trabajo",
    title: "Cómo redactar un aviso de trabajo en Chile · MiApoyo",
    h1: "Cómo redactar un aviso de trabajo claro y conforme a la ley chilena",
    description:
      "Estructura recomendada, transparencia de renta líquida o bruta y parámetros laborales vigentes en Chile para redactar avisos efectivos.",
    authorSlug: "manuel-oliva-plaza",
    datePublished: "2026-12-08",
    dateModified: parametros.revisadoEl,
    sections: [
      {
        heading: "Estructura clara en cuatro bloques",
        paragraphs: [
          "Comienza con un resumen breve del objetivo del cargo y su equipo, sigue con 4 a 6 responsabilidades concretas, separa requisitos excluyentes de deseables y cierra con modalidad, comuna y condiciones.",
          "Los avisos sin funciones concretas o con listas interminables de requisitos suelen recibir menos postulaciones pertinentes.",
        ],
      },
      {
        heading: "Renta y jornada según parámetros vigentes",
        paragraphs: [
          `De acuerdo con los parámetros laborales revisados el ${parametros.revisadoEl}, el ingreso mínimo mensual en Chile es de ${immClp} para trabajadores de 18 a 65 años. Ninguna oferta de jornada completa debe ofrecer menos que ese piso legal.`,
          "Publicar un rango salarial explícito (indicando si es líquido o bruto) reduce deserciones en entrevistas y mejora la calidad de las postulaciones.",
        ],
      },
      {
        heading: "Qué evitar en cualquier aviso",
        paragraphs: [
          "Nunca exijas pagos, compra de kits ni claves personales, evita requisitos discriminatorios conforme al Código del Trabajo y no publiques RUTs de personas naturales en el texto.",
        ],
      },
    ],
    links: [
      { href: "/sueldos", label: "Consultar sueldos de referencia INE" },
      { href: "/herramientas/calculadora-costo-empleador", label: "Calcular costo total empleador" },
      { href: "/empresas/publicar", label: "Publicar aviso ahora" },
    ],
  },
  {
    slug: "como-reclutar-personal",
    title: "Cómo reclutar personal en Chile: guía práctica · MiApoyo",
    h1: "Cómo reclutar personal en Chile: canales, costos y presupuesto",
    description:
      "Si buscas personal para tu empresa, revisa cómo combinar publicación gratuita, costo real del empleador y referencia salarial oficial.",
    authorSlug: "manuel-oliva-plaza",
    datePublished: "2026-12-08",
    dateModified: parametros.revisadoEl,
    sections: [
      {
        heading: "Cuando se necesita personal: define perfil y presupuesto real",
        paragraphs: [
          "Antes de abrir una búsqueda, estima no solo el sueldo líquido ofrecido sino también las cotizaciones legales a cargo de la empresa (SIS, mutual y aporte de cesantía).",
          "Puedes usar la calculadora de costo empleador de MiApoyo y revisar la mediana salarial oficial del INE para validar si tu renta es competitiva en tu región.",
        ],
      },
      {
        heading: "Canales gratuitos y pagados en Chile",
        paragraphs: [
          "Cuando buscas personal con presupuesto acotado, conviene empezar por canales gratuitos sin límite de postulaciones visibles como MiApoyo.cl y la Bolsa Nacional de Empleo (BNE).",
          "Si evalúas portales comerciales (Laborum, Computrabajo, Trabajando.com o Chiletrabajos), revisa primero sus topes de currículums visibles y planes corporativos en nuestra tabla comparativa.",
        ],
      },
      {
        heading: "Seguimiento ordenado de postulantes",
        paragraphs: [
          "Centraliza tus vacantes en un panel único, responde en plazos razonables y utiliza búsqueda proactiva de talento anónimo solo cuando necesites complementar postulaciones entrantes.",
        ],
      },
    ],
    links: [
      { href: "/herramientas/calculadora-costo-empleador", label: "Calculadora de costo empleador" },
      { href: "/sueldos", label: "Sueldos por cargo y región" },
      { href: "/empresas/portales-de-empleo-chile", label: "Portales de empleo para empresas" },
    ],
  },
]

export function getEmpresaGuia(slug: string): EmployerGuide | undefined {
  return EMPRESA_GUIAS.find((g) => g.slug === slug)
}
