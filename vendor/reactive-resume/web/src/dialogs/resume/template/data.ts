import type { MessageDescriptor } from "@lingui/core";
import type { Template } from "@reactive-resume/schema/templates";
import { msg } from "@lingui/core/macro";

export type TemplateMetadata = {
	name: string;
	description: MessageDescriptor;
	imageUrl: string;
	tags: string[];
	sidebarPosition: "left" | "right" | "none";
};

export const templates = {
	azurill: {
		name: "Moderna barra lateral",
		description: msg`Dos columnas con barra lateral destacada y barras de nivel; ideal para perfiles digitales, producto y tecnología.`,
		imageUrl: "/templates/jpg/azurill.jpg",
		tags: ["Two-column", "Creative", "Tech", "Visual flair"],
		sidebarPosition: "left",
	},
	bronzor: {
		name: "Ejecutiva centrada",
		description: msg`Encabezado centrado limpio y profesional con divisores sutiles; pensada para finanzas, derecho, consultoría y administración.`,
		imageUrl: "/templates/jpg/bronzor.jpg",
		tags: ["Two-column", "Clean", "Professional", "Corporate", "Finance", "Consulting"],
		sidebarPosition: "none",
	},
	chikorita: {
		name: "Editorial suave",
		description: msg`Dos columnas con acento suave en el encabezado; ideal para recursos humanos, comunicaciones y atención a clientes.`,
		imageUrl: "/templates/jpg/chikorita.jpg",
		tags: ["Two-column", "Soft accent", "Marketing", "HR", "Client-facing"],
		sidebarPosition: "right",
	},
	ditgar: {
		name: "Técnica oscura",
		description: msg`Dos columnas con barra lateral oscura y grilla de habilidades; enfoque moderno para desarrollo, datos e ingeniería.`,
		imageUrl: "/templates/jpg/ditgar.jpg",
		tags: ["Two-column", "Modern", "Developer", "Data science", "Technical PM", "Dark sidebar"],
		sidebarPosition: "left",
	},
	ditto: {
		name: "Sobria dos columnas",
		description: msg`Dos columnas minimalistas y densas en texto sin elementos decorativos; compatible con portales corporativos y sistemas ATS.`,
		imageUrl: "/templates/jpg/ditto.jpg",
		tags: ["Two-column", "ATS friendly", "Minimal", "Text-dense", "Traditional", "No decoration"],
		sidebarPosition: "left",
	},
	gengar: {
		name: "Equilibrada dos columnas",
		description: msg`Dos columnas con acentos sobrios y tipografía limpia; opción equilibrada para analistas de negocio, comercial y operaciones.`,
		imageUrl: "/templates/jpg/gengar.jpg",
		tags: ["Two-column", "Accent colors", "Clean typography", "Business analyst", "Operations"],
		sidebarPosition: "left",
	},
	glalie: {
		name: "Corporativa gris",
		description: msg`Dos columnas con barra lateral gris claro e íconos sutiles; profesional y sobria para banca, legal, finanzas o gerencia.`,
		imageUrl: "/templates/jpg/glalie.jpg",
		tags: ["Two-column", "Minimal", "Professional", "Legal", "Finance", "Executive", "Understated"],
		sidebarPosition: "left",
	},
	kakuna: {
		name: "Compacta ATS",
		description: msg`Una columna con borde lateral de acento; compacta y eficiente para primer empleo, prácticas y postulaciones rápidas.`,
		imageUrl: "/templates/jpg/kakuna.jpg",
		tags: ["Single-column", "ATS friendly", "Compact", "Efficient", "Entry level", "Internship", "Magenta accent"],
		sidebarPosition: "none",
	},
	lapras: {
		name: "Senior estructurada",
		description: msg`Una columna sólida y seria; pensada para jefaturas, coordinación y trayectorias extensas.`,
		imageUrl: "/templates/jpg/lapras.jpg",
		tags: ["Single-column", "ATS friendly", "Polished", "Senior", "Enterprise"],
		sidebarPosition: "none",
	},
	leafish: {
		name: "Serena dos columnas",
		description: msg`Dos columnas con barra lateral en tono suave; estética serena para salud, educación, sector público y fundaciones.`,
		imageUrl: "/templates/jpg/leafish.jpg",
		tags: ["Two-column", "Muted sidebar", "Earthy", "Calm", "Sustainability", "Healthcare", "Nonprofit"],
		sidebarPosition: "right",
	},
	meowth: {
		name: "Densa una página",
		description: msg`Una columna con encabezado en línea (cargo · institución · periodo); compacta y compatible con ATS para aprovechar cada espacio.`,
		imageUrl: "/templates/jpg/meowth.jpg",
		tags: ["Single-column", "ATS friendly", "Inline header", "Compact", "Asian style", "CN/JP/KR"],
		sidebarPosition: "none",
	},
	onyx: {
		name: "Clásica una columna",
		description: msg`Una columna estructurada con grilla limpia y lectura directa; versátil para cargos técnicos, analíticos o corporativos.`,
		imageUrl: "/templates/jpg/onyx.jpg",
		tags: ["Single-column", "ATS friendly", "Sidebar", "Grid layout", "Versatile", "Professional", "Technical"],
		sidebarPosition: "none",
	},
	pikachu: {
		name: "Creativa con acento",
		description: msg`Dos columnas con margen de color lateral; cercana y moderna para marketing, diseño y roles creativos.`,
		imageUrl: "/templates/jpg/pikachu.jpg",
		tags: ["Two-column", "Simple", "Creative", "Editorial", "Junior", "Accent colors"],
		sidebarPosition: "left",
	},
	rhyhorn: {
		name: "Minimalista aireada",
		description: msg`Una columna con encabezado mínimo y amplio espacio en blanco; diseño limpio para diseño, producto o contenido.`,
		imageUrl: "/templates/jpg/rhyhorn.jpg",
		tags: ["Single-column", "ATS friendly", "Minimal", "Clean", "Modern", "Designer", "Content creator", "Whitespace"],
		sidebarPosition: "none",
	},
} as const satisfies Record<Template, TemplateMetadata>;
