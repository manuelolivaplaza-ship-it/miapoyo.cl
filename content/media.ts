// Espacios para imágenes y videos del sitio. Para llenar uno:
//   1. Deja el archivo en /public/media/ (por ejemplo /public/media/hero.mp4).
//   2. Escribe su ruta en `src` (y `poster` si es video) y un `alt` que describa la imagen.
// Mientras `src` sea null, el sitio muestra un marcador rotulado con lo que va en ese lugar.
// Guía completa con medidas y pesos: docs/medios.md

export type MediaKind = "video" | "image"

export interface MediaSlotConfig {
  kind: MediaKind
  /** Ruta bajo /public, por ejemplo "/media/hero.mp4". null = aún sin archivo. */
  src: string | null
  /** Solo video: imagen que se ve mientras carga y si el usuario pide menos movimiento. */
  poster?: string | null
  /** Solo video: versión WebM opcional (más liviana). */
  srcWebm?: string | null
  /** Texto alternativo. Vacío si la imagen es solo decorativa. */
  alt: string
  /** Medidas del archivo original (para reservar espacio y evitar saltos). */
  width: number
  height: number
  /** Qué debería mostrar y cómo debería ser el archivo. Se ve en el marcador. */
  spec: string
}

export const media = {
  heroVideo: {
    kind: "video",
    src: "/media/hero-home.mp4",
    poster: "/media/hero-home-poster.webp",
    srcWebm: null,
    alt: "",
    width: 1920,
    height: 1080,
    spec: "Video de fondo del inicio (escritorio). Horizontal 1920×1080, 10 s sin audio, se reproduce una vez y se detiene en el último cuadro.",
  },
  heroVideoMobile: {
    kind: "video",
    src: "/media/hero-home-mobile.mp4",
    poster: "/media/hero-home-mobile-poster.webp",
    srcWebm: null,
    alt: "",
    width: 1080,
    height: 1920,
    spec: "Video de fondo del inicio (celular). Vertical 1080×1920, 10 s sin audio, se reproduce una vez y se detiene en el último cuadro.",
  },
  chileArch: {
    kind: "image",
    src: null,
    alt: "",
    width: 1600,
    height: 2000,
    spec: "Imagen en arco de la sección «Chile, de norte a sur». Vertical 4:5 (1600×2000), JPG o WebP de menos de 450 KB; el arco recorta la parte superior en semicírculo. Idea: paisaje chileno reconocible (cordillera, costa, ciudad).",
  },
  toolCv: {
    kind: "image",
    src: null,
    alt: "",
    width: 1200,
    height: 1500,
    spec: "Tarjeta «Revisa tu CV». Vertical 4:5 (1200×1500), menos de 300 KB. Idea: alguien revisando un currículum o preparando una postulación.",
  },
  toolAsistente: {
    kind: "image",
    src: null,
    alt: "",
    width: 1200,
    height: 1500,
    spec: "Tarjeta «Pregunta con datos». Vertical 4:5 (1200×1500), menos de 300 KB. Idea: conversación o persona consultando su teléfono o computador.",
  },
  toolAlertas: {
    kind: "image",
    src: null,
    alt: "",
    width: 1200,
    height: 1500,
    spec: "Tarjeta «Deja tu alerta». Vertical 4:5 (1200×1500), menos de 300 KB. Idea: persona en su trabajo (salud, bodega, comercio u oficina).",
  },
  demoVideo: {
    kind: "video",
    src: null,
    poster: null,
    srcWebm: null,
    alt: "Demostración de MiApoyo: buscar el sueldo de un cargo y revisar un currículum",
    width: 1920,
    height: 1080,
    spec: "Video demo del producto. 16:9 (1920×1080), 30 a 60 s, MP4 H.264 de menos de 8 MB y póster. Idea: grabación de pantalla buscando un cargo, viendo la ficha de sueldo y usando el analizador de CV.",
  },
  statsImage: {
    kind: "image",
    src: null,
    alt: "",
    width: 1400,
    height: 1400,
    spec: "Imagen del bloque de cifras. Cuadrada (1400×1400), PNG con fondo transparente o JPG, menos de 400 KB. Idea: un objeto del mundo del trabajo fotografiado sobre fondo neutro.",
  },
  closingImage: {
    kind: "image",
    src: null,
    alt: "",
    width: 2400,
    height: 1200,
    spec: "Fondo del cierre. Horizontal 2400×1200, JPG o WebP de menos de 500 KB, con zona tranquila para el texto. Idea: ciudad o paisaje chileno al atardecer.",
  },
} satisfies Record<string, MediaSlotConfig>

export type MediaSlotKey = keyof typeof media
