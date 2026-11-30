# Reglas comunes para quien trabaje en este repo

Proyecto: MiApoyo.cl (C:\Users\manue\OneDrive\Desktop\miapoyo.cl). Plataforma gratuita chilena de orientación laboral, «Una iniciativa de ProgramBI». Los briefs originales están en `C:\Users\manue\Downloads\miapoyo-prompts\` (P1 a P7) y las decisiones ya tomadas en `docs/decisiones.md`. Léelos para tu parte.

## Stack y Next.js 16
- Next.js 16.4 (App Router) + React 19 + TypeScript + Tailwind 4 + shadcn/ui (`components/ui`, estilo radix-nova). Esta versión de Next **no es la que conoces**: consulta `node_modules/next/dist/docs/` ante cualquier duda.
- `cacheComponents: true`: `generateStaticParams` debe devolver **al menos un** parámetro (un arreglo vacío rompe el build); el acceso a `searchParams`, `cookies()` o `headers()` va dentro de `<Suspense>`; nada de `Date.now()`/`new Date()` en componentes de servidor sin datos dinámicos. `params` y `searchParams` son Promises (`PageProps<'/ruta/[x]'>`).
- **No** corras `next build` ni servidores. Corre `npx tsc --noEmit` y `npx eslint <tus archivos>` antes de terminar.

## Diseño y copy (antislop)
- Solo negro, grises y blanco (tokens en `app/globals.css`); Geist; contenedor `.container-page`; la clase `.ink` (bloque invertido) marca LA cifra o palabra clave de una pantalla, una por pantalla.
- Reutiliza: `PageHeader`, `SourceNote` y `NoData` (`components/site/source-note.tsx`), `JsonLd`, `CourseLink`, `ChartFigure` + `LazyBarChart`/`LazyLineChart`, `EmptyState`/`ErrorState`/`LoadingRows` (`components/site/states.tsx`), `Button`, `Input`, `Label`, `NativeSelect`, `Accordion`, `Tabs`.
- Español de Chile, tuteo, frases cortas y concretas. Prohibido: raya «—» en cualquier texto, «revoluciona», «potencia tu carrera», «seamless», «en el competitivo mundo laboral actual», emojis decorativos, CTA genéricos («Comenzar», «Saber más»).
- Accesibilidad: un H1 por página, etiquetas visibles en campos, foco visible, controles nativos (`button`, `a href`), contraste AA, móvil primero (gutter 16 px, sin scroll horizontal, tablas anchas dentro de `overflow-x-auto`, áreas táctiles de 40 px o más).
- Todo control funciona o no existe. Lo que aún no existe se muestra como «Próximamente», deshabilitado y con `// TODO`.

## Datos
- Ninguna cifra, porcentaje, fecha, autor, testimonio ni mención inventada. Cada número visible sale de `lib/data/official.ts` (validado con zod) o de `lib/data/views.ts` (`salaryCells`, `unemploymentFor`, `employedFor`, `informalityFor`, notas de fuente) y lleva `SourceNote`. Lo que no cumple el estándar INE se muestra con `<NoData />`.
- Los sueldos son del **gran grupo CIUO (1 dígito)**: toda ficha de cargo lo dice («Dato del grupo ocupacional …»). Son **líquidos**, en pesos de octubre de 2026.
- SENCE SABE (habilidades) y mifuturo (carreras): «sin dato» hasta tener permiso. No rellenar con IA ni estimaciones.
- `data/mock/*` es de ejemplo: no lo uses en páginas nuevas. `data/mock/courses.ts` sí es real (cursos de ProgramBI) y se puede usar.

## SEO e indexación
- Metadata con `buildMetadata` (`lib/seo.ts`): title ≤ 50 caracteres antes del sufijo « · MiApoyo», description ≤ 155, canonical propio. `noindex: true` para lo que no debe indexarse. El interruptor global (`lib/seo/indexing.ts`, `MIAPOYO_INDEXING`) ya se aplica dentro de `buildMetadata`.
- Sitemaps: cada sección completa **solo su archivo** en `lib/sitemaps/segments/<segmento>.ts` (URLs indexables con `lastmod` real). No edites `lib/sitemaps/index.ts`.
- JSON-LD: crea tus builders en `lib/structured-data/<tu-seccion>.ts`. `lib/schema.ts` es de solo lectura (ya tiene `organizationSchema`, `websiteSchema`, `faqSchema`, `breadcrumbSchema`, `datasetSchema`). Sin `JobPosting` falso, sin `LocalBusiness`, sin `AggregateRating`.
- Enlaces a ProgramBI: `programbiUrl(seccion, ruta, curso)` o `CourseLink`, siempre con UTM, solo donde aportan, sin bloques en todas las páginas, sin la misma ancla exacta repetida.

## Analítica
- `track(evento, params)` de `lib/analytics.ts`; los eventos permitidos están en el tipo `AnalyticsEvent`. Nunca datos personales, texto del CV ni del chat.

## Al terminar
Informa: archivos creados o cambiados, decisiones que tomaste, lo que quedó pendiente y el resultado de tsc y eslint.
