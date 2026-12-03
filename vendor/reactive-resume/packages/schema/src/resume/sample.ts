import type { ResumeData } from "./data";

export const sampleResumeData: ResumeData = {
	picture: {
		hidden: true,
		url: "",
		size: 100,
		rotation: 0,
		aspectRatio: 1,
		borderRadius: 0,
		borderColor: "rgba(0, 0, 0, 0.5)",
		borderWidth: 0,
		shadowColor: "rgba(0, 0, 0, 0.5)",
		shadowWidth: 0,
	},
	basics: {
		name: "Camila Rojas Soto",
		headline: "Analista de Datos e Inteligencia de Negocios",
		email: "camila.rojas@ejemplo.cl",
		phone: "+56 9 0000 0000",
		location: "Providencia, Santiago, Chile",
		website: {
			url: "https://ejemplo.cl/camila-rojas",
			label: "ejemplo.cl/camila-rojas",
		},
		customFields: [
			{
				id: "019bef5a-0477-77e0-968b-5d0e2ecb34e3",
				icon: "linkedin-logo",
				text: "linkedin.com/in/camila-rojas-ejemplo",
				link: "https://linkedin.com/in/camila-rojas-ejemplo",
			},
		],
	},
	summary: {
		title: "",
		columns: 1,
		hidden: false,
		content:
			"<p><strong>Analista de datos con más de 4 años de experiencia</strong> transformando bases operativas y comerciales en reportes claros para la toma de decisiones. Especializada en SQL, Power BI, Python y Excel avanzado, con foco en control de gestión, calidad de datos y automatización de reportería mensual.</p>",
	},
	sections: {
		profiles: {
			title: "",
			columns: 1,
			hidden: false,
			items: [
				{
					id: "019bef5a-93e4-7746-ad39-43c470b77f4a",
					hidden: false,
					icon: "linkedin-logo",
					iconColor: "",
					network: "LinkedIn",
					username: "camila-rojas-ejemplo",
					website: {
						url: "https://linkedin.com/in/camila-rojas-ejemplo",
						label: "linkedin.com/in/camila-rojas-ejemplo",
						inlineLink: false,
					},
				},
				{
					id: "019bef5a-93e4-7746-ad39-3d42ddc9b4d8",
					hidden: false,
					icon: "github-logo",
					iconColor: "",
					network: "GitHub",
					username: "camila-rojas-datos",
					website: {
						url: "https://github.com/camila-rojas-datos",
						label: "github.com/camila-rojas-datos",
						inlineLink: false,
					},
				},
			],
		},
		experience: {
			title: "",
			columns: 1,
			hidden: false,
			items: [
				{
					id: "019bef5a-93e4-7746-ad39-44d8cec98ca4",
					hidden: false,
					company: "Comercial Andina Ltda.",
					position: "Analista de Datos e Inteligencia de Negocios",
					location: "Providencia, Santiago, Chile",
					period: "Marzo 2022 - Actualidad",
					website: {
						url: "",
						label: "",
						inlineLink: false,
					},
					roles: [],
					description:
						"<ul><li><p>Diseño y mantención de tableros ejecutivos en Power BI para el seguimiento diario de ventas, margen y stock por sucursal</p></li><li><p>Extracción, limpieza y cruce de bases de facturación en SQL y Python para el cierre mensual de control de gestión</p></li><li><p>Automatización de reportes semanales en Excel avanzado, reduciendo tiempos de consolidación manual del equipo comercial</p></li><li><p>Validación de diferencias entre ERP y registros de despacho antes de cada comité de gerencia</p></li></ul>",
				},
				{
					id: "019bef5a-d1fa-7289-a87c-2677688d9e75",
					hidden: false,
					company: "Distribuidora Pacífico SpA",
					position: "Analista Junior de Control de Gestión",
					location: "Las Condes, Santiago, Chile",
					period: "Enero 2020 - Febrero 2022",
					website: {
						url: "",
						label: "",
						inlineLink: false,
					},
					roles: [],
					description:
						"<ul><li><p>Preparación de informes mensuales de cumplimiento de metas comerciales y rotación de inventario</p></li><li><p>Construcción de consultas SQL para auditar notas de crédito, quiebres de stock y tiempos de entrega</p></li><li><p>Apoyo en la migración de planillas operativas hacia modelos tabulares estandarizados</p></li></ul>",
				},
			],
		},
		education: {
			title: "",
			columns: 1,
			hidden: false,
			items: [
				{
					id: "019bef5a-93e4-7746-ad39-48455f6cef9e",
					hidden: false,
					school: "Universidad de ejemplo, Santiago",
					degree: "Título Profesional",
					area: "Ingeniería Comercial",
					grade: "",
					location: "Santiago, Chile",
					period: "2015 - 2019",
					website: {
						url: "",
						label: "",
						inlineLink: false,
					},
					description:
						"<p>Mención en Control de Gestión y Finanzas. Proyecto de título enfocado en análisis de demanda y segmentación comercial con datos históricos.</p>",
				},
			],
		},
		projects: {
			title: "",
			columns: 1,
			hidden: false,
			items: [
				{
					id: "019bef5a-93e4-7746-ad39-4d2603fe2801",
					hidden: false,
					name: "Modelo de seguimiento de quiebres de stock",
					period: "2023",
					website: {
						url: "",
						label: "",
						inlineLink: false,
					},
					description:
						"<p>Tablero en Power BI conectado a SQL Server para alertar productos con baja cobertura en bodegas regionales y priorizar reposición.</p>",
				},
				{
					id: "019bef5a-93e4-7746-ad39-524195dd7eff",
					hidden: false,
					name: "Automatización de conciliación de ventas",
					period: "2022",
					website: {
						url: "",
						label: "",
						inlineLink: false,
					},
					description:
						"<p>Script en Python (pandas) para validar archivos de facturación y detectar duplicados antes de cargar los datos al cierre mensual.</p>",
				},
			],
		},
		skills: {
			title: "",
			columns: 1,
			hidden: false,
			items: [
				{
					id: "019bef5a-93e4-7746-ad39-5a52dcf50ed4",
					hidden: false,
					icon: "database",
					iconColor: "",
					name: "SQL",
					proficiency: "Avanzado",
					level: 5,
					keywords: ["PostgreSQL", "SQL Server", "Consultas analíticas"],
				},
				{
					id: "019bef5a-93e4-7746-ad39-5e8bb7cacbc8",
					hidden: false,
					icon: "chart-bar",
					iconColor: "",
					name: "Power BI",
					proficiency: "Avanzado",
					level: 5,
					keywords: ["DAX", "Power Query", "Modelado estrella"],
				},
				{
					id: "019bef5a-93e4-7746-ad39-622f9d41da55",
					hidden: false,
					icon: "code",
					iconColor: "",
					name: "Python",
					proficiency: "Intermedio avanzado",
					level: 4,
					keywords: ["pandas", "Automatización", "Limpieza de datos"],
				},
				{
					id: "019bef5a-93e4-7746-ad39-6574ab6814bd",
					hidden: false,
					icon: "table",
					iconColor: "",
					name: "Excel avanzado",
					proficiency: "Experto",
					level: 5,
					keywords: ["Tablas dinámicas", "Power Query", "Control de gestión"],
				},
			],
		},
		languages: {
			title: "",
			columns: 1,
			hidden: false,
			items: [
				{
					id: "019bef5a-93e4-7746-ad39-73807ccc48b5",
					hidden: false,
					language: "Español",
					fluency: "Nativo",
					level: 5,
				},
				{
					id: "019bef5a-93e4-7746-ad39-768670459358",
					hidden: false,
					language: "Inglés",
					fluency: "Intermedio",
					level: 3,
				},
			],
		},
		interests: {
			title: "",
			columns: 1,
			hidden: true,
			items: [
				{
					id: "019bef5a-93e4-7746-ad39-7821b4de95f7",
					hidden: false,
					icon: "chart-line-up",
					iconColor: "",
					name: "Visualización de datos",
					keywords: ["Tableros ejecutivos", "Narrativa con datos"],
				},
			],
		},
		awards: {
			title: "",
			columns: 1,
			hidden: true,
			items: [],
		},
		certifications: {
			title: "",
			columns: 1,
			hidden: false,
			items: [
				{
					id: "019bef5a-93e4-7746-ad39-91fe8a4dfea6",
					hidden: false,
					title: "Análisis de Datos con Power BI y SQL",
					issuer: "Instituto de capacitación de ejemplo",
					date: "2022",
					website: {
						url: "",
						label: "",
						inlineLink: false,
					},
					description: "",
				},
			],
		},
		publications: {
			title: "",
			columns: 1,
			hidden: true,
			items: [],
		},
		volunteer: {
			title: "",
			columns: 1,
			hidden: true,
			items: [],
		},
		references: {
			title: "",
			columns: 1,
			hidden: true,
			items: [],
		},
	},
	customSections: [],
	metadata: {
		template: "azurill",
		layout: {
			sidebarWidth: 32,
			pages: [
				{
					fullWidth: false,
					main: ["summary", "experience", "education", "projects"],
					sidebar: ["profiles", "skills", "languages", "certifications"],
				},
			],
		},
		page: {
			gapX: 12,
			gapY: 8,
			marginX: 16,
			marginY: 16,
			format: "a4",
			locale: "es-ES",
			hideIcons: false,
		},
		design: {
			level: {
				icon: "star",
				type: "icon",
			},
			colors: {
				primary: "rgba(0, 132, 209, 1)",
				text: "rgba(0, 0, 0, 1)",
				background: "rgba(255, 255, 255, 1)",
			},
		},
		typography: {
			body: {
				fontFamily: "IBM Plex Serif",
				fontWeights: ["400", "600"],
				fontSize: 10,
				lineHeight: 1.5,
			},
			heading: {
				fontFamily: "Fira Sans Condensed",
				fontWeights: ["500"],
				fontSize: 12,
				lineHeight: 1.5,
			},
		},
		notes: "",
	},
};
