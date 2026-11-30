# Checklist de lanzamiento (Prompt 7)

Estados: **ok** (hecho en el repo), **pendiente** (falta ejecutar o revisar), **bloqueado** (depende de Manu o de un tercero). Los controles con `build` o Lighthouse se corren al lanzar, no durante el desarrollo.

| # | Ítem | Cómo verificarlo | Estado |
|---|---|---|---|
| 1 | Cero datos de ejemplo en páginas indexables, cero ofertas ficticias, cero autores o cifras inventadas | Buscar importaciones de `data/mock/` (salvo `courses.ts`) en `app/`: `grep -rn "data/mock" app components`. Revisar a mano cada página del sitemap | pendiente |
| 2 | Todas las URLs del sitemap responden 200, son indexables y con canonical autorreferente; ninguna `noindex` en sitemaps | Con el sitio construido y `MIAPOYO_INDEXING=on`: recorrer `allIndexableUrls()` (`lib/sitemaps`) con un script de `curl`, comprobar estado 200, `<link rel="canonical">` igual a la URL y ausencia de `noindex` | pendiente |
| 3 | 301 de `www` a `miapoyo.cl`; `http` a `https`; HSTS | `curl -I https://www.miapoyo.cl/` (301 a `https://miapoyo.cl/`), `curl -I http://miapoyo.cl/` (301 a https), `curl -I https://miapoyo.cl/` con `strict-transport-security`. Configurado en `next.config.ts`; `http` lo resuelve el hosting; requiere el DNS de `www` | pendiente (config lista, bloqueado por DNS de Manu) |
| 4 | 301 de `/guias/adaptar-cv-al-cargo` | `curl -I /guias/adaptar-cv-al-cargo` | ok (config) |
| 5 | 404 y 410 personalizados con enlaces útiles | 404: abrir una ruta inexistente. 410: agregar una ruta a `data/config/removed-urls.json` y pedirla (`proxy.ts`) | ok (404 existente, 410 en `proxy.ts`, lista vacía) |
| 6 | Titles y metas únicos; un H1 por página | `buildMetadata` avisa de largos en desarrollo. Rastreo con Screaming Frog o script: títulos duplicados, H1 = 1 | pendiente |
| 7 | Regla de diferenciación (< ~20 % frente a programbi.com; title, H1 y meta distintos; sin canonical ni redirección a programbi.com) | `npm run seo:overlap`. Ver `content/seo/diferenciacion.md` | pendiente |
| 8 | Schema válido en una muestra de cada plantilla | Prueba de resultados enriquecidos y validator.schema.org en: `/`, una ficha de sueldo, un hub regional, `/carreras/[slug]`, una guía, `/indice/2026-11` (Dataset, Article, BreadcrumbList), `/prensa` | pendiente |
| 9 | `/privacidad`, `/terminos`, `/metodologia`, `/quienes-somos`, `/politica-editorial` publicadas y revisadas por Manu | Revisión de contenido. `/politica-editorial` no tiene página aún (carpeta vacía) | bloqueado por Manu |
| 10 | GA4 recibe eventos en producción | DebugView con `NEXT_PUBLIC_GA_ID`; ver `docs/medicion.md` | bloqueado (falta ID de GA4) |
| 11 | GSC y Bing verificados; sitemaps enviados | `docs/medicion.md` sección 3 | bloqueado por Manu (DNS) |
| 12 | IndexNow responde | `npm run seo:indexnow -- /indice/2026-11` y `curl https://miapoyo.cl/{clave}.txt` | bloqueado (clave por definir) |
| 13 | Lighthouse móvil ≥ 90 en las cuatro categorías por plantilla (home, hub de sueldos, ficha nacional, ficha regional, habilidades, guía, `/curriculum`, `/alertas`, `/indice/2026-11`) | Lighthouse móvil sobre el sitio construido (`next build && next start`) | pendiente |
| 14 | JS inicial ≤ 150 KB gzip por ruta | `npm run build && npm run perf:budget` | pendiente (probable exceso, ver `docs/medicion.md`) |
| 15 | Embeds con crédito, fuente, licencia y `noindex` | Abrir `/embed/desempleo-region`: ver crédito «Fuente: MiApoyo.cl», licencia, `noindex` en meta y cabecera `X-Robots-Tag` | ok (código); verificar tras build |
| 16 | Índice y prensa publicados con datos reales | `/indice`, `/indice/2026-11`, `/prensa`; CSV en `public/datos/indice/` | ok (código); verificar tras build |
| 17 | Staging y vistas previas siempre en `noindex` | No definir `MIAPOYO_INDEXING` fuera de producción; `curl /robots.txt` debe devolver `Disallow: /` | ok (interruptor); revisar variables del hosting |
| 18 | Autor real en guías y publicación de guías | `content/autores.ts` y estado de cada guía | bloqueado por Manu |
| 19 | Contacto de prensa real y menciones en medios | `/prensa` no muestra contacto ni menciones | bloqueado por Manu (TODO en `app/prensa/page.tsx`) |

## Orden de apertura
1. Definir en producción `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_GA_ID`, `INDEXNOW_KEY`. Comprobar redirecciones, HSTS y 404 con `MIAPOYO_INDEXING` aún apagado.
2. Verificar GSC y Bing por DNS y enviar el índice de sitemaps (pueden enviarse antes de abrir; no indexan mientras el sitio esté cerrado).
3. Activar `MIAPOYO_INDEXING=on`. Se abren primero: home, hubs (incluidos `/carreras` y `/datos/desempleo`), metodología, quiénes somos, `/indice`, `/prensa`, las fichas piloto que cumplen el umbral y las `/carreras/[slug]` publicables. Cada página bajo el umbral sigue en `noindex` por su regla `publicable`.
4. Correr `npm run seo:indexnow`.
5. Guías a medida que se les asigna autor y se publican; `/empleos/[slug]` solo con fuentes con permiso.
6. A las 2 semanas: línea base en GSC; luego revisión mensual y el informe de canibalización.
