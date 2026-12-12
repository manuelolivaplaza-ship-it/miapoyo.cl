import type { PanelApplication, PanelData, PanelOffer } from "./model"

/*
  Datos ficticios para ver el panel en desarrollo sin base de datos (/empresas/panel?demo=1).
  La página solo activa este modo fuera de producción; ningún cambio se guarda.
*/

function isoDaysFromNow(days: number) {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)
}

function isoHoursAgo(hours: number) {
  return new Date(Date.now() - hours * 3_600_000).toISOString()
}

const EMPLOYER_ID = "demo-employer"

function offer(partial: Partial<PanelOffer> & Pick<PanelOffer, "id" | "title">): PanelOffer {
  return {
    company: "Andes Logística SpA",
    comuna: "Pudahuel",
    region_slug: "metropolitana",
    modality: "presencial",
    schedule: "completa",
    contract: "indefinido",
    salary: null,
    show_salary: true,
    apply_mode: "internal",
    url: null,
    description:
      "Buscamos una persona para sumarse a nuestro centro de distribución. Funciones: coordinar despachos, controlar inventario y apoyar al equipo de bodega. Requisitos: experiencia de un año en logística, manejo de Excel intermedio. Ofrecemos contrato indefinido, seguro complementario y casino.",
    skills: ["Excel", "Inventario", "Despachos"],
    availability: "active",
    workflow_status: "published",
    moderation_status: "approved",
    moderation_reason: null,
    date_posted: isoDaysFromNow(-12),
    valid_through: isoDaysFromNow(18),
    renewal_count: 0,
    employer_id: EMPLOYER_ID,
    views: 0,
    apply_clicks: 0,
    direct_applications_count: 0,
    ...partial,
  }
}

const offers: PanelOffer[] = [
  offer({
    id: "demo-1",
    title: "Analista de logística",
    salary: { min: 1_100_000, max: 1_350_000, basis: "liquido" },
    views: 1284,
    apply_clicks: 96,
    date_posted: isoDaysFromNow(-9),
    valid_through: isoDaysFromNow(21),
  }),
  offer({
    id: "demo-2",
    title: "Operario/a de bodega turno noche",
    comuna: "Quilicura",
    schedule: "turnos",
    salary: { min: 720_000, max: 820_000, basis: "liquido" },
    views: 2310,
    apply_clicks: 188,
    date_posted: isoDaysFromNow(-24),
    valid_through: isoDaysFromNow(5),
  }),
  offer({
    id: "demo-3",
    title: "Jefe/a de transporte",
    modality: "hibrido",
    salary: { min: 1_900_000, max: 2_300_000, basis: "liquido" },
    views: 642,
    apply_clicks: 31,
    date_posted: isoDaysFromNow(-4),
    valid_through: isoDaysFromNow(26),
  }),
  offer({
    id: "demo-4",
    title: "Asistente de compras",
    availability: "closed",
    workflow_status: "pending_review",
    moderation_status: "pending_review",
    views: 0,
    apply_clicks: 0,
    date_posted: isoDaysFromNow(0),
    valid_through: isoDaysFromNow(30),
  }),
  offer({
    id: "demo-5",
    title: "Conductor/a clase A5",
    comuna: "Concepción",
    region_slug: "biobio",
    availability: "closed",
    workflow_status: "draft",
    moderation_status: "pending_review",
    salary: { min: 950_000, basis: "liquido" },
    views: 0,
    apply_clicks: 0,
    date_posted: isoDaysFromNow(-1),
  }),
  offer({
    id: "demo-6",
    title: "Practicante de ingeniería industrial",
    schedule: "practica",
    contract: "practica",
    availability: "closed",
    workflow_status: "closed",
    views: 905,
    apply_clicks: 54,
    date_posted: isoDaysFromNow(-48),
    valid_through: isoDaysFromNow(-18),
  }),
]

const people: Array<[string, string, string, number, PanelApplication["status"], number]> = [
  ["Camila Rojas", "demo-1", "Analista de operaciones", 92, "recibida", 3],
  ["Diego Muñoz", "demo-1", "Coordinador logístico", 88, "entrevista", 50],
  ["Valentina Soto", "demo-1", "Ingeniera en logística", 84, "en_revision", 20],
  ["Matías González", "demo-1", "Supervisor de bodega", 71, "recibida", 9],
  ["Fernanda Díaz", "demo-2", "Operaria de bodega", 79, "recibida", 1],
  ["Javier Pérez", "demo-2", "Grúa horquilla", 86, "en_revision", 30],
  ["Constanza Silva", "demo-2", "Auxiliar de bodega", 64, "descartada", 96],
  ["Benjamín Torres", "demo-2", "Operario de picking", 77, "contratada", 140],
  ["Josefa Contreras", "demo-2", "Bodeguera", 73, "recibida", 26],
  ["Sebastián Morales", "demo-3", "Jefe de flota", 90, "entrevista", 70],
  ["Antonia Fuentes", "demo-3", "Supervisora de transporte", 82, "recibida", 5],
  ["Tomás Vargas", "demo-3", "Planificador de rutas", 68, "en_revision", 40],
  ["Isidora Castillo", "demo-6", "Estudiante de ingeniería", 80, "contratada", 600],
  ["Nicolás Herrera", "demo-6", "Estudiante de ingeniería", 74, "descartada", 640],
]

const applications: PanelApplication[] = people.map(([name, offerId, role, score, status, hours], i) => {
  const email = `${name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, ".")}@correo.cl`
  return {
    id: `demo-app-${i + 1}`,
    offer_id: offerId,
    applicant_name: name,
    applicant_email: email,
    applicant_phone: i % 3 === 0 ? null : `+56 9 ${String(5000 + i * 731).slice(0, 4)} ${String(1000 + i * 377).slice(0, 4)}`,
    cover_message:
      i % 2 === 0
        ? `Hola, me interesa mucho el cargo. Tengo experiencia como ${role.toLowerCase()} y disponibilidad inmediata. Quedo atento/a a sus comentarios.`
        : null,
    cv_payload: {
      basics: { name, role, email, phone: "", location: offerId === "demo-3" ? "Concepción" : "Santiago", url: "" },
      profile: `${role} con foco en cumplir plazos y mejorar procesos. Me motiva trabajar en equipo y aprender del rubro logístico.`,
      experience: [
        {
          title: role,
          organization: i % 2 === 0 ? "Distribuidora Central Ltda." : "Comercial del Pacífico S.A.",
          from: "2022-03",
          to: "Actualidad",
          description: "Coordinación de despachos diarios, control de inventario cíclico y reportes en Excel para jefatura.",
        },
        {
          title: "Asistente de bodega",
          organization: "Transportes Sur",
          from: "2020-01",
          to: "2022-02",
          description: "Recepción de mercadería, picking y apoyo en cierre de mes.",
        },
      ],
      education: [{ title: "Técnico en logística", organization: "Duoc UC", from: "2017", to: "2019", description: "" }],
      skills: ["Excel", "SAP", "Inventario", "Trabajo en equipo", "Licencia B"].slice(0, 3 + (i % 3)),
      courses: [],
      languages: [{ title: "Inglés", organization: "Básico", from: "", to: "", description: "" }],
    },
    match_score: score,
    status,
    first_status_change_at: status === "recibida" ? null : isoHoursAgo(Math.max(1, hours - 8)),
    created_at: isoHoursAgo(hours),
  }
})

for (const o of offers) {
  o.direct_applications_count = applications.filter((a) => a.offer_id === o.id).length
}

export function buildDemoPanelData(): PanelData {
  return {
    email: "personas@andeslogistica.cl",
    companyName: "Andes Logística SpA",
    companySlug: "andes-logistica",
    activeEmployer: {
      id: EMPLOYER_ID,
      slug: "andes-logistica",
      name: "Andes Logística SpA",
      rut: "76.123.456-0",
      primary_domain: "andeslogistica.cl",
      website: "https://andeslogistica.cl",
      status: "pending_review",
      trust_tier: "new",
      talent_paused_until: null,
    },
    companies: [],
    myRole: "propietario",
    permissions: [
      "view_stats",
      "manage_offers",
      "bulk_import",
      "manage_feeds_ats",
      "view_applications",
      "update_applications",
      "search_talent",
      "contact_talent",
      "manage_team",
      "manage_company",
      "view_audit",
    ],
    limits: { offerTtlDays: 30, maxRenewals: 3, unverifiedMaxOffers: 5 },
    offers: structuredClone(offers),
    applications: structuredClone(applications),
    atsConnections: [],
    companyNote:
      "Somos una empresa chilena de logística con centros de distribución en Santiago y Concepción. Respondemos todas las postulaciones en menos de 5 días hábiles.",
    feeds: [],
    batches: [],
    auditLogs: [],
  }
}
